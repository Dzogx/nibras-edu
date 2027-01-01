-- ============================================================
-- Nibras Edu — Backfill 0008-bis (اختياري، بعد تنفيذ 0008)
-- تعبئة جدول corrections من المصدر الأصلي lesson.meta.corrections
-- الحتمية: idempotent — إعادة التشغيل آمنة (on conflict do nothing)
-- الترشيح: السجلات ذات معرف UUID صالح فقط (سجلات الاختبار المزروعة
-- يدويًا بمعرفات نصية تُترك في المصدر وحده)
-- ============================================================

insert into public.corrections
  (id, user_id, lesson_id, assessment_id, assessment_title,
   student_name, max_points, result, variant, created_at)
select
  (c->>'id')::uuid,
  l.user_id,
  l.id,
  coalesce(c->>'assessmentId', ''),
  coalesce(c->>'assessmentTitle', ''),
  coalesce(c->>'studentName', ''),
  coalesce((c->>'maxPoints')::numeric, 20),
  coalesce(c->'result', '{}'::jsonb),
  nullif(c->>'variant', ''),
  coalesce((c->>'createdAt')::timestamptz, now())
from public.lessons l
cross join lateral jsonb_array_elements(
  coalesce(l.meta->'corrections', '[]'::jsonb)
) as c
where c->>'id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
on conflict (id) do nothing;

-- تحقق سريع بعد التنفيذ: عدد الصفوف المنقولة
-- select count(*) from public.corrections;
