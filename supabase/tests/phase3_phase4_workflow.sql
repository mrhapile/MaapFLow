-- Use only an isolated development database with both Auth fixtures. All writes roll back.
begin;
select set_config('maap.test.engineer', (select id::text from auth.users where email = 'engineer@maapflow.local'), true);
select set_config('maap.test.reviewer', (select id::text from auth.users where email = 'reviewer@maapflow.local'), true);
insert into public.projects (id, name) values ('a1111111-1111-4111-8111-111111111111', 'Isolated workflow test');
insert into public.project_memberships (project_id, user_id, role) values
  ('a1111111-1111-4111-8111-111111111111', current_setting('maap.test.engineer')::uuid, 'engineer'),
  ('a1111111-1111-4111-8111-111111111111', current_setting('maap.test.reviewer')::uuid, 'reviewer');
insert into public.locations (id, project_id, name) values
  ('a2222222-2222-4222-8222-222222222222', 'a1111111-1111-4111-8111-111111111111', 'Level 1');
insert into public.boq_items (id, project_id, code, name) values
  ('a3333333-3333-4333-8333-333333333333', 'a1111111-1111-4111-8111-111111111111', 'RCC', 'Slab');
insert into public.location_boq_items (project_id, location_id, boq_item_id) values
  ('a1111111-1111-4111-8111-111111111111', 'a2222222-2222-4222-8222-222222222222', 'a3333333-3333-4333-8333-333333333333');

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('maap.test.engineer'), true);

do $$
declare
  project uuid := 'a1111111-1111-4111-8111-111111111111';
  capture uuid;
  first_id uuid;
  second_id uuid;
  saved_export uuid;
  output jsonb;
  args jsonb;
begin
  insert into public.captures (user_id, project_id, location_id, boq_item_id, source, raw_transcript, extraction, idempotency_key)
  values (auth.uid(), project, 'a2222222-2222-4222-8222-222222222222', 'a3333333-3333-4333-8333-333333333333',
    'wispr', 'Length 14.5 m, width 3 m, thickness 150', '{"ambiguous":[],"fields":[
      {"name":"length","value":"14.5","unit":"m","evidence":"Length 14.5 m"},
      {"name":"width","value":"3","unit":"m","evidence":"width 3 m"},
      {"name":"thickness","value":"150","unit":null,"evidence":"thickness 150"}]}', gen_random_uuid())
  returning id into capture;
  args := jsonb_build_object('id', capture, 'key', gen_random_uuid(), 'version', 0, 'exact', '6.525');

  begin
    perform public.change_workflow('submit', args);
    raise exception 'Unconfirmed draft submitted';
  exception when sqlstate 'PT422' then null;
  end;
  update public.captures set confirmation_requested = true where id = capture;
  begin
    perform public.change_workflow('submit', args || '{"version":1}');
    raise exception 'Missing unit submitted';
  exception when sqlstate 'PT422' then null;
  end;

  update public.captures set corrections = '[{"name":"thickness","source":"manual","value":"150","unit":"mm","evidence":"150 mm"}]'
    where id = capture;
  update public.captures set confirmation_requested = true where id = capture;
  args := args || '{"version":3}';
  output := public.change_workflow('submit', args);
  first_id := (output->>'id')::uuid;
  if first_id is null or output is distinct from public.change_workflow('submit', args) then raise exception 'Retry did not replay'; end if;
  begin
    perform public.change_workflow('submit', args || jsonb_build_object('key', gen_random_uuid()));
    raise exception 'Duplicate submission created';
  exception when sqlstate 'PT409' then null;
  end;
  begin
    update public.captures set confirmation_requested = false where id = capture;
    raise exception 'Pending capture was editable';
  exception when sqlstate 'PT409' then null;
  end;
  begin
    update public.measurement_revisions set snapshot = '{}' where id = first_id;
    raise exception 'Revision could be rewritten';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.audit_events where revision_id = first_id;
    raise exception 'Audit event could be deleted';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.change_workflow('approved', jsonb_build_object('id', first_id));
    raise exception 'Engineer could self-approve';
  exception when sqlstate 'PT403' then null;
  end;

  -- Simulate an authenticated user with no membership of either test project.
  perform set_config('request.jwt.claim.sub', 'a4444444-4444-4444-8444-444444444444', true);
  if exists (select 1 from public.measurement_revisions where id = first_id)
    or exists (select 1 from public.audit_events where revision_id = first_id) then
    raise exception 'Revision or audit visibility escaped project boundary';
  end if;
  begin
    perform public.change_workflow('approved', jsonb_build_object('id', first_id));
    raise exception 'Unassigned reviewer approved';
  exception when sqlstate 'PT403' then null;
  end;

  perform set_config('request.jwt.claim.sub', current_setting('maap.test.reviewer'), true);
  begin
    perform public.change_workflow('export', jsonb_build_object('id', project, 'key', gen_random_uuid(), 'ids', jsonb_build_array(first_id)));
    raise exception 'Pending revision exported';
  exception when sqlstate 'PT422' then null;
  end;
  begin
    perform public.change_workflow('returned', jsonb_build_object('id', first_id, 'reason', ' '));
    raise exception 'Review returned without reason';
  exception when sqlstate 'PT422' then null;
  end;
  perform public.change_workflow('returned', jsonb_build_object('id', first_id, 'reason', 'Check the width'));
  begin
    perform public.change_workflow('approved', jsonb_build_object('id', first_id));
    raise exception 'Stale review decision succeeded';
  exception when sqlstate 'PT409' then null;
  end;

  perform set_config('request.jwt.claim.sub', current_setting('maap.test.engineer'), true);
  if not exists (select 1 from public.captures where id = capture and draft_version = 4 and not confirmation_requested) then
    raise exception 'Return did not unlock and invalidate confirmation';
  end if;
  update public.captures set corrections = corrections || '[{"name":"width","source":"spoken","value":"4","unit":"m","evidence":"width 4 metres"}]'
    where id = capture;
  update public.captures set confirmation_requested = true where id = capture;
  output := public.change_workflow('submit', jsonb_build_object('id', capture, 'key', gen_random_uuid(), 'version', 6, 'exact', '8.7'));
  second_id := (output->>'id')::uuid;
  if (output->>'revision')::integer <> 2 or not exists (
    select 1 from public.measurement_revisions where id = first_id and snapshot->>'exact' = '6.525'
  ) then raise exception 'Returned revision was not preserved'; end if;

  perform set_config('request.jwt.claim.sub', current_setting('maap.test.reviewer'), true);
  perform public.change_workflow('approved', jsonb_build_object('id', second_id));
  if (select count(*) from public.audit_events where revision_id in (first_id, second_id)) <> 4 then
    raise exception 'Audit history did not record both transitions';
  end if;
  begin
    perform public.change_workflow('export', jsonb_build_object('id', project, 'key', gen_random_uuid(), 'ids', jsonb_build_array(first_id, second_id)));
    raise exception 'Returned revision was accepted for export';
  exception when sqlstate 'PT409' then null;
  end;
  args := jsonb_build_object('id', project, 'key', gen_random_uuid(), 'ids', jsonb_build_array(second_id));
  output := public.change_workflow('export', args);
  saved_export := (output->>'id')::uuid;
  if output is distinct from public.change_workflow('export', args) or not exists (
    select 1 from public.export_lines l where l.export_id = saved_export and l.revision_id = second_id
      and l.snapshot->'snapshot'->>'exact' = '8.7'
  ) then raise exception 'Export snapshot or retry failed'; end if;
  begin
    delete from public.export_lines l where l.export_id = saved_export;
    raise exception 'Export snapshot was erasable';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub', current_setting('maap.test.engineer'), true);
  if exists (select 1 from public.export_lines l where l.export_id = saved_export) then raise exception 'Engineer could read reviewer export'; end if;
end $$;
rollback;
