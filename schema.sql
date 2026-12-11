-- Bright Future Public School: Supabase database schema
-- Run this entire file in Supabase Dashboard > SQL Editor.
-- RLS is enabled on every table. The public website can only submit admission enquiries
-- and read published notices. All operational records require an admin profile.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null default 'staff' check (role in ('admin','staff')),
  created_at timestamptz not null default now()
);

create or replace function public.is_school_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.user_id = (select auth.uid()) and p.role = 'admin'
  );
$$;

revoke all on function public.is_school_admin() from public;
grant execute on function public.is_school_admin() to authenticated;

create table if not exists public.admission_enquiries (
  id bigint generated always as identity primary key,
  reference_no text not null unique,
  student_name text not null,
  class_applying text not null,
  parent_name text not null,
  mobile text not null,
  email text,
  date_of_birth date,
  previous_school_message text,
  status text not null default 'new'
    check (status in ('new','contacted','under_review','accepted','rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  admission_no text not null unique,
  full_name text not null,
  class_name text not null,
  section text,
  parent_name text not null,
  parent_phone text not null,
  date_of_birth date,
  status text not null default 'active' check (status in ('active','inactive','transferred')),
  created_at timestamptz not null default now()
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  attendance_date date not null default current_date,
  attendance_status text not null check (attendance_status in ('present','absent','late','leave')),
  remarks text,
  created_at timestamptz not null default now(),
  unique(student_id, attendance_date)
);

create table if not exists public.fee_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  academic_year text not null,
  amount_due numeric(12,2) not null check (amount_due >= 0),
  amount_paid numeric(12,2) not null default 0 check (amount_paid >= 0),
  due_date date,
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','partial','paid')),
  notes text,
  created_at timestamptz not null default now(),
  check (amount_paid <= amount_due)
);

create table if not exists public.exam_results (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  academic_year text not null,
  exam_name text not null,
  subject text not null,
  max_marks numeric(8,2) not null check (max_marks > 0),
  marks_obtained numeric(8,2) not null check (marks_obtained >= 0 and marks_obtained <= max_marks),
  created_at timestamptz not null default now(),
  unique(student_id, academic_year, exam_name, subject)
);

create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  publish_date date not null default current_date,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

-- Enable row-level security.
alter table public.profiles enable row level security;
alter table public.admission_enquiries enable row level security;
alter table public.students enable row level security;
alter table public.attendance enable row level security;
alter table public.fee_records enable row level security;
alter table public.exam_results enable row level security;
alter table public.notices enable row level security;

-- Profiles: users can see their own profile; admins can see/manage all profiles.
drop policy if exists "profile self or admin read" on public.profiles;
create policy "profile self or admin read" on public.profiles
for select to authenticated
using (user_id = (select auth.uid()) or public.is_school_admin());

drop policy if exists "admin manages profiles" on public.profiles;
create policy "admin manages profiles" on public.profiles
for all to authenticated
using (public.is_school_admin())
with check (public.is_school_admin());

-- Public admission form: insert only. No public select/update/delete.
drop policy if exists "public can submit admission enquiry" on public.admission_enquiries;
create policy "public can submit admission enquiry" on public.admission_enquiries
for insert to anon, authenticated
with check (
  length(trim(student_name)) between 2 and 120
  and length(trim(parent_name)) between 2 and 120
  and mobile ~ '^[0-9]{10}$'
  and length(trim(class_applying)) between 1 and 40
);

drop policy if exists "admins manage admission enquiries" on public.admission_enquiries;
create policy "admins manage admission enquiries" on public.admission_enquiries
for all to authenticated
using (public.is_school_admin())
with check (public.is_school_admin());

-- Operational tables: admins only.
do $$
declare t text;
begin
  foreach t in array array['students','attendance','fee_records','exam_results'] loop
    execute format('drop policy if exists %I on public.%I', 'admin manages '||t, t);
    execute format(
      'create policy %I on public.%I for all to authenticated using (public.is_school_admin()) with check (public.is_school_admin())',
      'admin manages '||t, t
    );
  end loop;
end $$;

-- Notices: anyone can read published notices; admins can manage all notices.
drop policy if exists "public reads published notices" on public.notices;
create policy "public reads published notices" on public.notices
for select to anon, authenticated
using (is_published = true);

drop policy if exists "admins manage notices" on public.notices;
create policy "admins manage notices" on public.notices
for all to authenticated
using (public.is_school_admin())
with check (public.is_school_admin());

-- SQL privileges complement RLS. RLS decides which rows each role may access.
grant usage on schema public to anon, authenticated;
grant insert on public.admission_enquiries to anon, authenticated;
grant select on public.notices to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.admission_enquiries to authenticated;
grant select, insert, update, delete on public.students to authenticated;
grant select, insert, update, delete on public.attendance to authenticated;
grant select, insert, update, delete on public.fee_records to authenticated;
grant select, insert, update, delete on public.exam_results to authenticated;
grant select, insert, update, delete on public.notices to authenticated;
grant usage, select on sequence public.admission_enquiries_id_seq to anon, authenticated;

-- Helpful indexes for common admin queries.
create index if not exists idx_admission_created_at on public.admission_enquiries(created_at desc);
create index if not exists idx_students_class on public.students(class_name);
create index if not exists idx_attendance_date on public.attendance(attendance_date desc);
create index if not exists idx_fees_student on public.fee_records(student_id);
create index if not exists idx_results_student on public.exam_results(student_id);
create index if not exists idx_notices_publish_date on public.notices(publish_date desc);

-- ADMIN BOOTSTRAP:
-- 1) Create the first user in Authentication > Users > Add user.
-- 2) Copy that user's UUID.
-- 3) Run the INSERT below after replacing UUID and name.
-- Do NOT expose admin creation on the public website.
-- insert into public.profiles(user_id, full_name, role)
-- values ('PASTE-AUTH-USER-UUID-HERE', 'School Administrator', 'admin');
