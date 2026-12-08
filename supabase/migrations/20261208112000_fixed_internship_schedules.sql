-- Fixed schedule fields become the active MVP contract. Legacy schedule ranges remain
-- available to preserve historical terms and offers; ambiguous rows are never rewritten.
alter table public.internship_terms_versions
  add column if not exists joining_date date,
  add column if not exists duration_weeks smallint,
  add column if not exists hours_per_week smallint,
  add column if not exists end_date_exclusive date generated always as
    (joining_date + (duration_weeks::integer * 7)) stored,
  add column if not exists total_internship_hours integer generated always as
    (duration_weeks::integer * hours_per_week::integer) stored;

alter table public.internship_terms_versions
  add constraint internship_terms_duration_weeks_check
    check (duration_weeks is null or duration_weeks between 1 and 104),
  add constraint internship_terms_hours_per_week_check
    check (hours_per_week is null or hours_per_week between 1 and 168);

-- Only backfill legacy terms where the old range already described one fixed value.
update public.internship_terms_versions
set joining_date = earliest_start_date,
    duration_weeks = preferred_duration_weeks,
    hours_per_week = preferred_weekly_hours
where earliest_start_date = latest_start_date
  and min_duration_weeks = preferred_duration_weeks
  and preferred_duration_weeks = max_duration_weeks
  and min_weekly_hours = preferred_weekly_hours
  and preferred_weekly_hours = max_weekly_hours;

create or replace function private.capture_fixed_internship_schedule()
returns trigger language plpgsql
set search_path = pg_catalog, public, private
as $$
begin
  -- The current publisher maps fixed values to singleton legacy columns. Existing
  -- records with non-singleton ranges retain NULL fixed fields for manual confirmation.
  if new.earliest_start_date = new.latest_start_date
    and new.min_duration_weeks = new.preferred_duration_weeks
    and new.preferred_duration_weeks = new.max_duration_weeks
    and new.min_weekly_hours = new.preferred_weekly_hours
    and new.preferred_weekly_hours = new.max_weekly_hours then
    new.joining_date := new.earliest_start_date;
    new.duration_weeks := new.preferred_duration_weeks;
    new.hours_per_week := new.preferred_weekly_hours;
  end if;
  return new;
end;
$$;

create trigger capture_fixed_internship_schedule
before insert on public.internship_terms_versions
for each row execute function private.capture_fixed_internship_schedule();

comment on column public.internship_terms_versions.joining_date is 'Fixed inclusive start date for the internship.';
comment on column public.internship_terms_versions.end_date_exclusive is 'Generated exclusive end boundary: joining_date plus duration_weeks * 7 days.';
comment on column public.internship_terms_versions.duration_weeks is 'Confirmed fixed internship duration in weeks.';
comment on column public.internship_terms_versions.hours_per_week is 'Confirmed fixed weekly hours.';
comment on column public.internship_terms_versions.total_internship_hours is 'Generated total schedule hours: duration_weeks * hours_per_week * 7.';

-- Keep historical FlexMatch rows and legacy schedule ranges intact; the active app
-- no longer queries or exposes those tables/columns.
revoke all on table public.flexmatch_proposals from anon, authenticated;
comment on table public.flexmatch_proposals is 'Deprecated for the fixed-schedule MVP. Historical rows are retained and ordinary API roles have no access.';
