alter policy "members read assigned locations" on public.locations using (
  exists (select 1 from public.project_memberships pm where pm.project_id = locations.project_id and pm.user_id = (select auth.uid()))
);
alter policy "members read assigned boq" on public.boq_items using (
  exists (select 1 from public.project_memberships pm where pm.project_id = boq_items.project_id and pm.user_id = (select auth.uid()))
);
alter policy "members read location boq links" on public.location_boq_items using (
  exists (select 1 from public.project_memberships pm where pm.project_id = location_boq_items.project_id and pm.user_id = (select auth.uid()))
);

alter table public.captures
  drop constraint captures_source_check,
  add column source_metadata jsonb not null default '{}'::jsonb,
  add column corrections jsonb not null default '[]'::jsonb
    check (jsonb_typeof(corrections) = 'array' and jsonb_array_length(corrections) <= 100),
  add column confirmation_requested boolean not null default false,
  add column draft_version integer not null default 0;

alter policy "engineers create own captures" on public.captures with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.project_memberships pm where pm.project_id = captures.project_id and pm.user_id = (select auth.uid()) and pm.role = 'engineer')
  and exists (select 1 from public.location_boq_items link where link.project_id = captures.project_id and link.location_id = captures.location_id and link.boq_item_id = captures.boq_item_id)
);
alter policy "engineers and reviewers read assigned captures" on public.captures using (
  exists (select 1 from public.project_memberships pm where pm.project_id = captures.project_id and pm.user_id = (select auth.uid()) and (captures.user_id = pm.user_id or pm.role = 'reviewer'))
);

create policy "assigned engineers edit own draft inputs" on public.captures for update to authenticated
using (
  user_id = (select auth.uid()) and status = 'draft'
  and exists (select 1 from public.project_memberships pm where pm.project_id = captures.project_id and pm.user_id = (select auth.uid()) and pm.role = 'engineer')
)
with check (
  user_id = (select auth.uid()) and status = 'draft'
  and exists (select 1 from public.project_memberships pm where pm.project_id = captures.project_id and pm.user_id = (select auth.uid()) and pm.role = 'engineer')
);

revoke insert, update on public.captures from authenticated;
grant insert (user_id, project_id, location_id, boq_item_id, source, source_metadata, raw_transcript, extraction, idempotency_key)
  on public.captures to authenticated;
grant update (corrections, confirmation_requested) on public.captures to authenticated;

create function public.advance_capture_draft() returns trigger
language plpgsql set search_path = '' as $$
declare
  previous_count integer := jsonb_array_length(old.corrections);
  next_count integer := jsonb_array_length(new.corrections);
begin
  if next_count < previous_count or next_count > previous_count + 1 then
    raise check_violation using message = 'Append at most one field correction per edit.';
  end if;
  for position in 0..previous_count - 1 loop
    if new.corrections -> position is distinct from old.corrections -> position then
      raise check_violation using message = 'Existing field evidence is immutable.';
    end if;
  end loop;
  if next_count > previous_count then
    new.confirmation_requested := false;
  end if;
  new.draft_version := old.draft_version + 1;
  return new;
end;
$$;
revoke execute on function public.advance_capture_draft() from public, anon, authenticated;
create trigger advance_capture_draft before update on public.captures
for each row execute function public.advance_capture_draft();
