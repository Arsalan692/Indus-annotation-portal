-- Change history: one entry per editing session, not per autosave.
-- Edits by the same person to the same sample within 10 minutes of their previous edit are folded
-- into that entry (its "before" stays the answer they started from; its "after" becomes the latest).
-- If a session ends where it started (changed and changed back), the entry is removed.
create or replace function public.annotations_after_update() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  last_id bigint;
  last_old jsonb;
begin
  if old.status <> 'submitted' or old.data is not distinct from new.data then
    return null;
  end if;

  select h.id, h.old_data into last_id, last_old
  from public.annotation_history h
  where h.sample_code = new.sample_code
    and h.changed_by is not distinct from auth.uid()
    and h.changed_at > now() - interval '10 minutes'
    and h.id = (select max(h2.id) from public.annotation_history h2 where h2.sample_code = new.sample_code)
  for update;

  if last_id is not null then
    if last_old is not distinct from new.data then
      delete from public.annotation_history where id = last_id;
    else
      update public.annotation_history set new_data = new.data, changed_at = now() where id = last_id;
    end if;
  else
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

revoke all on function public.annotations_after_update() from public, anon, authenticated;
