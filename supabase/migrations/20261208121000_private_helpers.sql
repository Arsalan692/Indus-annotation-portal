-- Move the role-check helpers out of the web API (the `public` schema is exposed over REST; `private` is not).
-- Security policies keep working: they reference the functions themselves, not their names.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

alter function public.is_active_user() set schema private;
alter function public.is_admin() set schema private;

-- Functions whose bodies named the helpers must be recreated with the new names.
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select p.active and p.role = 'admin' from public.profiles p where p.id = auth.uid()), false) $$;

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
  where private.is_active_user()
$$;

create or replace function public.reserve_sample(p_code text, p_minutes integer default 30) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if not private.is_active_user() then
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

revoke all on function private.is_active_user() from public, anon;
revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_active_user() to authenticated;
grant execute on function private.is_admin() to authenticated;
