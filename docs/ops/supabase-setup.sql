-- ============================================================
-- Nibras Edu — إعداد Supabase الكامل بملف واحد
-- الصق هذا الملف كاملاً في SQL Editor ثم Run (مرة واحدة)
-- يغطي: الجداول + الحماية RLS + الوثائق + بيانات البذرة
-- ============================================================

-- ============================================================
-- supabase/migrations/0001_init.sql
-- ============================================================

-- ============================================================
-- Nibras Edu — التهيئة الكاملة لقاعدة البيانات (Supabase / PostgreSQL)
-- Migration 0001: الجداول + الفهارس + RLS + Policies + Trigger
-- ============================================================

create extension if not exists "pgcrypto";

-- ---------- الملفات الشخصية ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  avatar_url text,
  country text not null default 'الجزائر',
  language text not null default 'ar' check (language in ('ar', 'fr', 'en')),
  created_at timestamptz not null default now()
);

-- إنشاء الملف الشخصي تلقائيًا عند التسجيل
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, country, language)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'country', 'الجزائر'),
    coalesce(new.raw_user_meta_data ->> 'language', 'ar')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- المناهج (عامة للقراءة) ----------
create table public.educational_systems (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  country text not null,
  description text default '',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.education_levels (
  id uuid primary key default gen_random_uuid(),
  system_id uuid not null references public.educational_systems (id) on delete cascade,
  cycle text not null,
  name text not null,
  order_index int not null default 0
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  system_id uuid not null references public.educational_systems (id) on delete cascade,
  cycle text not null,
  name text not null,
  code text
);

create table public.curriculum_units (
  id uuid primary key default gen_random_uuid(),
  system_id uuid references public.educational_systems (id) on delete cascade,
  level_id uuid references public.education_levels (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete cascade,
  title text not null,
  description text default '',
  is_demo boolean not null default false,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------- الدروس ----------
create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  meta jsonb not null default '{}'::jsonb,
  objectives jsonb,
  strategy text,
  status text not null default 'draft' check (status in ('draft', 'generating', 'complete')),
  is_favorite boolean not null default false,
  tags text[] default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lessons_user_idx on public.lessons (user_id, updated_at desc);

-- ---------- المذكرات ----------
create table public.lesson_plans (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid references public.lessons (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default '',
  objectives jsonb,
  competencies jsonb,
  methodology jsonb,
  phases jsonb,
  assessment jsonb,
  metadata jsonb default '{}'::jsonb,
  content jsonb,
  is_favorite boolean not null default false,
  tags text[] default '{}',
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lesson_plans_user_idx on public.lesson_plans (user_id, updated_at desc);

-- ---------- بطاقات التعلم النشط ----------
create table public.active_learning_cards (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid references public.lessons (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default '',
  strategy text,
  objective text,
  duration int,
  instructions jsonb,
  activities jsonb,
  assessment jsonb,
  metadata jsonb default '{}'::jsonb,
  content jsonb,
  is_favorite boolean not null default false,
  tags text[] default '{}',
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index active_cards_user_idx on public.active_learning_cards (user_id, updated_at desc);

-- ---------- الخرائط الذهنية ----------
create table public.mind_maps (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid references public.lessons (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default '',
  nodes jsonb,
  edges jsonb,
  metadata jsonb default '{}'::jsonb,
  content jsonb,
  is_favorite boolean not null default false,
  tags text[] default '{}',
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index mind_maps_user_idx on public.mind_maps (user_id, updated_at desc);

-- ---------- الأنشطة ----------
-- ملاحظة تطبيع: مورد «الأنشطة» يُخزَّن صفًّا واحدًا يحمل المجموعة داخل content،
-- وتُملأ type/difficulty من النشاط الأول لأغراض الاستعلام. عمود group_id مجهز
-- للتحويل لاحقًا إلى صف لكل نشاط دون تغيير واجهة المستودع.
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  group_id uuid,
  lesson_id uuid references public.lessons (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default '',
  type text,
  difficulty text,
  content jsonb,
  answer_key jsonb,
  is_favorite boolean not null default false,
  tags text[] default '{}',
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index activities_user_idx on public.activities (user_id, updated_at desc);

-- ---------- التقويمات والاختبارات ----------
create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid references public.lessons (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default '',
  kind text check (kind in ('formative', 'exam')),
  questions jsonb,
  total_points numeric,
  duration int,
  content jsonb,
  is_favorite boolean not null default false,
  tags text[] default '{}',
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index assessments_user_idx on public.assessments (user_id, updated_at desc);

-- ---------- شبكات التقييم ----------
create table public.rubrics (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid references public.lessons (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default '',
  criteria jsonb,
  levels jsonb,
  content jsonb,
  is_favorite boolean not null default false,
  tags text[] default '{}',
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index rubrics_user_idx on public.rubrics (user_id, updated_at desc);

-- ---------- تاريخ النسخ ----------
create table public.resource_versions (
  id uuid primary key default gen_random_uuid(),
  resource_type text not null check (resource_type in
    ('lesson_plan', 'active_card', 'mind_map', 'activities', 'assessment', 'rubric')),
  resource_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  version int not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);
create index resource_versions_idx on public.resource_versions (user_id, resource_id, version desc);

-- ---------- سجل عمليات الذكاء الاصطناعي ----------
create table public.ai_generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task text not null,
  provider text not null,
  model text not null,
  prompt_version text,
  input_tokens int default 0,
  output_tokens int default 0,
  duration_ms int default 0,
  status text not null check (status in ('success', 'error')),
  error_code text,
  error_message text,
  created_at timestamptz not null default now()
);
create index ai_generations_user_idx on public.ai_generations (user_id, created_at desc);

-- ============================================================
-- Row Level Security — كل معلم يرى موارده فقط
-- ============================================================

alter table public.profiles enable row level security;
alter table public.educational_systems enable row level security;
alter table public.education_levels enable row level security;
alter table public.subjects enable row level security;
alter table public.curriculum_units enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_plans enable row level security;
alter table public.active_learning_cards enable row level security;
alter table public.mind_maps enable row level security;
alter table public.activities enable row level security;
alter table public.assessments enable row level security;
alter table public.rubrics enable row level security;
alter table public.resource_versions enable row level security;
alter table public.ai_generations enable row level security;

-- ---------- profiles: صف المستخدم نفسه فقط ----------
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);
create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = id);

-- ---------- المناهج: قراءة عامة، كتابة عبر service_role فقط ----------
create policy "curriculum_public_read_systems" on public.educational_systems
  for select to anon, authenticated using (true);
create policy "curriculum_public_read_levels" on public.education_levels
  for select to anon, authenticated using (true);
create policy "curriculum_public_read_subjects" on public.subjects
  for select to anon, authenticated using (true);
create policy "curriculum_public_read_units" on public.curriculum_units
  for select to anon, authenticated using (true);
create policy "curriculum_units_insert_authenticated" on public.curriculum_units
  for insert to authenticated with check (auth.uid() is not null);

-- ---------- جداول الموارد: سياسة موحدة «مالكي فقط» ----------
do $$
declare
  t text;
begin
  foreach t in array array[
    'lessons',
    'lesson_plans',
    'active_learning_cards',
    'mind_maps',
    'activities',
    'assessments',
    'rubrics',
    'resource_versions',
    'ai_generations'
  ]
  loop
    execute format('create policy "%s_select_own" on public.%I for select using (auth.uid() = user_id);', t, t);
    execute format('create policy "%s_insert_own" on public.%I for insert with check (auth.uid() = user_id);', t, t);
    execute format('create policy "%s_update_own" on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id);', t, t);
    execute format('create policy "%s_delete_own" on public.%I for delete using (auth.uid() = user_id);', t, t);
  end loop;
end;
$$;

-- ============================================================
-- فحوصات RLS — تنفَّذ في SQL Editor للتحقق اليدوي
-- (انظر README § الأمان)
-- ============================================================


-- ============================================================
-- supabase/migrations/0002_curriculum_import.sql
-- ============================================================

-- ============================================================
-- Nibras Edu — Migration 0002
-- صلاحيات إدخال المناهج للمستخدمين الموثقين (استيراد من واجهة /curriculum)
-- القراءة تبقى عامة، والحذف/التعديل عبر service_role فقط (سلامة المناهج)
-- ============================================================

create policy "curriculum_systems_insert_authenticated"
  on public.educational_systems
  for insert to authenticated
  with check (auth.uid() is not null);

create policy "curriculum_levels_insert_authenticated"
  on public.education_levels
  for insert to authenticated
  with check (auth.uid() is not null);

create policy "curriculum_subjects_insert_authenticated"
  on public.subjects
  for insert to authenticated
  with check (auth.uid() is not null);

-- منع تكرار الاستيراد: قيود فريدة على المستويات والمواد والوحدات
create unique index if not exists education_levels_unique
  on public.education_levels (system_id, cycle, name);

create unique index if not exists subjects_unique
  on public.subjects (system_id, cycle, name);

create unique index if not exists curriculum_units_unique
  on public.curriculum_units (level_id, subject_id, title);


-- ============================================================
-- supabase/migrations/0003_lesson_documents.sql
-- ============================================================

-- ============================================================
-- Nibras Edu — Migration 0003
-- وثائق الدروس المرجعية (أساس مسار RAG):
-- رفع الكتاب المدرسي/الوثيقة الرسمية ليُبنى عليه التوليد
-- ============================================================

create table public.lesson_documents (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  file_name text not null,
  text text not null,
  pages int,
  created_at timestamptz not null default now()
);

create index lesson_documents_idx on public.lesson_documents (user_id, lesson_id, created_at desc);

alter table public.lesson_documents enable row level security;

create policy "lesson_documents_select_own" on public.lesson_documents
  for select using (auth.uid() = user_id);
create policy "lesson_documents_insert_own" on public.lesson_documents
  for insert with check (auth.uid() = user_id);
create policy "lesson_documents_delete_own" on public.lesson_documents
  for delete using (auth.uid() = user_id);

-- لاحقًا (RAG): أعمدة التقطيع والتضمين
-- alter table public.lesson_documents
--   add column if not exists chunking_done boolean default false;
-- create table public.document_chunks (
--   id uuid primary key default gen_random_uuid(),
--   document_id uuid references public.lesson_documents (id) on delete cascade,
--   user_id uuid not null references auth.users (id) on delete cascade,
--   chunk_index int not null,
--   content text not null,
--   embedding vector(1536)  -- يتطلب امتداد pgvector
-- );


-- ============================================================
-- supabase/seed.sql
-- ============================================================

-- ============================================================
-- Nibras Edu — بيانات البذر: هيكل النظام الجزائري (بيانات تجريبية موسومة)
-- ينفَّذ بعد 0001_init.sql في SQL Editor أو عبر supabase db seed
-- ============================================================

-- النظام الجزائري (بنية تجريبية — لا محتوى رسمي)
insert into public.educational_systems (id, name, country, description, is_demo)
values ('00000000-0000-0000-0000-0000000000d1', 'النظام التعليمي الجزائري', 'الجزائر',
        'بيانات تجريبية للبنية فقط — المناهج الرسمية تُستورد لاحقًا', true)
on conflict do nothing;

-- الطور الابتدائي
insert into public.education_levels (id, system_id, cycle, name, order_index) values
  ('00000000-0000-0000-0001-000000000001', '00000000-0000-0000-0000-0000000000d1', 'التعليم الابتدائي', 'السنة الأولى ابتدائي', 1),
  ('00000000-0000-0000-0001-000000000002', '00000000-0000-0000-0000-0000000000d1', 'التعليم الابتدائي', 'السنة الثانية ابتدائي', 2),
  ('00000000-0000-0000-0001-000000000003', '00000000-0000-0000-0000-0000000000d1', 'التعليم الابتدائي', 'السنة الثالثة ابتدائي', 3),
  ('00000000-0000-0000-0001-000000000004', '00000000-0000-0000-0000-0000000000d1', 'التعليم الابتدائي', 'السنة الرابعة ابتدائي', 4),
  ('00000000-0000-0000-0001-000000000005', '00000000-0000-0000-0000-0000000000d1', 'التعليم الابتدائي', 'السنة الخامسة ابتدائي', 5);

-- الطور المتوسط
insert into public.education_levels (id, system_id, cycle, name, order_index) values
  ('00000000-0000-0000-0002-000000000001', '00000000-0000-0000-0000-0000000000d1', 'التعليم المتوسط', 'السنة الأولى متوسط', 6),
  ('00000000-0000-0000-0002-000000000002', '00000000-0000-0000-0000-0000000000d1', 'التعليم المتوسط', 'السنة الثانية متوسط', 7),
  ('00000000-0000-0000-0002-000000000003', '00000000-0000-0000-0000-0000000000d1', 'التعليم المتوسط', 'السنة الثالثة متوسط', 8),
  ('00000000-0000-0000-0002-000000000004', '00000000-0000-0000-0000-0000000000d1', 'التعليم المتوسط', 'السنة الرابعة متوسط', 9);

-- الطور الثانوي
insert into public.education_levels (id, system_id, cycle, name, order_index) values
  ('00000000-0000-0000-0003-000000000001', '00000000-0000-0000-0000-0000000000d1', 'التعليم الثانوي', 'السنة الأولى ثانوي', 10),
  ('00000000-0000-0000-0003-000000000002', '00000000-0000-0000-0000-0000000000d1', 'التعليم الثانوي', 'السنة الثانية ثانوي', 11),
  ('00000000-0000-0000-0003-000000000003', '00000000-0000-0000-0000-0000000000d1', 'التعليم الثانوي', 'السنة الثالثة ثانوي', 12);

-- المواد (تجريبية)
insert into public.subjects (id, system_id, cycle, name, code) values
  ('00000000-0000-0000-000a-000000000001', '00000000-0000-0000-0000-0000000000d1', 'التعليم الابتدائي', 'اللغة العربية', 'P1'),
  ('00000000-0000-0000-000a-000000000002', '00000000-0000-0000-0000-0000000000d1', 'التعليم الابتدائي', 'الرياضيات', 'P2'),
  ('00000000-0000-0000-000a-000000000003', '00000000-0000-0000-0000-0000000000d1', 'التعليم الابتدائي', 'التربية الإسلامية', 'P3'),
  ('00000000-0000-0000-000a-000000000004', '00000000-0000-0000-0000-0000000000d1', 'التعليم الابتدائي', 'التربية العلمية والتكنولوجية', 'P4'),
  ('00000000-0000-0000-000b-000000000001', '00000000-0000-0000-0000-0000000000d1', 'التعليم المتوسط', 'اللغة العربية', 'M1'),
  ('00000000-0000-0000-000b-000000000002', '00000000-0000-0000-0000-0000000000d1', 'التعليم المتوسط', 'الرياضيات', 'M2'),
  ('00000000-0000-0000-000b-000000000003', '00000000-0000-0000-0000-0000000000d1', 'التعليم المتوسط', 'علوم الطبيعة والحياة', 'M3'),
  ('00000000-0000-0000-000b-000000000004', '00000000-0000-0000-0000-0000000000d1', 'التعليم المتوسط', 'العلوم الفيزيائية', 'M4'),
  ('00000000-0000-0000-000b-000000000005', '00000000-0000-0000-0000-0000000000d1', 'التعليم المتوسط', 'اللغة الفرنسية', 'M5'),
  ('00000000-0000-0000-000b-000000000006', '00000000-0000-0000-0000-0000000000d1', 'التعليم المتوسط', 'اللغة الإنجليزية', 'M6'),
  ('00000000-0000-0000-000b-000000000007', '00000000-0000-0000-0000-0000000000d1', 'التعليم المتوسط', 'التاريخ والجغرافيا', 'M7'),
  ('00000000-0000-0000-000c-000000000001', '00000000-0000-0000-0000-0000000000d1', 'التعليم الثانوي', 'اللغة العربية وآدابها', 'S1'),
  ('00000000-0000-0000-000c-000000000002', '00000000-0000-0000-0000-0000000000d1', 'التعليم الثانوي', 'الرياضيات', 'S2'),
  ('00000000-0000-0000-000c-000000000003', '00000000-0000-0000-0000-0000000000d1', 'التعليم الثانوي', 'علوم الطبيعة والحياة', 'S3'),
  ('00000000-0000-0000-000c-000000000004', '00000000-0000-0000-0000-0000000000d1', 'التعليم الثانوي', 'العلوم الفيزيائية', 'S4'),
  ('00000000-0000-0000-000c-000000000005', '00000000-0000-0000-0000-0000000000d1', 'التعليم الثانوي', 'الفلسفة', 'S5');

-- وحدات تجريبية عامة (موسومة is_demo)
insert into public.curriculum_units (system_id, level_id, subject_id, title, description, is_demo)
select l.system_id, l.id, s.id, 'الوحدة الأولى (مثال تجريبي)', 'وحدة تجريبية — تُستبدل بالمنهج الرسمي عند الاستيراد', true
from public.education_levels l
join public.subjects s on s.system_id = l.system_id and s.cycle = l.cycle
where l.system_id = '00000000-0000-0000-0000-0000000000d1';

-- ============================================================
-- فحص RLS: انسخ هذا في SQL Editor للتحقق اليدوي
-- (استبدل <user_id> بمعرف مستخدم حقيقي)
-- ============================================================
-- set local role authenticated;
-- set local request.jwt.claims = '{"sub":"<user_id>","role":"authenticated"}';
-- select count(*) from lessons;              -- يجب أن يعيد 0 أو موارد المستخدم فقط
-- insert into lessons (user_id, title) values (gen_random_uuid(), 'x');  -- يجب أن يفشل
-- select count(*) from educational_systems;  -- يعمل (قراءة عامة)
