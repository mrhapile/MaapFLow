create schema maapflow_private;
revoke all on schema maapflow_private from public, anon;
grant usage on schema maapflow_private to authenticated;

create table maapflow_private.capture_quota (
  user_id uuid not null references auth.users (id) on delete cascade,
  bucket text not null,
  opened_at timestamptz not null,
  attempts integer not null,
  primary key (user_id, bucket)
);
alter table maapflow_private.capture_quota enable row level security;

create function maapflow_private.take_capture_quota(request_bucket text) returns boolean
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

create function public.take_capture_quota(request_bucket text) returns boolean
language sql security invoker set search_path = '' as $$
  select maapflow_private.take_capture_quota(request_bucket);
$$;

revoke execute on function maapflow_private.take_capture_quota(text) from public, anon;
revoke execute on function public.take_capture_quota(text) from public, anon;
grant execute on function maapflow_private.take_capture_quota(text) to authenticated;
grant execute on function public.take_capture_quota(text) to authenticated;
