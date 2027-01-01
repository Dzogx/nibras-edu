-- 0011: التوليد الكسول — موارد مطلوبة لم تُولَّد بعد
-- ---------------------------------------------------------------------------
-- PR-lazy-generation: الحزمة تولّد المذكرة + الأهداف فورًا (وهي ما ينتظره
-- الأستاذ)، وباقي الموارد عند الطلب. يلزم مكان يُسجَّل فيه «ما طُلب ولم
-- يُولَّد بعد» ليميّز الواجهة بين «لم يُطلب» و«منتظر».
--
-- لماذا عمود جديد لا قيمة status جديدة؟
--   lessons.status مقيّد بـ CHECK ('draft','generating','complete') وتغييره
--   يمسّ كل استعلام يعتمد عليه. عمود jsonb إضافي nullable أأمن وأبسط،
--   ولا يكسر أي صف قائم (توافق رجعي كامل، بلا DROP).
-- ---------------------------------------------------------------------------

ALTER TABLE public.lessons
  ADD COLUMN IF NOT EXISTS pending_resources jsonb;

COMMENT ON COLUMN public.lessons.pending_resources IS
  'أنواع موارد طُلبت في الحزمة ولم تُولَّد بعد (توليد كسول): ["active_card","mind_map",…] — يُفرَّغ تدريجيًا مع كل توليد عند الطلب';

-- فهرس خفيف: تستعلم الواجهة عن الدروس ذات الموارد المنتظرة
CREATE INDEX IF NOT EXISTS lessons_pending_resources_idx
  ON public.lessons USING gin (pending_resources jsonb_path_ops);
