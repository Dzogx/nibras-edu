-- ============================================================
-- 0012 — R4 طور 2: مسودة جدول المؤسسة عند المنسّق + الربط التلقائي
-- القرار: جدولان فقط، RLS صارمة (المسودة لصاحبها، المنشور يُقرأ داخل
-- المؤسسة نفسها)، الربط يُحسب في التطبيق حتميًا لا في قاعدة البيانات.
-- التطبيق: لصق هذا الملف كما هو في SQL Editor بلوحة Supabase (لا نملك
-- مفاتيح إدارة من المنصة) — خطوات التحقق والتراجع في
-- docs/roadmap/R4-PHASE2-RUNBOOK.md
-- ============================================================

create table if not exists public.institution_timetables (
  id           uuid primary key default gen_random_uuid(),
  school       text not null,
  owner_id     uuid not null references auth.users (id) on delete cascade,
  status       text not null default 'draft' check (status in ('draft', 'published')),
  raw_text     text not null default '',
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.institution_slots (
  id             uuid primary key default gen_random_uuid(),
  timetable_id   uuid not null references public.institution_timetables (id) on delete cascade,
  teacher_name   text not null,
  day            int  not null check (day between 0 and 4),
  start_time     text not null check (start_time ~ '^\d{2}:\d{2}$'),
  end_time       text not null check (end_time ~ '^\d{2}:\d{2}$'),
  section        text not null,
  subject        text not null,
  room           text,
  linked_user_id uuid references auth.users (id) on delete set null,
  linked_slot_id text,  -- معرف خانة داخل JSON جدول الأستاذ (ليس uuid قاعدة)
  constraint institution_slots_one_per_cell
    unique (timetable_id, teacher_name, day, start_time, section)
);

create index if not exists institution_slots_timetable_idx on public.institution_slots (timetable_id);
create index if not exists institution_timetables_school_idx on public.institution_timetables (school, status);

alter table public.institution_timetables enable row level security;
alter table public.institution_slots enable row level security;

-- مسودتي لي وحدي؛ والمنشور يقرأه كل حساب مؤسسته نفس الاسم (عرض رسمي لا تعديل)
create policy institution_timetables_owner_all
  on public.institution_timetables for all
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy institution_timetables_published_school_read
  on public.institution_timetables for select
  to authenticated
  using (
    status = 'published'
    and school = coalesce(
      (select (settings -> 'timetable' ->> 'schoolName') from public.profiles where id = auth.uid()),
      ''
    )
  );

create policy institution_slots_via_timetable
  on public.institution_slots for all
  to authenticated
  using (exists (
    select 1 from public.institution_timetables t
    where t.id = timetable_id
      and (
        t.owner_id = auth.uid()
        or (
          t.status = 'published'
          and t.school = coalesce(
            (select (settings -> 'timetable' ->> 'schoolName') from public.profiles where id = auth.uid()),
            ''
          )
        )
      )
  ))
  with check (exists (
    select 1 from public.institution_timetables t
    where t.id = timetable_id and t.owner_id = auth.uid()
  ));
