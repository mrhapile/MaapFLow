-- Requires the Orchid Tower development fixture. All changes are rolled back.
begin;

insert into public.projects (id, name) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Unassigned smoke test');
insert into public.locations (id, project_id, name) values
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Unassigned location'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', '11111111-1111-4111-8111-111111111111', 'Unlinked location');
insert into public.boq_items (id, project_id, code, name) values
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'HIDDEN-1', 'Unassigned item');
insert into public.location_boq_items (location_id, boq_item_id, project_id) values
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select set_config('maap.test.engineer', coalesce((select id::text from auth.users where email = 'engineer@maapflow.local'), ''), true);
select set_config('maap.test.reviewer', coalesce((select id::text from auth.users where email = 'reviewer@maapflow.local'), ''), true);
do $$ begin
  if current_setting('maap.test.engineer') = '' or current_setting('maap.test.reviewer') = '' then
    raise exception 'Provision both development fixtures before executing this test.';
  end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('maap.test.engineer'), true);
do $$
declare
  capture_id uuid;
  changed integer;
begin
  if not exists (select 1 from public.location_boq_items where location_id = '22222222-2222-4222-8222-222222222222')
    or exists (select 1 from public.projects where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
    or exists (select 1 from public.locations where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
    or exists (select 1 from public.boq_items where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc')
    or exists (select 1 from public.location_boq_items where project_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') then
    raise exception 'Assigned context is missing or unassigned context is visible.';
  end if;

  begin
    insert into public.captures (user_id, project_id, location_id, boq_item_id, source, raw_transcript, idempotency_key)
      values (auth.uid(), '11111111-1111-4111-8111-111111111111', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        '33333333-3333-4333-8333-333333333333', 'typed', 'Unlinked BOQ', gen_random_uuid());
    raise exception 'Unlinked BOQ was accepted.';
  exception when insufficient_privilege then null;
  end;

  insert into public.captures (user_id, project_id, location_id, boq_item_id, source, raw_transcript, idempotency_key)
    values (auth.uid(), '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333', 'wispr', '  length 14.5 m, width 3 m, thickness 150  ', gen_random_uuid())
  returning id into capture_id;
  perform set_config('maap.test.capture', capture_id::text, true);
  update public.captures set confirmation_requested = true where id = capture_id and draft_version = 0;
  update public.captures
    set corrections = '[{"name":"thickness","source":"spoken","value":"150","unit":"mm","evidence":"150 millimetres"}]',
      confirmation_requested = true
    where id = capture_id and draft_version = 1;

  if not exists (select 1 from public.captures where id = capture_id and draft_version = 2 and not confirmation_requested
    and raw_transcript = '  length 14.5 m, width 3 m, thickness 150  ' and jsonb_array_length(corrections) = 1) then
    raise exception 'Stored correction, transcript, version, or confirmation invalidation is incorrect.';
  end if;

  update public.captures set confirmation_requested = true where id = capture_id and draft_version = 1;
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Stale write succeeded.'; end if;

  begin
    update public.captures set corrections = '[]' where id = capture_id;
    raise exception 'Correction history was rewritable.';
  exception when check_violation then null;
  end;
  begin
    update public.captures set raw_transcript = 'changed' where id = capture_id;
    raise exception 'Raw transcript was mutable.';
  exception when insufficient_privilege then null;
  end;
  for attempt in 1..12 loop
    if not public.take_capture_quota('speech') then raise exception 'Speech quota admitted too few requests.'; end if;
  end loop;
  if public.take_capture_quota('speech') or public.take_capture_quota('unrecognized') then
    raise exception 'Speech quota exceeded its policy.';
  end if;
end $$;

select set_config('request.jwt.claim.sub', current_setting('maap.test.reviewer'), true);
do $$
declare
  changed integer;
begin
  if not exists (select 1 from public.captures where id = current_setting('maap.test.capture')::uuid) then
    raise exception 'Assigned reviewer cannot read the capture.';
  end if;
  update public.captures set confirmation_requested = true where id = current_setting('maap.test.capture')::uuid;
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Reviewer was able to confirm a draft.'; end if;
  if not public.take_capture_quota('speech') then raise exception 'Quota is not scoped to the authenticated account.'; end if;

  begin
    insert into public.captures (user_id, project_id, location_id, boq_item_id, source, raw_transcript, idempotency_key)
      values (auth.uid(), '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222',
        '33333333-3333-4333-8333-333333333333', 'typed', 'Reviewer write', gen_random_uuid());
    raise exception 'Reviewer was able to insert a capture.';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
select 'Phase 1 and Phase 2 permission assertions passed' as result;
rollback;
