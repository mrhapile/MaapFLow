-- LOCAL DEVELOPMENT ONLY. Never include this file in production deployment steps.
-- Create these two users in the local Supabase Auth UI first, then run manually:
--   engineer@maapflow.local and reviewer@maapflow.local
-- No passwords or auth identities are created by this fixture.
begin;
insert into public.projects (id, name) values ('11111111-1111-4111-8111-111111111111', 'Orchid Tower')
on conflict (id) do update set name = excluded.name;
insert into public.locations (id, project_id, name) values
 ('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','Level 1')
on conflict (id) do update set name = excluded.name;
insert into public.boq_items (id, project_id, code, name) values
 ('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','RCC-SLAB-01','RCC rectangular slab')
on conflict (id) do update set code = excluded.code, name = excluded.name;
insert into public.location_boq_items (project_id, location_id, boq_item_id) values
 ('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333')
on conflict do nothing;
insert into public.project_memberships (project_id, user_id, role)
select '11111111-1111-4111-8111-111111111111', id, 'engineer'::public.project_role from auth.users where email = 'engineer@maapflow.local'
on conflict (project_id, user_id) do update set role = excluded.role;
insert into public.project_memberships (project_id, user_id, role)
select '11111111-1111-4111-8111-111111111111', id, 'reviewer'::public.project_role from auth.users where email = 'reviewer@maapflow.local'
on conflict (project_id, user_id) do update set role = excluded.role;
commit;
