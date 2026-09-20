-- ============================================================
-- Nibras Edu — Migration 0008 (P4.5)
-- جدول تصحيحات مستقل (مرآة استعلامية):
-- مصدر الحقيقة يبقى lesson.meta.corrections (كما هو) — هذا الجدول
-- نسخة إضافية للبحث والإحصاء عبر الدروس (اتجاهات القسم عبر الزمن).
-- الكتابة مزدوجة (best-effort) من مسار التصحيح، والقراءة تسقط
-- بأمان إلى تجميع meta عند غياب الجدول.
-- ============================================================

create table if not exists public.corrections (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  assessment_id text not null default '',
  assessment_title text not null default '',
  student_name text not null,
  max_points numeric not null default 20,
  result jsonb not null default '{}'::jsonb,
  variant text,
  created_at timestamptz not null default now()
);

create index if not exists corrections_user_lesson_idx
  on public.corrections (user_id, lesson_id);

create index if not exists corrections_user_created_idx
  on public.corrections (user_id, created_at desc);

alter table public.corrections enable row level security;

drop policy if exists "corrections_select_own" on public.corrections;
create policy "corrections_select_own" on public.corrections
  for select using (auth.uid() = user_id);

drop policy if exists "corrections_insert_own" on public.corrections;
create policy "corrections_insert_own" on public.corrections
  for insert with check (auth.uid() = user_id);
