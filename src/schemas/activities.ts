import { z } from "zod";
import { difficultySchema, generationMetaSchema, approvalSchema } from "./common";

/** أنواع النشاط المدعومة */
export const activityTypes = [
  "individual",
  "pair",
  "group",
  "oral",
  "written",
  "digital",
  "research",
  "problem_situation",
  "document_study",
  "map_analysis",
  "image_analysis",
  "table_analysis",
  "discussion",
  "role_play",
] as const;
export const activityTypeSchema = z.enum(activityTypes);
export type ActivityType = z.infer<typeof activityTypeSchema>;

export const activityTypeLabels: Record<ActivityType, string> = {
  individual: "فردي",
  pair: "ثنائي",
  group: "جماعي",
  oral: "شفهي",
  written: "كتابي",
  digital: "رقمي",
  research: "بحث",
  problem_situation: "وضعية مشكلة",
  document_study: "دراسة وثيقة",
  map_analysis: "تحليل خريطة",
  image_analysis: "تحليل صورة",
  table_analysis: "تحليل جدول",
  discussion: "مناقشة",
  role_play: "لعب أدوار",
};

export const activitySchema = z.object({
  id: z.string().default(() => Math.random().toString(36).slice(2, 10)),
  type: activityTypeSchema,
  title: z.string().min(1, "عنوان النشاط مطلوب"),
  objective: z.string().default(""),
  difficulty: difficultySchema.default("medium"),
  durationMin: z.coerce.number().int().min(5).max(180).default(20),
  grouping: z.string().default(""),
  materials: z.array(z.string()).default([]),
  instructions: z.string().default(""),
  /** المنتوج المنتظر من المتعلم (اختياري للبيانات القديمة، مطلوب في التوليد الجديد) */
  expectedOutput: z.string().optional(),
  /** معايير نجاح قابلة للملاحظة لكل نشاط */
  successCriteria: z.array(z.string()).optional(),
  answerKey: z.string().default(""),
});
export type Activity = z.infer<typeof activitySchema>;

export const activitiesContentSchema = z.object({
  items: z.array(activitySchema).min(1),
  approval: approvalSchema.optional(),
  meta_info: generationMetaSchema,
});
export type ActivitiesContent = z.infer<typeof activitiesContentSchema>;

/** مدخلات مولد الأنشطة */
export const activitiesInputSchema = z.object({
  lessonId: z.string().optional(),
  lessonContext: z.string().optional(),
  types: z.array(activityTypeSchema).default([]),
  difficulty: difficultySchema.default("medium"),
  durationMin: z.coerce.number().int().min(5).max(180).default(30),
  learnerCount: z.coerce.number().int().min(1).max(120).default(30),
  objective: z.string().default(""),
  count: z.coerce.number().int().min(1).max(10).default(4),
});
export type ActivitiesInput = z.infer<typeof activitiesInputSchema>;
