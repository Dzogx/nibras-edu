-- ============================================================
-- Nibras Edu — Migration 0009 — الخريطة المنهجية المهيكلة 144
-- Structured Curriculum Map — المفتاح الرباعي
-- Curriculum → المستوى → المادة → المقطع → الوضعية
-- 4 مستويات × 3 مواد = 12 مسارًا — 36 مقطع × 4 وضعيات = 144 وضعية
-- المصدر: curriculum-map/curriculum-map.json — 2026-09-25
-- المنهجية: لا includes() — المفتاح الرباعي هو المحدد الوحيد
create extension if not exists "pg_trgm";
create extension if not exists "pgcrypto";

-- توسعة curriculum_units لاستيعاب الخريطة المهيكلة (مع الحفاظ على القديم)
alter table public.curriculum_units
  add column if not exists level_code text,
  add column if not exists level_name_ar text,
  add column if not exists subject_code text,
  add column if not exists subject_name_ar text,
  add column if not exists unit_number int,
  add column if not exists unit_duration text,
  add column if not exists composite_competency text,
  add column if not exists is_structured boolean not null default false;

-- فهرس للمفتاح الرباعي على مستوى المقطع
create unique index if not exists curriculum_units_structured_unique
  on public.curriculum_units (level_code, subject_code, unit_number)
  where is_structured = true;

create index if not exists curriculum_units_level_subject_idx
  on public.curriculum_units (level_code, subject_code);

-- جدول الوضعيات — المفتاح الرباعي الحقيقي
create table if not exists public.curriculum_situations (
  id uuid primary key default gen_random_uuid(),
  -- المفتاح الرباعي
  level_code text not null,           -- 1AM | 2AM | 3AM | 4AM
  level_name_ar text not null,        -- السنة الأولى متوسط ...
  subject_code text not null,         -- sub-hist | sub-geo | sub-civ
  subject_name_ar text not null,      -- التاريخ | الجغرافيا | التربية المدنية
  unit_number int not null,            -- 1..3
  unit_title text not null,            -- الوثائق التاريخية ...
  situation_number int not null,       -- 1..4
  situation_title text not null,       -- المجال الجغرافي للممالك الأمازيغية
  is_integration boolean not null default false,
  duration text not null default '',   -- 04 سا / 5 سا و30 د
  -- الجانب البيداغوجي
  competency text not null default '',
  composite_competency text not null default '',
  resources jsonb not null default '[]'::jsonb,
  learning_elements jsonb not null default '[]'::jsonb,
  sources jsonb not null default '[]'::jsonb,
  activity text not null default '',
  relation text not null default '',
  source_ref text not null default '',
  verified_from text not null default '',
  unit_duration text not null default '',
  created_at timestamptz not null default now()
);

-- المفتاح الرباعي فريد — لا تكرار ولا خلط
create unique index if not exists curriculum_situations_quadruple_unique
  on public.curriculum_situations (level_code, subject_code, unit_number, situation_number);

-- فهارس للاستعلام السريع
create index if not exists curriculum_situations_level_subject_idx
  on public.curriculum_situations (level_code, subject_code);

create index if not exists curriculum_situations_unit_idx
  on public.curriculum_situations (level_code, subject_code, unit_number);

create index if not exists curriculum_situations_title_trgm_idx
  on public.curriculum_situations using gin (situation_title gin_trgm_ops);

-- RLS — قراءة عامة (المنهاج مرجع وطني)
alter table public.curriculum_situations enable row level security;

drop policy if exists "curriculum_situations_public_read" on public.curriculum_situations;
create policy "curriculum_situations_public_read"
  on public.curriculum_situations for select to anon, authenticated using (true);

drop policy if exists "curriculum_situations_insert_authenticated" on public.curriculum_situations;
create policy "curriculum_situations_insert_authenticated"
  on public.curriculum_situations for insert to authenticated with check (auth.uid() is not null);

drop policy if exists "curriculum_situations_update_service" on public.curriculum_situations;
create policy "curriculum_situations_update_service"
  on public.curriculum_situations for update to authenticated using (auth.uid() is not null);

-- جداول الخريطة المهيكلة المباشرة (مرآة JSON — للاستعلام بدون JOIN)
-- هذه الجداول اختيارية لكنها تسهل الاستيراد المباشر من JSON
create table if not exists public.curriculum_map_units (
  id uuid primary key default gen_random_uuid(),
  level_code text not null,
  level_name_ar text not null,
  subject_code text not null,
  subject_name_ar text not null,
  unit_number int not null,
  unit_title text not null,
  unit_duration text not null default '',
  created_at timestamptz not null default now(),
  unique (level_code, subject_code, unit_number)
);

create table if not exists public.curriculum_map_situations (
  id uuid primary key default gen_random_uuid(),
  level_code text not null,
  level_name_ar text not null,
  subject_code text not null,
  subject_name_ar text not null,
  unit_number int not null,
  unit_title text not null,
  situation_number int not null,
  situation_title text not null,
  is_integration boolean not null default false,
  duration text not null default '',
  competency text not null default '',
  composite_competency text not null default '',
  resources jsonb not null default '[]',
  learning_elements jsonb not null default '[]',
  sources jsonb not null default '[]',
  activity text not null default '',
  relation text not null default '',
  source_ref text not null default '',
  verified_from text not null default '',
  unit_duration text not null default '',
  created_at timestamptz not null default now(),
  unique (level_code, subject_code, unit_number, situation_number)
);

alter table public.curriculum_map_units enable row level security;
alter table public.curriculum_map_situations enable row level security;

drop policy if exists "curriculum_map_units_public_read" on public.curriculum_map_units;
create policy "curriculum_map_units_public_read"
  on public.curriculum_map_units for select to anon, authenticated using (true);

drop policy if exists "curriculum_map_situations_public_read" on public.curriculum_map_situations;
create policy "curriculum_map_situations_public_read"
  on public.curriculum_map_situations for select to anon, authenticated using (true);

drop policy if exists "curriculum_map_insert_authenticated" on public.curriculum_map_units;
create policy "curriculum_map_insert_authenticated"
  on public.curriculum_map_units for insert to authenticated with check (auth.uid() is not null);

drop policy if exists "curriculum_map_situations_insert_authenticated" on public.curriculum_map_situations;
create policy "curriculum_map_situations_insert_authenticated"
  on public.curriculum_map_situations for insert to authenticated with check (auth.uid() is not null);

-- دالة مساعدة: جلب وضعية بالمفتاح الرباعي (لا includes)
create or replace function public.get_curriculum_situation(
  p_level_code text,
  p_subject_code text,
  p_unit_number int,
  p_situation_number int
) returns setof public.curriculum_situations
language sql stable
as $$
  select * from public.curriculum_situations
  where level_code = p_level_code
    and subject_code = p_subject_code
    and unit_number = p_unit_number
    and situation_number = p_situation_number;
$$;

comment on table public.curriculum_situations is 'الخريطة المنهجية 144 — كل صف وحدة تعليمية مستقلة بالمفتاح الرباعي المستوى+المادة+المقطع+الوضعية — المصدر curriculum-map.json';
comment on table public.curriculum_map_situations is 'مرآة مباشرة لـ curriculum-map.json — 36 مقطع ×4 — للاستعلام السريع بدون تحويل';
