revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
create index if not exists captures_project_user_fkey_idx on public.captures(project_id, user_id);
create index if not exists captures_location_project_fkey_idx on public.captures(location_id, project_id);
create index if not exists captures_boq_project_fkey_idx on public.captures(boq_item_id, project_id);
create index if not exists location_boq_boq_project_fkey_idx on public.location_boq_items(boq_item_id, project_id);
create index if not exists location_boq_location_project_fkey_idx on public.location_boq_items(location_id, project_id);
