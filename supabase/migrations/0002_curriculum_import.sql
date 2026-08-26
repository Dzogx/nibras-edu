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
