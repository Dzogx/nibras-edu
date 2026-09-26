-- ============================================================
-- Nibras Edu — Migration 0009
-- الخريطة المنهجية الكاملة 144 — بالمفتاح الرباعي
-- 36 مقطع × 4 وضعيات = 144 (108 تعليمية + 36 إدماجية)
-- لا includes() — الانتماء بالمفتاح: المستوى|المادة|المقطع|الوضعية
-- ============================================================

-- ---------- جدول المقاطع (الوحدات) ----------
create table if not exists public.curriculum_map_units (
  id uuid primary key default gen_random_uuid(),
  level_key text not null check (level_key in ('1AM','2AM','3AM','4AM')),
  level_name text not null, -- "السنة الأولى متوسط" ...
  subject_key text not null check (subject_key in ('sub-hist','sub-geo','sub-civ')),
  subject_name text not null, -- "التاريخ" ...
  unit_number int not null check (unit_number between 1 and 3),
  unit_title text not null,
  unit_duration text not null default '',
  composite_competency text default '',
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (level_key, subject_key, unit_number)
);
create index if not exists curriculum_map_units_level_idx on public.curriculum_map_units (level_key, subject_key);

-- ---------- جدول الوضعيات ----------
create table if not exists public.curriculum_map_situations (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid references public.curriculum_map_units (id) on delete cascade,
  -- مفتاح رباعي مفكك للاستعلام السريع بدون join
  level_key text not null check (level_key in ('1AM','2AM','3AM','4AM')),
  level_name text not null,
  subject_key text not null check (subject_key in ('sub-hist','sub-geo','sub-civ')),
  subject_name text not null,
  unit_number int not null,
  unit_title text not null,
  situation_number int not null check (situation_number between 1 and 4),
  situation_title text not null,
  is_integration boolean not null default false,
  duration text not null default '',
  competency text not null default '',
  composite_competency text not null default '',
  resources jsonb not null default '[]'::jsonb,
  learning_elements jsonb not null default '[]'::jsonb,
  sources jsonb not null default '[]'::jsonb,
  activity text not null default '',
  relation text not null default '',
  source_ref text not null default '',
  verified_from text not null default '',
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (level_key, subject_key, unit_number, situation_number)
);
create index if not exists curriculum_map_situations_unit_idx on public.curriculum_map_situations (unit_id);
create index if not exists curriculum_map_situations_quad_idx on public.curriculum_map_situations (level_key, subject_key, unit_number, situation_number);
create index if not exists curriculum_map_situations_level_subject_idx on public.curriculum_map_situations (level_key, subject_key);

-- ---------- RLS ----------
alter table public.curriculum_map_units enable row level security;
alter table public.curriculum_map_situations enable row level security;

-- قراءة عامة للجميع (المنهاج مرجع وطني)
drop policy if exists "curriculum_map_units_public_read" on public.curriculum_map_units;
create policy "curriculum_map_units_public_read" on public.curriculum_map_units
  for select to anon, authenticated using (true);

drop policy if exists "curriculum_map_situations_public_read" on public.curriculum_map_situations
  on public.curriculum_map_situations;
create policy "curriculum_map_situations_public_read" on public.curriculum_map_situations
  for select to anon, authenticated using (true);

-- الكتابة عبر service_role فقط (حماية الخريطة من التعديل العشوائي)
-- لا ننشئ insert/update/delete لغير service_role — يبقى محجوبًا افتراضيًا

-- ---------- تعليقات توثيقية ----------
comment on table public.curriculum_map_units is 'المقاطع الـ 36 — 3 لكل مسار × 12 مسارًا — من curriculum-map.json 144';
comment on table public.curriculum_map_situations is 'الوضعيات الـ 144 — كل وضعية بمفتاح رباعي level_key|subject_key|unit_number|situation_number — لا includes()';
comment on column public.curriculum_map_situations.learning_elements is ' عناصر التعلم المفصلة — من الخريطة 144 — متوسط 4.73/وضعية';
comment on column public.curriculum_map_situations.source_ref is ' مصدر المعلومة: مذكرة الأستاذ النموذجية + الصفحة';
