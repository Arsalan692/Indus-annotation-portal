-- This project does not grant table access to API roles by default, so grant exactly what the
-- security policies need. Signed-in users only; anonymous visitors get nothing.
grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update on public.annotations to authenticated;
grant select on public.annotation_history to authenticated;
-- reservations: no table access; only through reserve_sample / release_sample / pool_state.
