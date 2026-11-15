import { z } from "zod";

/** معرّفات الموارد */
export const idSchema = z.string().min(1);

/** مستويات بلوم — تُخزَّن بمفاتيح إنجليزية وتُعرض بالعربية */
export const bloomLevels = [
  "remember",
  "understand",
  "apply",
  "analyze",
  "synthesize",
  "evaluate",
] as const;
/** مخطط بلوم مع تطبيع الوسوم العربية/المرادفة قبل التحقق */
export const bloomLevelSchema = z.preprocess(
  (v) => (typeof v === "string" ? normalizeBloomLabel(v) : v),
  z.enum(bloomLevels),
);
export type BloomLevel = z.infer<typeof bloomLevelSchema>;

/** F7 (P3.1): تطبيع وسوم بلوم العربية إلى مفاتيح المخطط —
 *  النماذج العربية قد تعيد «تذكر/فهم/تطبيق/تحليل/تركيب/تقويم»
 *  أو مفاتيح إنجليزية بصيغ مرادفة — التطبيع حتمي، وما لم يُعرف
 *  يُرفض (لا يُضعف الـenum). */
const BLOOM_ALIASES: Record<string, BloomLevel> = {
  "تذكر": "remember", "تذكّر": "remember", "معرفة": "remember", "استرجاع": "remember",
  "فهم": "understand", "استيعاب": "understand",
  "تطبيق": "apply", "استعمال": "apply", "توظيف": "apply",
  "تحليل": "analyze", "حلل": "analyze",
  "تركيب": "synthesize", "إبداع": "synthesize", "ابداع": "synthesize", "إنشاء": "synthesize", "انشاء": "synthesize", "انتاج": "synthesize", "إنتاج": "synthesize",
  "تقويم": "evaluate", "تقييم": "evaluate", "حكم": "evaluate",
  "knowledge": "remember", "comprehension": "understand", "application": "apply",
  "analysis": "analyze", "synthesis": "synthesize", "evaluation": "evaluate",
  "create": "synthesize",
};
export function normalizeBloomLabel(value: string): string {
  const clean = value.trim().toLowerCase();
  return BLOOM_ALIASES[clean] ?? BLOOM_ALIASES[value.trim()] ?? value;
}

export const bloomLevelLabels: Record<BloomLevel, string> = {
  remember: "تذكّر",
  understand: "فهم",
  apply: "تطبيق",
  analyze: "تحليل",
  synthesize: "تركيب",
  evaluate: "تقويم",
};

/** مستوى الصعوبة */
export const difficultyLevels = ["easy", "medium", "hard"] as const;
export const difficultySchema = z.enum(difficultyLevels);
export type Difficulty = z.infer<typeof difficultySchema>;

export const difficultyLabels: Record<Difficulty, string> = {
  easy: "سهل",
  medium: "متوسط",
  hard: "صعب",
};

/** أنواع الموارد القابلة للإنشاء والتخزين */
export const resourceTypes = [
  "lesson_plan",
  "active_card",
  "mind_map",
  "activities",
  "assessment",
  "rubric",
] as const;
export const resourceTypeSchema = z.enum(resourceTypes);
export type ResourceType = z.infer<typeof resourceTypeSchema>;

export const resourceTypeLabels: Record<ResourceType, string> = {
  lesson_plan: "مذكرة درس",
  active_card: "بطاقة تعلم نشط",
  mind_map: "خريطة ذهنية",
  activities: "أنشطة",
  assessment: "تقويم / اختبار",
  rubric: "شبكة تقييم",
};

/** بيانات وصفية مشتركة لكل ناتج توليد */
export const generationMetaSchema = z
  .object({
    provider: z.string().optional(),
    model: z.string().optional(),
    promptVersion: z.string().optional(),
    /** ملاحظة تظهر للمستخدم (مثل: محتوى وضع تجريبي) */
    note: z.string().optional(),
    generatedAt: z.string().optional(),
    /* وسم النسخة (أ/ب) — يُحفظ مع المحتوى ولا يُسقط عند التحقق،
       فالترويسة المطبوعة تحتاج تمييز النسخة الاحتياطية. */
    variant: z.string().optional(),
    backupOf: z.string().nullable().optional(),
    variantSeed: z.string().optional(),
  })
  .default({});

export type GenerationMeta = z.infer<typeof generationMetaSchema>;

/** وسم جودة تربوية يحسبه محرك التحقق */
export const pedagogicalScoreSchema = z
  .object({
    score: z.number().min(0).max(100),
    strengths: z.array(z.string()).default([]),
    weaknesses: z.array(z.string()).default([]),
    suggestions: z.array(z.string()).default([]),
    computedAt: z.string().optional(),
  })
  .default({ score: 0, strengths: [], weaknesses: [], suggestions: [] });

export type PedagogicalScore = z.infer<typeof pedagogicalScoreSchema>;


/* ============================================================
 * الاعتماد التربوي — المسودة لا تُستعمل صفيًا حتى يعتمدها الأستاذ
 * ============================================================ */

export const approvalSchema = z.object({
  status: z.enum(["draft", "approved"]),
  approvedAt: z.string().optional(),
});
export type Approval = z.infer<typeof approvalSchema>;
