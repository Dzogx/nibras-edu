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
export const bloomLevelSchema = z.enum(bloomLevels);
export type BloomLevel = z.infer<typeof bloomLevelSchema>;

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
