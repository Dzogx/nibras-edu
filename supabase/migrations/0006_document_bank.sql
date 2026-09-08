-- ============================================================
-- Nibras Edu — Migration 0006
-- بنك نصوص السندات: نصوص مرجعية يلصقها الأستاذ مرة
-- وتُحقن تلقائيًا في التوليدات المتوافقة (مستوى + مادة).
-- ============================================================

create table if not exists public.document_bank (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  level text not null default '',
  subject text not null default '',
  text text not null,
  source text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists document_bank_user_idx
  on public.document_bank (user_id, updated_at desc);

alter table public.document_bank enable row level security;

drop policy if exists "document_bank_select_own" on public.document_bank;
create policy "document_bank_select_own" on public.document_bank
  for select using (auth.uid() = user_id);

drop policy if exists "document_bank_insert_own" on public.document_bank;
create policy "document_bank_insert_own" on public.document_bank
  for insert with check (auth.uid() = user_id);

drop policy if exists "document_bank_update_own" on public.document_bank;
create policy "document_bank_update_own" on public.document_bank
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "document_bank_delete_own" on public.document_bank;
create policy "document_bank_delete_own" on public.document_bank
  for delete using (auth.uid() = user_id);
