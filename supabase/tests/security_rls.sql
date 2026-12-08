begin;

create extension if not exists pgtap with schema extensions;
select extensions.plan(9);

-- Auth signup metadata is deliberately hostile: the profile trigger must ignore role.
insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('f1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'student-one@kasauti.test', '', now(), '{}', '{"full_name":"Synthetic Student One","role":"platform_admin"}', now(), now()),
  ('f1000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'student-two@kasauti.test', '', now(), '{}', '{"full_name":"Synthetic Student Two"}', now(), now()),
  ('f1000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'recruiter-one@kasauti.test', '', now(), '{}', '{"full_name":"Synthetic Recruiter One"}', now(), now()),
  ('f1000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'recruiter-two@kasauti.test', '', now(), '{}', '{"full_name":"Synthetic Recruiter Two"}', now(), now())
on conflict (id) do nothing;

update public.profiles set role = 'employer'
where id in ('f1000000-0000-4000-8000-000000000003', 'f1000000-0000-4000-8000-000000000004');

insert into public.employer_profiles (id, slug, organization_name, organization_type, industry)
values
  ('f2000000-0000-4000-8000-000000000001', 'rls-test-company-one', 'Synthetic RLS Company One', 'company', 'Testing'),
  ('f2000000-0000-4000-8000-000000000002', 'rls-test-company-two', 'Synthetic RLS Company Two', 'company', 'Testing')
on conflict (id) do nothing;

insert into public.employer_memberships (employer_profile_id, user_id, membership_role)
values
  ('f2000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000003', 'owner'),
  ('f2000000-0000-4000-8000-000000000002', 'f1000000-0000-4000-8000-000000000004', 'owner')
on conflict (employer_profile_id, user_id) do nothing;

insert into public.student_profiles (profile_id, academic_year)
values
  ('f1000000-0000-4000-8000-000000000001', 2),
  ('f1000000-0000-4000-8000-000000000002', 3)
on conflict (profile_id) do nothing;

insert into public.student_private_contacts (student_profile_id, contact_email)
values ('f1000000-0000-4000-8000-000000000002', 'private-two@kasauti.test')
on conflict (student_profile_id) do nothing;

insert into public.internships (id, employer_profile_id)
values
  ('f3000000-0000-4000-8000-000000000001', 'f2000000-0000-4000-8000-000000000001'),
  ('f3000000-0000-4000-8000-000000000002', 'f2000000-0000-4000-8000-000000000002')
on conflict (id) do nothing;

insert into public.internship_terms_versions (
  id, internship_id, version_number, title, description, learning_objectives,
  responsibilities, work_mode, eligible_academic_years, earliest_start_date,
  latest_start_date, min_duration_weeks, preferred_duration_weeks, max_duration_weeks,
  min_weekly_hours, preferred_weekly_hours, max_weekly_hours, min_total_hours,
  paid_status, guaranteed_stipend_paise, ppo
)
values (
  'f4000000-0000-4000-8000-000000000001',
  'f3000000-0000-4000-8000-000000000001',
  1, 'RLS test opening', 'A synthetic description used only to exercise row policies.',
  '{"Practice a supervised task"}', '{"Review synthetic sample work"}', 'remote', '{2,3,4}',
  '2027-05-01', '2027-06-01', 4, 6, 8, 10, 15, 20, 40, 'unpaid', 0, 'not_available'
)
on conflict (id) do nothing;

update public.internships
set current_terms_version_id = 'f4000000-0000-4000-8000-000000000001'
where id = 'f3000000-0000-4000-8000-000000000001';

insert into public.match_interests (
  student_profile_id, internship_id, internship_terms_version_id,
  student_interested_at, employer_interested_at
)
values (
  'f1000000-0000-4000-8000-000000000002',
  'f3000000-0000-4000-8000-000000000001',
  'f4000000-0000-4000-8000-000000000001', now(), now()
)
on conflict (student_profile_id, internship_id) do update
set student_interested_at = excluded.student_interested_at,
    employer_interested_at = excluded.employer_interested_at,
    contact_share_consented_at = null,
    contact_share_revoked_at = null;

select extensions.is(
  (select role::text from public.profiles where id = 'f1000000-0000-4000-8000-000000000001'),
  'student',
  'signup metadata cannot assign an administrative role'
);

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"f1000000-0000-4000-8000-000000000001","role":"authenticated","aud":"authenticated"}', true);

select extensions.is(
  (select count(*) from public.student_private_contacts
    where student_profile_id = 'f1000000-0000-4000-8000-000000000002'),
  0::bigint,
  'a student cannot read another student contact'
);

select extensions.throws_ok(
  $$update public.profiles set role = 'platform_admin' where id = 'f1000000-0000-4000-8000-000000000001'$$,
  '42501', null,
  'a student cannot promote their profile role'
);

select extensions.throws_ok(
  $$update public.skill_evidence set score = 1 where false$$,
  '42501', null,
  'a student cannot write assessment scores'
);

select set_config('request.jwt.claims',
  '{"sub":"f1000000-0000-4000-8000-000000000003","role":"authenticated","aud":"authenticated"}', true);

select extensions.is(
  (select count(*) from public.student_profiles),
  0::bigint,
  'an employer cannot query student profile rows'
);

select extensions.is(
  (select count(*) from public.internships where id = 'f3000000-0000-4000-8000-000000000002'),
  0::bigint,
  'an employer cannot read another company opening'
);

select extensions.is(
  (select count(*) from public.student_private_contacts
    where student_profile_id = 'f1000000-0000-4000-8000-000000000002'),
  0::bigint,
  'mutual interest alone does not reveal student contact'
);

select extensions.throws_ok(
  $$update public.internships set status = 'published' where id = 'f3000000-0000-4000-8000-000000000001'$$,
  '42501', null,
  'an employer cannot directly publish an opening'
);

reset role;
update public.match_interests
set contact_share_consented_at = now()
where student_profile_id = 'f1000000-0000-4000-8000-000000000002'
  and internship_id = 'f3000000-0000-4000-8000-000000000001';

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"f1000000-0000-4000-8000-000000000003","role":"authenticated","aud":"authenticated"}', true);

select extensions.is(
  (select count(*) from public.student_private_contacts
    where student_profile_id = 'f1000000-0000-4000-8000-000000000002'),
  1::bigint,
  'contact is revealed to the matched employer after explicit consent'
);

select * from extensions.finish();
rollback;
