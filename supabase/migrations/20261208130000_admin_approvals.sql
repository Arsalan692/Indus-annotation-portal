-- Self sign-up with admin approval (agreed 8 Dec 2026): doctors create their own accounts, which start
-- inactive annotators; an admin approves them. Only admins can see sign-up emails and change access.

-- Everyone on the team, with emails, for admins.
create or replace function public.admin_list_users()
returns table (id uuid, display_name text, email text, role text, active boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Admins only.' using errcode = '42501';
  end if;
  return query
    select p.id, p.display_name, u.email::text, p.role, p.active, p.created_at
    from public.profiles p
    join auth.users u on u.id = p.id
    order by p.active, p.created_at desc;
end $$;

-- Approve (true) or remove access (false). Admins cannot switch off their own access or another admin's.
create or replace function public.admin_set_active(p_user uuid, p_active boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Admins only.' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'You can’t change your own access.' using errcode = 'P0001';
  end if;
  if not p_active and exists (select 1 from public.profiles where id = p_user and role = 'admin') then
    raise exception 'Admin access is changed by the portal owner, not here.' using errcode = 'P0001';
  end if;
  update public.profiles set active = p_active where id = p_user;
  if not found then
    raise exception 'No such account.' using errcode = 'P0002';
  end if;
end $$;

revoke all on function public.admin_list_users() from public, anon;
revoke all on function public.admin_set_active(uuid, boolean) from public, anon;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_set_active(uuid, boolean) to authenticated;
