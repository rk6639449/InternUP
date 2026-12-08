-- Additive Phase 2 bootstrap. Public users can promote only their own newly
-- registered account to employer through these narrowly scoped RPCs.
create or replace function private.guard_profile_privileges()
returns trigger language plpgsql security definer
set search_path = pg_catalog, public, auth, private
as $$
begin
  if new.id is distinct from old.id then raise exception 'Profile identity cannot be changed'; end if;
  if new.account_status is distinct from old.account_status and not private.is_service_role() then
    raise exception 'Account status is server-controlled';
  end if;
  if new.role is distinct from old.role and not private.is_service_role() then
    if not (old.role = 'student' and new.role = 'employer' and auth.uid() = old.id
      and exists (select 1 from public.employer_memberships m where m.user_id = old.id and m.is_active)) then
      raise exception 'Role is server-controlled';
    end if;
  end if;
  return new;
end $$;

create function public.register_employer_user()
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth, private
as $$
declare caller uuid := auth.uid(); employer_id uuid;
begin
  if caller is null or private.current_role() <> 'student' then raise exception 'Authenticated student required'; end if;
  if exists (select 1 from public.employer_memberships where user_id = caller and is_active) then
    update public.profiles set role = 'employer' where id = caller;
    return;
  end if;
  insert into public.employer_profiles (slug, organization_name, organization_type, industry)
  values ('pending-' || replace(caller::text, '-', ''), 'Pending organization', 'company', 'Pending')
  returning id into employer_id;
  insert into public.employer_memberships (employer_profile_id, user_id, membership_role)
  values (employer_id, caller, 'owner');
  update public.profiles set role = 'employer' where id = caller;
end $$;

create function public.complete_employer_onboarding(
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
  if length(btrim(organization_name)) not between 2 and 200
    or length(btrim(industry)) not between 2 and 100
    or length(btrim(district)) not between 2 and 100 then raise exception 'Invalid organization details'; end if;
  update public.employer_profiles set organization_name = btrim(organization_name),
    organization_type = complete_employer_onboarding.organization_type,
    industry = btrim(complete_employer_onboarding.industry), district = btrim(complete_employer_onboarding.district)
  where id = employer.id;
  insert into public.employer_verifications (employer_profile_id, submitted_by)
  values (employer.id, caller);
  update public.profiles set onboarding_completed = true where id = caller;
end $$;

revoke all on function public.register_employer_user() from public, anon;
revoke all on function public.complete_employer_onboarding(text, public.employer_type, text, text) from public, anon;
grant execute on function public.register_employer_user() to authenticated;
grant execute on function public.complete_employer_onboarding(text, public.employer_type, text, text) to authenticated;
