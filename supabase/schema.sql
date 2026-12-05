-- SafeHer / Tsinat support cases.
-- Run this once in the Supabase SQL editor (Dashboard → SQL → New query).
--
-- Who can do what (enforced by row-level security, not by the apps):
--   * The extension (public "anon" key) can only ADD a case. It cannot read,
--     change or delete any case, including the one it just sent.
--   * Signed-in dashboard users can read and update cases ONLY if their user
--     id is in public.staff. Signing up on the dashboard is not enough: an
--     admin adds staff here (see the bottom of this file).

create extension if not exists pgcrypto;

-- Tsinat staff allowed to see cases -----------------------------------------
create table if not exists public.staff (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  name       text,
  added_at   timestamptz not null default now()
);
alter table public.staff enable row level security;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = auth.uid());
$$;

drop policy if exists "staff can see staff list" on public.staff;
create policy "staff can see staff list" on public.staff for select to authenticated using (public.is_staff());
revoke all on public.staff from anon;

-- Cases ----------------------------------------------------------------------
create table if not exists public.cases (
  id                 uuid primary key default gen_random_uuid(),
  reference          text not null unique check (reference ~ '^TS-[A-Z0-9]{8}$'),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  -- what the user chose to share
  platform           text check (char_length(platform) <= 100),
  site_url           text check (char_length(site_url) <= 1000),
  sender             text check (char_length(sender) <= 200),
  message            text check (char_length(message) <= 4000),
  level              text not null check (level in ('none', 'concerning', 'high')),
  categories         text[] not null default '{}' check (cardinality(categories) <= 7),
  explanation        text check (char_length(explanation) <= 1000),
  detected_at        timestamptz,
  contact_method     text not null default 'none' check (contact_method in ('none', 'phone', 'telegram', 'whatsapp', 'email')),
  contact_value      text check (char_length(contact_value) <= 200),
  safe_to_call       boolean,
  best_time          text check (char_length(best_time) <= 100),
  preferred_language text check (char_length(preferred_language) <= 40),
  user_note          text check (char_length(user_note) <= 1000),

  -- staff only
  status             text not null default 'new' check (status in ('new', 'in_review', 'escalated', 'referred', 'closed')),
  assigned_to        uuid references auth.users (id),
  staff_notes        text
);
create index if not exists cases_created_at on public.cases (created_at desc);
create index if not exists cases_status on public.cases (status);

alter table public.cases enable row level security;

-- The extension may only insert brand-new cases with no staff fields set.
drop policy if exists "anyone can submit a case" on public.cases;
create policy "anyone can submit a case" on public.cases for insert to anon, authenticated
  with check (status = 'new' and assigned_to is null and staff_notes is null);

drop policy if exists "staff read cases" on public.cases;
create policy "staff read cases" on public.cases for select to authenticated using (public.is_staff());

drop policy if exists "staff update cases" on public.cases;
create policy "staff update cases" on public.cases for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- Column privileges: the public key can only write the user-facing columns.
revoke all on public.cases from anon, authenticated;
grant insert (reference, platform, site_url, sender, message, level, categories, explanation, detected_at,
              contact_method, contact_value, safe_to_call, best_time, preferred_language, user_note)
  on public.cases to anon;
-- Staff can read everything but only change the case-handling fields, so what
-- the user sent stays exactly as she sent it.
grant select on public.cases to authenticated;
grant update (status, assigned_to, staff_notes) on public.cases to authenticated;
grant insert (reference, platform, site_url, sender, message, level, categories, explanation, detected_at,
              contact_method, contact_value, safe_to_call, best_time, preferred_language, user_note)
  on public.cases to authenticated;

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists cases_touch on public.cases;
create trigger cases_touch before update on public.cases for each row execute function public.touch_updated_at();

-- Adding a staff member ------------------------------------------------------
-- 1. The person signs up on the dashboard (or you invite them under
--    Authentication → Users).
-- 2. Run, with their email:
--      insert into public.staff (user_id, name)
--      select id, 'Their name' from auth.users where email = 'person@example.org';
