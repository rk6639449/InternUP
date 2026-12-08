create or replace function public.complete_employer_onboarding(
  organization_name text, organization_type public.employer_type,
  industry text, district text
)
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth, private
as $$
declare caller uuid := auth.uid(); employer public.employer_profiles;
begin
  if caller is null or private.current_role() <> 'employer' then raise exception 'Employer account required'; end if;
  select e.* into employer from public.employer_profiles e
  join public.employer_memberships m on m.employer_profile_id = e.id
  where m.user_id = caller and m.is_active and m.membership_role = 'owner'
  order by m.created_at limit 1 for update of e;
  if employer.id is null or employer.verification_status <> 'pending'
    or employer.organization_name <> 'Pending organization' then raise exception 'Onboarding is unavailable'; end if;
  if length(btrim(complete_employer_onboarding.organization_name)) not between 2 and 200
    or length(btrim(complete_employer_onboarding.industry)) not between 2 and 100
    or length(btrim(complete_employer_onboarding.district)) not between 2 and 100 then raise exception 'Invalid organization details'; end if;
  update public.employer_profiles set
    organization_name = btrim(complete_employer_onboarding.organization_name),
    organization_type = complete_employer_onboarding.organization_type,
    industry = btrim(complete_employer_onboarding.industry),
    district = btrim(complete_employer_onboarding.district)
  where id = employer.id;
  insert into public.employer_verifications (employer_profile_id, submitted_by)
  values (employer.id, caller);
  update public.profiles set onboarding_completed = true where id = caller;
end $$;
