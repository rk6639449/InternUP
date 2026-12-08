-- Identity, account state, and server-controlled authorization primitives.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

create type public.user_role as enum (
  'student', 'employer', 'institution_admin', 'platform_admin'
);

create type public.account_status as enum ('active', 'suspended', 'deleted');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  full_name text not null check (length(btrim(full_name)) between 1 and 160),
  role public.user_role not null default 'student',
  onboarding_completed boolean not null default false,
  account_status public.account_status not null default 'active',
  preferred_language text not null default 'en'
    check (preferred_language in ('en', 'hi')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function private.current_role()
returns public.user_role
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select p.role
  from public.profiles as p
  where p.id = auth.uid()
    and p.account_status = 'active'
$$;

create function private.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$ select private.current_role() is not null $$;

create function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$ select private.current_role() = 'platform_admin'::public.user_role $$;

create function private.is_service_role()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select coalesce(auth.role() = 'service_role', false)
    or session_user in ('postgres', 'supabase_admin')
$$;

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create function private.guard_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if new.id is distinct from old.id then
    raise exception 'Profile identity cannot be changed';
  end if;

  if not private.is_service_role()
    and (new.role is distinct from old.role
      or new.account_status is distinct from old.account_status) then
    raise exception 'Role and account status are server-controlled';
  end if;

  return new;
end;
$$;

create function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  display_name text;
begin
  display_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(new.email, '@', 1), ''),
    'New member'
  );

  -- Signup metadata is display text only; every public signup starts as a student.
  insert into public.profiles (id, full_name, role)
  values (new.id, left(display_name, 160), 'student')
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function private.set_updated_at();

create trigger profiles_guard_privileges
before update on public.profiles
for each row execute function private.guard_profile_privileges();

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_auth_user();

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, onboarding_completed, preferred_language)
  on public.profiles to authenticated;
grant all on public.profiles to service_role;

create policy profiles_read_self_or_platform_admin
on public.profiles for select to authenticated
using ((id = auth.uid() and private.is_active_user()) or private.is_platform_admin());

create policy profiles_update_self
on public.profiles for update to authenticated
using (id = auth.uid() and private.is_active_user())
with check (id = auth.uid() and private.is_active_user());

revoke all on all functions in schema private from public, anon;
grant execute on function private.current_role() to authenticated, service_role;
grant execute on function private.is_active_user() to authenticated, service_role;
grant execute on function private.is_platform_admin() to authenticated, service_role;
grant execute on function private.is_service_role() to authenticated, service_role;
grant execute on function private.current_role() to anon;
grant execute on function private.is_platform_admin() to anon;
