/**
 * PR-lazy-generation — التوليد الكسول للحزمة التعليمية.
 *
 * ════════════════════════════════════════════════════════════════════════
 * المشكلة المُقاسة (docs/evidence/pr-ai-concurrency-limit-measurement.md):
 *   الحزمة تُطلق ~7 استدعاءات ذكاء اصطناعي في ثانية واحدة، فتتجاوز حصة
 *   المفتاح المجاني (TPM/RPM) وتهبط مهام إلى محرك القوالب:
 *     groq=4/demo=3  →  وبأقصى صبر groq=6/demo=1 بثمن 3د27ث.
 *   أي أن سقف التزامن والصبر يعالجان العَرَض، والجذر هو **الحمل اللحظي**.
 *
 * الحل: توزيع الحمل على الزمن.
 *   فورًا      : الأهداف + المذكرة (dailyMemo) — وهي ما ينتظره الأستاذ فعلًا،
 *                والمذكرة حتمية (local_grounded) فلا تستهلك ذكاءً اصطناعيًا
 *   عند الطلب : البطاقة، الأنشطة، التقويم، الخريطة الذهنية، شبكة التقويم
 *                (الواجهة فيها أصلًا أزرار «إنشاء فورًا» عبر generateNow)
 *
 * النتيجة المتوقعة: استدعاء واحد بدل سبعة في الطلب الأول → داخل الحصة المجانية بلا عناء، وأول نتيجة في ~10 ث بدل 40-200 ث.
 *
 * الوحدة نقية (بلا IO) لتكون قابلة للاختبار بالكامل.
 * ════════════════════════════════════════════════════════════════════════
 */

/** أعلام الموارد كما يرسلها المعالج (lessonPackageInputSchema.resources) */
export interface PackageResourceFlags {
  lessonPlan: boolean;
  activeCard: boolean;
  mindMap: boolean;
  activities: boolean;
  formative: boolean;
  exam: boolean;
  rubric: boolean;
  summaryKeyTerms: boolean;
}

/**
 * المراحل التي تُؤجَّل في الوضع الكسول.
 * ⚠️ المذكرة (plan) ليست هنا — فهي المقصود بـ«فورًا»، وهي حتمية لا تستهلك
 *    حصة الذكاء الاصطناعي في الغالبية الساحقة (local_grounded).
 */
export const DEFERRED_STAGES = [
  "active_card",
  "activities",
  "assessment",
  "mind_map",
  "rubric",
] as const;

export type DeferredStage = (typeof DEFERRED_STAGES)[number];

/**
 * هل تُنفَّذ المرحلة الآن أم تُؤجَّل؟
 * تحترم اختيار الأستاذ: ما لم يطلبه أصلًا لا يُؤجَّل (لا يظهر كمنتظر).
 */
export function stageEnabled(lazy: boolean, requested: boolean): boolean {
  return requested && !lazy;
}

/**
 * قائمة الموارد المنتظرة — ما طُلب ولم يُولَّد بعد.
 * الفرق مهم للواجهة: «لم يُطلب» ≠ «منتظر».
 */
export function computePendingResources(
  flags: PackageResourceFlags,
  lazy: boolean,
): string[] {
  if (!lazy) return [];
  const pending: string[] = [];
  if (flags.activeCard) pending.push("active_card");
  if (flags.activities) pending.push("activities");
  if (flags.formative || flags.exam) pending.push("assessment");
  if (flags.mindMap) pending.push("mind_map");
  if (flags.rubric) pending.push("rubric");
  return pending;
}

/**
 * تفريغ المنتظر بعد توليد مورد.
 * يعيد [] حين تفرغ القائمة (لا null غامض) — والواجهة تعامل الفارغ كـ«لا منتظر».
 */
export function clearPending(
  current: string[] | null | undefined,
  done: string | string[],
): string[] | null {
  const doneSet = new Set(Array.isArray(done) ? done : [done]);
  const rest = (current ?? []).filter((t) => !doneSet.has(t));
  return rest.length > 0 ? rest : [];
}

/** هل النوع قابل للتوليد عند الطلب؟ (حارس للمسار الجديد) */
export const ON_DEMAND_TYPES: readonly string[] = [
  "active_card",
  "activities",
  "assessment",
  "mind_map",
  "rubric",
  "learning_situation",
];

export function isOnDemandType(type: string): boolean {
  return ON_DEMAND_TYPES.includes(type);
}
