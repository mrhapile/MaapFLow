create or replace function maapflow_private.take_capture_quota(request_bucket text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  requester uuid := auth.uid();
  current_time_utc timestamptz := clock_timestamp();
  cutoff timestamptz;
  allowance integer;
  accepted boolean;
begin
  if requester is null then return false; end if;
  case request_bucket
    when 'draft' then allowance := 40; cutoff := current_time_utc - interval '1 minute';
    when 'speech' then allowance := 12; cutoff := current_time_utc - interval '5 minutes';
    when 'extraction' then allowance := 20; cutoff := current_time_utc - interval '5 minutes';
    when 'export' then allowance := 10; cutoff := current_time_utc - interval '1 minute';
    else return false;
  end case;
  insert into maapflow_private.capture_quota as quota (user_id, bucket, opened_at, attempts)
  values (requester, request_bucket, current_time_utc, 1)
  on conflict (user_id, bucket) do update
    set opened_at = case when quota.opened_at <= cutoff then current_time_utc else quota.opened_at end,
        attempts = case when quota.opened_at <= cutoff then 1 else quota.attempts + 1 end
    where quota.opened_at <= cutoff or quota.attempts < allowance
  returning true into accepted;
  return coalesce(accepted, false);
end;
$$;

create table public.measurement_revisions (
  id uuid primary key default gen_random_uuid(),
  capture_id uuid not null references public.captures(id),
  project_id uuid not null references public.projects(id),
  submitted_by uuid not null references auth.users(id),
  revision integer not null,
  draft_version integer not null,
  request_id uuid not null,
  submitted_at timestamptz not null default now(),
  snapshot jsonb not null,
  unique (capture_id, revision),
  unique (submitted_by, request_id)
);
create index measurement_revisions_project on public.measurement_revisions(project_id, submitted_at);
create table public.review_events (
  revision_id uuid primary key references public.measurement_revisions(id),
  actor_id uuid not null references auth.users(id),
  decision text not null check (decision in ('approved', 'returned')),
  reason text,
  created_at timestamptz not null default now(),
  check (decision <> 'returned' or (reason is not null and length(btrim(reason)) between 1 and 1000))
);
create table public.audit_events (
  id bigint generated always as identity primary key,
  revision_id uuid not null references public.measurement_revisions(id),
  actor_id uuid not null references auth.users(id),
  action text not null check (action in ('submitted', 'approved', 'returned')),
  created_at timestamptz not null default now(),
  unique (revision_id, action)
);
create table public.exports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id),
  actor_id uuid not null references auth.users(id),
  request_id uuid not null,
  created_at timestamptz not null default now(),
  unique (actor_id, request_id)
);
create table public.export_lines (
  export_id uuid not null references public.exports(id),
  revision_id uuid not null references public.measurement_revisions(id),
  position integer not null,
  snapshot jsonb not null,
  primary key (export_id, position),
  unique (export_id, revision_id)
);
create index export_lines_revision on public.export_lines(revision_id);
create index exports_project_actor on public.exports(project_id, actor_id);
create index measurement_revisions_actor on public.measurement_revisions(submitted_by);
create index review_events_actor on public.review_events(actor_id);
create index audit_events_actor on public.audit_events(actor_id);

alter table public.measurement_revisions enable row level security;
alter table public.review_events enable row level security;
alter table public.audit_events enable row level security;
alter table public.exports enable row level security;
alter table public.export_lines enable row level security;
revoke all on public.measurement_revisions, public.review_events, public.audit_events,
  public.exports, public.export_lines from public, anon, authenticated;
grant select on public.measurement_revisions, public.review_events, public.audit_events,
  public.exports, public.export_lines to authenticated;

create policy revision_visibility on public.measurement_revisions for select to authenticated using (
  exists (select 1 from public.project_memberships m where m.project_id = measurement_revisions.project_id
    and m.user_id = (select auth.uid()) and (m.role = 'reviewer' or m.user_id = measurement_revisions.submitted_by))
);
create policy review_visibility on public.review_events for select to authenticated using (
  exists (select 1 from public.measurement_revisions r where r.id = review_events.revision_id)
);
create policy audit_visibility on public.audit_events for select to authenticated using (
  exists (select 1 from public.measurement_revisions r where r.id = audit_events.revision_id)
);
create policy export_visibility on public.exports for select to authenticated using (
  actor_id = (select auth.uid()) and exists (select 1 from public.project_memberships m
    where m.project_id = exports.project_id and m.user_id = (select auth.uid()) and m.role = 'reviewer')
);
create policy export_line_visibility on public.export_lines for select to authenticated using (
  exists (select 1 from public.exports e where e.id = export_lines.export_id)
);

create function maapflow_private.guard_workflow_draft() returns trigger
language plpgsql security definer set search_path = '' as $$
declare decision text;
begin
  select coalesce(e.decision, 'pending') into decision
  from public.measurement_revisions r left join public.review_events e on e.revision_id = r.id
  where r.capture_id = old.id order by r.revision desc limit 1;
  if decision in ('pending', 'approved') then
    raise sqlstate 'PT409' using message = 'This draft is locked by its submission.';
  end if;
  return new;
end;
$$;
revoke execute on function maapflow_private.guard_workflow_draft() from public, anon, authenticated;
create trigger guard_workflow_draft before update on public.captures
for each row execute function maapflow_private.guard_workflow_draft();

-- Reconstruct the selected dimensions under the capture lock using PostgreSQL exact numerics.
create function maapflow_private.freeze_measurement(c public.captures, checked_exact text) returns jsonb
language plpgsql set search_path = '' as $$
declare
  field_name text;
  input jsonb;
  fields jsonb := '[]';
  factor numeric;
  metres numeric;
  volume numeric := 1;
  transcript text := case when c.source = 'speech' then coalesce(c.source_metadata->>'reviewedTranscript', c.raw_transcript) else c.raw_transcript end;
  unit_pattern text;
begin
  foreach field_name in array array['length','width','thickness'] loop
    select item into input from jsonb_array_elements(c.corrections) with ordinality as x(item, pos)
    where item->>'name' = field_name order by pos desc limit 1;
    if input is null then
      if (c.extraction->'ambiguous') ? field_name or
        (select count(distinct (item->>'value', item->>'unit'))
         from jsonb_array_elements(c.extraction->'fields') item where item->>'name' = field_name) <> 1 then
        raise sqlstate 'PT422' using message = 'Resolve every dimension before submitting.';
      end if;
      select item || jsonb_build_object('source', coalesce(item->>'source', 'parser')) into input
      from jsonb_array_elements(c.extraction->'fields') item where item->>'name' = field_name limit 1;
    end if;
    factor := case input->>'unit' when 'm' then 1 when 'cm' then 0.01 when 'mm' then 0.001
      when 'ft' then 0.3048 when 'in' then 0.0254 end;
    unit_pattern := case input->>'unit' when 'm' then 'm|metres?|meters?' when 'cm' then 'cm|centimetres?|centimeters?'
      when 'mm' then 'mm|millimetres?|millimeters?' when 'ft' then 'ft|feet|foot' when 'in' then 'in|inch|inches' end;
    if coalesce(input->>'source', '') not in ('parser', 'llm', 'manual', 'spoken') or factor is null or coalesce(input->>'value', '') !~ '^[0-9]{1,12}(\.[0-9]{1,12})?$'
       or nullif(input->>'evidence', '') is null then
      raise sqlstate 'PT422' using message = 'Every dimension must have a valid value, explicit unit and evidence.';
    end if;
    if input->>'source' in ('parser', 'llm') and (
      strpos(transcript, input->>'evidence') = 0 or input->>'evidence' !~*
        ('(^|[^a-z0-9.+-])' || replace(input->>'value', '.', '[.]') || '[[:space:]]*(' || unit_pattern || ')([^a-z0-9_]|$)')
    ) then
      raise sqlstate 'PT422' using message = 'Dimension evidence must contain its stated value and unit.';
    end if;
    metres := (input->>'value')::numeric * factor;
    if metres <= 0 or metres > (case when field_name = 'thickness' then 10 else 1000 end) then
      raise sqlstate 'PT422' using message = 'Dimension is outside the supported range.';
    end if;
    fields := fields || jsonb_build_array(input || jsonb_build_object('metres', trim_scale(metres)::text));
    volume := volume * metres;
  end loop;
  if trim_scale(volume)::text is distinct from checked_exact then
    raise sqlstate 'PT422' using message = 'Draft evidence and computed volume disagree.';
  end if;
  return jsonb_build_object('fields', fields, 'corrections', c.corrections, 'transcript', c.raw_transcript,
    'source', c.source, 'sourceMetadata', c.source_metadata, 'ruleset', 'rcc-slab-v1',
    'exact', trim_scale(volume)::text, 'display', round(volume, 3)::text,
    'project', (select name from public.projects where id = c.project_id),
    'location', (select name from public.locations where id = c.location_id),
    'boq', (select code from public.boq_items where id = c.boq_item_id),
    'boqName', (select name from public.boq_items where id = c.boq_item_id));
end;
$$;
revoke execute on function maapflow_private.freeze_measurement(public.captures,text) from public, anon, authenticated;

create function maapflow_private.change_workflow(operation text, args jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target uuid := (args->>'id')::uuid;
  request_key uuid := (args->>'key')::uuid;
  expected integer := (args->>'version')::integer;
  c public.captures;
  r public.measurement_revisions;
  e public.review_events;
  exported public.exports;
  return_reason text := nullif(btrim(args->>'reason'), '');
  approved_rows jsonb;
  approved_ids jsonb;
begin
  if actor is null then raise sqlstate 'PT401' using message = 'Authentication required.'; end if;

  if operation = 'export' then
    if not exists (select 1 from public.project_memberships m where m.project_id = target
      and m.user_id = actor and m.role = 'reviewer') then
      raise sqlstate 'PT403' using message = 'Only assigned reviewers can export this project.';
    end if;
    if request_key is null or jsonb_typeof(args->'ids') is distinct from 'array' then
      raise sqlstate 'PT422' using message = 'Preview approved revisions before exporting.';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('export:' || actor::text, 0));
    select * into exported from public.exports where actor_id = actor and request_id = request_key;
    if found then
      if exported.project_id <> target or (select jsonb_agg(l.revision_id order by l.position)
        from public.export_lines l where l.export_id = exported.id) is distinct from args->'ids' then
        raise sqlstate 'PT409' using message = 'Export request key already used.';
      end if;
      return jsonb_build_object('id', exported.id);
    end if;
    if not maapflow_private.take_capture_quota('export') then
      raise sqlstate 'PT429' using message = 'Export limit reached. Try again shortly.';
    end if;
    select jsonb_agg(candidate order by candidate.submitted_at, candidate.id),
      jsonb_agg(candidate.id order by candidate.submitted_at, candidate.id)
      into approved_rows, approved_ids
    from (select rr.id, rr.revision, rr.snapshot, rr.submitted_at, ev.created_at as approved_at
      from public.measurement_revisions rr join public.review_events ev on ev.revision_id = rr.id
      where rr.project_id = target and ev.decision = 'approved'
      order by rr.submitted_at, rr.id limit 1001) candidate;
    if approved_ids is null then raise sqlstate 'PT422' using message = 'No approved revisions to export.'; end if;
    if jsonb_array_length(approved_ids) > 1000 then raise sqlstate 'PT422' using message = 'Project exceeds the 1,000-row export limit.'; end if;
    if approved_ids is distinct from args->'ids' then
      raise sqlstate 'PT409' using message = 'Approved revisions changed. Refresh the export preview.';
    end if;
    insert into public.exports(project_id, actor_id, request_id) values (target, actor, request_key) returning * into exported;
    insert into public.export_lines(export_id, revision_id, position, snapshot)
      select exported.id, (item->>'id')::uuid, pos, item
      from jsonb_array_elements(approved_rows) with ordinality as x(item, pos);
    return jsonb_build_object('id', exported.id);
  end if;

  if operation = 'submit' then
    if request_key is null or expected is null then raise sqlstate 'PT422' using message = 'Expected version and request key are required.'; end if;
    perform pg_advisory_xact_lock(hashtextextended('submit:' || actor::text, 0));
    select * into c from public.captures where id = target for update;
    if not found or c.user_id <> actor or not exists (select 1 from public.project_memberships m
      where m.project_id = c.project_id and m.user_id = actor and m.role = 'engineer') then
      raise sqlstate 'PT403' using message = 'Only the assigned engineer who owns this draft can submit it.';
    end if;
    select * into r from public.measurement_revisions where submitted_by = actor and request_id = request_key;
    if found then
      if r.capture_id <> target or r.draft_version <> expected then
        raise sqlstate 'PT409' using message = 'Submission request key already used.';
      end if;
      return jsonb_build_object('id', r.id, 'revision', r.revision);
    end if;
    select * into r from public.measurement_revisions where capture_id = target order by revision desc limit 1;
    if c.draft_version <> expected or (r.id is not null and not exists (
      select 1 from public.review_events where revision_id = r.id and decision = 'returned')) then
      raise sqlstate 'PT409' using message = 'Draft or review state changed. Reload the draft.';
    end if;
    if c.status <> 'draft' or not c.confirmation_requested then
      raise sqlstate 'PT422' using message = 'Confirm the current draft before submitting.';
    end if;
    insert into public.measurement_revisions(capture_id, project_id, submitted_by, revision, draft_version, request_id, snapshot)
      values (c.id, c.project_id, actor, coalesce(r.revision, 0) + 1, expected, request_key,
        maapflow_private.freeze_measurement(c, args->>'exact')) returning * into r;
    insert into public.audit_events(revision_id, actor_id, action) values (r.id, actor, 'submitted');
    return jsonb_build_object('id', r.id, 'revision', r.revision);
  end if;

  if operation not in ('approved', 'returned') or operation is null then
    raise sqlstate 'PT422' using message = 'Invalid workflow operation.';
  end if;
  select * into r from public.measurement_revisions where id = target;
  if not found or r.submitted_by = actor or not exists (select 1 from public.project_memberships m
    where m.project_id = r.project_id and m.user_id = actor and m.role = 'reviewer') then
    raise sqlstate 'PT403' using message = 'Only an independent reviewer assigned to this project can decide.';
  end if;
  if operation = 'returned' and (return_reason is null or length(return_reason) > 1000) then
    raise sqlstate 'PT422' using message = 'Enter a return reason of 1 to 1,000 characters.';
  end if;
  perform 1 from public.captures where id = r.capture_id for update;
  if exists (select 1 from public.review_events where revision_id = r.id) then
    raise sqlstate 'PT409' using message = 'This revision already has a decision. Reload the review.';
  end if;
  insert into public.review_events(revision_id, actor_id, decision, reason)
    values (r.id, actor, operation, case when operation = 'returned' then return_reason end) returning * into e;
  if operation = 'returned' then
    update public.captures set confirmation_requested = false where id = r.capture_id;
  end if;
  insert into public.audit_events(revision_id, actor_id, action) values (r.id, actor, operation);
  return jsonb_build_object('id', r.id, 'decision', e.decision);
end;
$$;

create function public.change_workflow(operation text, args jsonb) returns jsonb
language sql security invoker set search_path = '' as $$
  select maapflow_private.change_workflow(operation, args);
$$;
revoke execute on function maapflow_private.change_workflow(text,jsonb), public.change_workflow(text,jsonb) from public, anon;
grant execute on function maapflow_private.change_workflow(text,jsonb), public.change_workflow(text,jsonb) to authenticated;

create function maapflow_private.reject_workflow_rewrite() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise sqlstate 'PT409' using message = 'Stored workflow history is immutable.';
end;
$$;
revoke execute on function maapflow_private.reject_workflow_rewrite() from public, anon, authenticated;

create trigger immutable_revision before update or delete on public.measurement_revisions
for each row execute function maapflow_private.reject_workflow_rewrite();
create trigger immutable_review_event before update or delete on public.review_events
for each row execute function maapflow_private.reject_workflow_rewrite();
create trigger immutable_audit_event before update or delete on public.audit_events
for each row execute function maapflow_private.reject_workflow_rewrite();
create trigger immutable_export before update or delete on public.exports
for each row execute function maapflow_private.reject_workflow_rewrite();
create trigger immutable_export_line before update or delete on public.export_lines
for each row execute function maapflow_private.reject_workflow_rewrite();
