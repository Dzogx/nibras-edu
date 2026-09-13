import { z } from "zod";
import { resourceTypeSchema } from "./common";
import { lessonMetaSchema, objectivesSetSchema } from "./lesson";

/* ============================================================
 * DTOs الخاصة بواجهات API — الطلبات والاستجابات
 * ============================================================ */

export const apiErrorSchema = z.object({
  error: z.string(),
  code: z.string().default("INTERNAL_ERROR"),
  details: z.string().optional(),
});

/* --- المصادقة --- */
/* التسجيل الموسع: الهوية المهنية كاملة من البداية — الاسم واللقب والجنس
   والولاية والمؤسسة والهاتف (تُخزن في user_metadata بلا هجرة قاعدة) */
export const teacherGenderSchema = z.enum(["m", "f"]);

export const registerInputSchema = z.object({
  firstName: z.string().min(2, "الاسم (الشخصي) مطلوب"),
  lastName: z.string().min(2, "اللقب مطلوب"),
  gender: teacherGenderSchema,
  wilaya: z.string().min(2, "الولاية مطلوبة"),
  school: z.string().min(3, "المؤسسة مطلوبة"),
  phone: z
    .string()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .pipe(z.string().regex(/^0\d{9}$/, "رقم هاتف جزائري صحيح مطلوب (10 أرقام يبدأ بـ 0)")),
  email: z.string().email("بريد إلكتروني غير صالح"),
  password: z.string().min(8, "كلمة المرور 8 أحرف على الأقل"),
  country: z.string().default("الجزائر"),
  language: z.enum(["ar", "fr", "en"]).default("ar"),
});
export type RegisterInput = z.infer<typeof registerInputSchema>;

export const loginInputSchema = z.object({
  email: z.string().email("بريد إلكتروني غير صالح"),
  password: z.string().min(1, "كلمة المرور مطلوبة"),
});
export type LoginInput = z.infer<typeof loginInputSchema>;

export const forgotInputSchema = z.object({
  email: z.string().email("بريد إلكتروني غير صالح"),
});

export const resetInputSchema = z
  .object({
    /** الوضع المحلي: رمز الاستعادة */
    token: z.string().min(1).optional(),
    /** Supabase PKCE: رمز التبادل من رابط البريد */
    code: z.string().min(1).optional(),
    password: z.string().min(8, "كلمة المرور 8 أحرف على الأقل"),
  })
  .refine((v) => Boolean(v.token || v.code), {
    message: "رابط إعادة التعيين غير صالح.",
  });

export const updateProfileSchema = z.object({
  fullName: z.string().min(3).optional(),
  firstName: z.string().min(2).optional(),
  lastName: z.string().min(2).optional(),
  gender: teacherGenderSchema.optional(),
  wilaya: z.string().min(2).optional(),
  school: z.string().min(2).optional(),
  phone: z.string().min(9).optional(),
  /** المستويات المسندة للأستاذ — من مسار دخول المؤسسة */
  levels: z.array(z.string()).optional(),
  /** المواد التي يدرّسها */
  subjects: z.array(z.string()).optional(),
  country: z.string().optional(),
  language: z.enum(["ar", "fr", "en"]).optional(),
  avatarUrl: z.string().url().optional().nullable(),
});

/* --- الدروس --- */
export const createLessonSchema = z.object({
  meta: lessonMetaSchema,
  objectives: objectivesSetSchema.optional(),
});

export const updateResourceSchema = z.object({
  title: z.string().min(1).optional(),
  content: z.unknown().optional(),
  isFavorite: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  renameLesson: z.boolean().optional(),
});

/* --- نواتج موحدة --- */
export const lessonSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  level: z.string(),
  subject: z.string(),
  cycle: z.string(),
  unit: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  resourceCounts: z.object({
    lesson_plan: z.number(),
    active_card: z.number(),
    mind_map: z.number(),
    activities: z.number(),
    assessment: z.number(),
    rubric: z.number(),
  }),
});

export const resourceListItemSchema = z.object({
  id: z.string(),
  type: resourceTypeSchema,
  kind: z.string().nullable().optional(),
  title: z.string(),
  lessonId: z.string().nullable().optional(),
  lessonTitle: z.string().nullable().optional(),
  level: z.string().optional(),
  subject: z.string().optional(),
  isFavorite: z.boolean(),
  tags: z.array(z.string()),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ResourceListItem = z.infer<typeof resourceListItemSchema>;

/* --- أحداث تقدم التوليد (SSE) --- */
export const generationStages = [
  "analyze",
  "objectives",
  "strategy",
  "plan",
  "activities",
  "active_card",
  "mind_map",
  "assessment",
  "rubric",
  "finalize",
] as const;
export type GenerationStage = (typeof generationStages)[number];

export const stageLabels: Record<GenerationStage, string> = {
  analyze: "نبراس يقرأ وضعيتك...",
  objectives: "يستخرج الأهداف التعليمية...",
  strategy: "يختار أفضل طريقة تدريس...",
  plan: "يكتب مذكرة الدرس...",
  activities: "يجهّز الأنشطة الصفية...",
  active_card: "يصمّم بطاقة التعلم النشط...",
  mind_map: "يرسم الخريطة الذهنية...",
  assessment: "يعدّ التقويم والاختبار...",
  rubric: "يبني شبكة التقييم...",
  finalize: "يلمّ الحزمة كاملة...",
};

export type SSEEvent =
  | { type: "stage"; stage: GenerationStage; status: "running" | "done" | "skipped" }
  | { type: "done"; lessonId: string }
  | { type: "error"; message: string; code?: string };
