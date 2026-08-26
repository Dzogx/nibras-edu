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
