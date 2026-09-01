/**
 * سكربت إنشاء جدول دفاتر التنقيط — يُعرض للأستاذ داخل التطبيق
 * (زر «نسخ») ليشغّله مرة واحدة في Supabase ← SQL Editor.
 * مطابق لـ supabase/migrations/0005_gradebooks.sql
 */
export const GRADEBOOKS_MIGRATION_SQL = `-- نبراس: إنشاء جدول دفتر التنقيط (مرة واحدة)
create table if not exists public.gradebooks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  class_name text not null default '',
  level text not null default '4AM',
  semester int not null default 1 check (semester in (1, 2, 3)),
  content jsonb not null default '{"columns":[],"students":[]}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists gradebooks_user_idx
  on public.gradebooks (user_id, updated_at desc);
alter table public.gradebooks enable row level security;
drop policy if exists "gradebooks_select_own" on public.gradebooks;
create policy "gradebooks_select_own" on public.gradebooks
  for select using (auth.uid() = user_id);
drop policy if exists "gradebooks_insert_own" on public.gradebooks;
create policy "gradebooks_insert_own" on public.gradebooks
  for insert with check (auth.uid() = user_id);
drop policy if exists "gradebooks_update_own" on public.gradebooks;
create policy "gradebooks_update_own" on public.gradebooks
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "gradebooks_delete_own" on public.gradebooks;
create policy "gradebooks_delete_own" on public.gradebooks
  for delete using (auth.uid() = user_id);`;
