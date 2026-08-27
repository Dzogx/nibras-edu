-- ============================================================
-- Nibras Edu — إصلاح فوري (Migration 0004)
-- يضيف أعمدة ناقصة تسبب خطأ "Could not find the 'kind' column"
-- عند حفظ الموارد. الصق هذا الملف في SQL Editor ثم Run.
-- يسري فورًا — بلا إعادة نشر.
-- ============================================================

alter table public.lesson_plans          add column if not exists kind text;
alter table public.active_learning_cards add column if not exists kind text;
alter table public.mind_maps             add column if not exists kind text;
alter table public.activities            add column if not exists kind text;
alter table public.rubrics               add column if not exists kind text;
alter table public.assessments           add column if not exists type text;

-- تحديث ذاكرة مخطط واجهة قاعدة البيانات فورًا
notify pgrst, 'reload schema';
