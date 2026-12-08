-- ANA Annotation Portal: accounts, answers, reservations and change history.
-- Rules (docs/Implementation_Plan.md, agreed 8 Dec 2026):
--   * each sample is labelled once (one row per sample code);
--   * annotators read and change only their own answers; admins read and change all;
--   * everyone active can see which samples are taken (pool_state), not other people's answers;
--   * a submitted sample never goes back to draft;
--   * every change to a submitted sample is recorded in annotation_history by the database itself;
--   * accounts are inactive until an admin activates them (protects against self sign-up).

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  role text not null default 'annotator' check (role in ('annotator', 'admin')),
  active boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.is_active_user() returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select p.active from public.profiles p where p.id = auth.uid()), false) $$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select p.active and p.role = 'admin' from public.profiles p where p.id = auth.uid()), false) $$;

-- Active users see everyone's name and role; anyone signed in sees their own row (to learn they're inactive).
create policy "profiles: read" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or public.is_active_user());
-- No insert/update/delete policies: rows come from the sign-up trigger and are managed by admins.

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1), 'user'), 80));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- annotations
create table public.annotations (
  sample_code text primary key check (sample_code ~ '^S-[0-9]{4}$'),
  annotator_id uuid not null references public.profiles (id),
  annotator_name text not null default '',
  status text not null check (status in ('draft', 'submitted')),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  catalog_version text not null,
  seconds_spent integer not null default 0 check (seconds_spent >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  last_edited_by uuid references public.profiles (id)
);
create index annotations_annotator_idx on public.annotations (annotator_id);
create index annotations_last_edited_by_idx on public.annotations (last_edited_by);
alter table public.annotations enable row level security;

create policy "annotations: read own, admins all" on public.annotations
  for select to authenticated
  using (public.is_active_user() and (annotator_id = (select auth.uid()) or public.is_admin()));

create policy "annotations: create own" on public.annotations
  for insert to authenticated
  with check (public.is_active_user() and annotator_id = (select auth.uid()));

create policy "annotations: change own, admins any" on public.annotations
  for update to authenticated
  using (public.is_active_user() and (annotator_id = (select auth.uid()) or public.is_admin()))
  with check (public.is_active_user() and (annotator_id = (select auth.uid()) or public.is_admin()));
-- No delete policy: answers are never deleted from the website.

-- ---------------------------------------------------------------- reservations
-- Opening a free sample reserves it for a while, so two people never work on the same one.
create table public.reservations (
  sample_code text primary key check (sample_code ~ '^S-[0-9]{4}$'),
  user_id uuid not null references public.profiles (id) on delete cascade,
  expires_at timestamptz not null
);
create index reservations_user_idx on public.reservations (user_id);
alter table public.reservations enable row level security;
-- No policies: only reached through the functions below.

-- ---------------------------------------------------------------- change history
create table public.annotation_history (
  id bigint generated always as identity primary key,
  sample_code text not null references public.annotations (sample_code) on delete cascade,
  changed_by uuid references public.profiles (id),
  changed_by_name text not null default '',
  changed_at timestamptz not null default now(),
  old_data jsonb not null,
  new_data jsonb not null
);
create index annotation_history_sample_idx on public.annotation_history (sample_code, changed_at desc);
create index annotation_history_changed_by_idx on public.annotation_history (changed_by);
alter table public.annotation_history enable row level security;

create policy "history: admins read" on public.annotation_history
  for select to authenticated
  using (public.is_admin());
-- Written only by the trigger below.

-- ---------------------------------------------------------------- guards
create or replace function public.annotations_before_insert() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (
    select 1 from public.reservations r
    where r.sample_code = new.sample_code and r.user_id <> auth.uid() and r.expires_at > now()
  ) then
    raise exception 'Sample % is reserved by someone else.', new.sample_code using errcode = 'P0001', hint = 'taken';
  end if;
  new.annotator_name := coalesce((select p.display_name from public.profiles p where p.id = new.annotator_id), '');
  new.created_at := now();
  new.updated_at := now();
  new.last_edited_by := auth.uid();
  new.submitted_at := case when new.status = 'submitted' then now() else null end;
  return new;
end $$;

create trigger annotations_before_insert
  before insert on public.annotations
  for each row execute function public.annotations_before_insert();

create or replace function public.annotations_before_update() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- Identity and ownership never change; a submitted sample stays submitted with its first submit time.
  new.sample_code := old.sample_code;
  new.annotator_id := old.annotator_id;
  new.annotator_name := old.annotator_name;
  new.created_at := old.created_at;
  if old.status = 'submitted' then
    new.status := 'submitted';
    new.submitted_at := old.submitted_at;
  elsif new.status = 'submitted' then
    new.submitted_at := now();
  else
    new.submitted_at := null;
  end if;
  new.updated_at := now();
  new.last_edited_by := auth.uid();
  return new;
end $$;

create trigger annotations_before_update
  before update on public.annotations
  for each row execute function public.annotations_before_update();

create or replace function public.annotations_after_update() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.status = 'submitted' and old.data is distinct from new.data then
    insert into public.annotation_history (sample_code, changed_by, changed_by_name, old_data, new_data)
    values (
      new.sample_code,
      auth.uid(),
      coalesce((select p.display_name from public.profiles p where p.id = auth.uid()), ''),
      old.data,
      new.data
    );
  end if;
  return null;
end $$;

create trigger annotations_after_update
  after update on public.annotations
  for each row execute function public.annotations_after_update();

-- ---------------------------------------------------------------- pool functions
-- Which samples are taken (answered or reserved), by whom. No answers are returned.
create or replace function public.pool_state()
returns table (
  sample_code text,
  status text,
  annotator_id uuid,
  annotator_name text,
  updated_at timestamptz,
  reserved_by uuid,
  reserved_by_name text,
  reserved_until timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select
    coalesce(a.sample_code, r.sample_code),
    a.status,
    a.annotator_id,
    a.annotator_name,
    a.updated_at,
    r.user_id,
    p.display_name,
    r.expires_at
  from public.annotations a
  full join (select * from public.reservations where expires_at > now()) r on r.sample_code = a.sample_code
  left join public.profiles p on p.id = r.user_id
  where public.is_active_user()
$$;

-- Reserve a sample for the caller. True if the caller now holds it.
create or replace function public.reserve_sample(p_code text, p_minutes integer default 30) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if not public.is_active_user() then
    raise exception 'Account not active.' using errcode = '42501';
  end if;
  if exists (select 1 from public.annotations a where a.sample_code = p_code and a.annotator_id <> me) then
    return false;
  end if;
  insert into public.reservations as r (sample_code, user_id, expires_at)
  values (p_code, me, now() + make_interval(mins => least(greatest(p_minutes, 1), 120)))
  on conflict (sample_code) do update
    set user_id = excluded.user_id, expires_at = excluded.expires_at
    where r.user_id = me or r.expires_at <= now();
  return exists (select 1 from public.reservations r where r.sample_code = p_code and r.user_id = me and r.expires_at > now());
end $$;

create or replace function public.release_sample(p_code text) returns void
language sql security definer set search_path = ''
as $$ delete from public.reservations where sample_code = p_code and user_id = auth.uid() $$;

-- ---------------------------------------------------------------- function access
revoke all on function public.is_active_user() from public, anon;
revoke all on function public.is_admin() from public, anon;
revoke all on function public.pool_state() from public, anon;
revoke all on function public.reserve_sample(text, integer) from public, anon;
revoke all on function public.release_sample(text) from public, anon;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.annotations_before_insert() from public, anon, authenticated;
revoke all on function public.annotations_before_update() from public, anon, authenticated;
revoke all on function public.annotations_after_update() from public, anon, authenticated;
grant execute on function public.is_active_user() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.pool_state() to authenticated;
grant execute on function public.reserve_sample(text, integer) to authenticated;
grant execute on function public.release_sample(text) to authenticated;

-- Tables are reached only by signed-in users through the policies above.
revoke all on public.profiles, public.annotations, public.reservations, public.annotation_history from anon;
