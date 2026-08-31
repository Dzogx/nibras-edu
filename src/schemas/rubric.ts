import { z } from "zod";
import { generationMetaSchema, approvalSchema } from "./common";

/** شبكة التقييم (Rubric) */
export const rubricLevels = ["excellent", "very_good", "good", "needs_improvement"] as const;
export const rubricLevelSchema = z.enum(rubricLevels);
export type RubricLevel = z.infer<typeof rubricLevelSchema>;

export const rubricLevelLabels: Record<RubricLevel, string> = {
  excellent: "ممتاز",
  very_good: "جيد جدًا",
  good: "جيد",
  needs_improvement: "يحتاج تحسينًا",
};

export const rubricCriterionSchema = z.object({
  id: z.string().default(() => Math.random().toString(36).slice(2, 10)),
  name: z.string().min(1, "اسم المعيار مطلوب"),
  weight: z.coerce.number().min(0).max(10).default(1),
  levels: z.object({
    excellent: z.string().default(""),
    very_good: z.string().default(""),
    good: z.string().default(""),
    needs_improvement: z.string().default(""),
  }),
});
export type RubricCriterion = z.infer<typeof rubricCriterionSchema>;

export const rubricContentSchema = z.object({
  task: z.string().default(""),
  level: z.string().default(""),
  competency: z.string().default(""),
  criteria: z.array(rubricCriterionSchema).min(1, "يجب أن تحتوي الشبكة على معيار واحد على الأقل"),
  approval: approvalSchema.optional(),
  meta_info: generationMetaSchema,
});
export type RubricContent = z.infer<typeof rubricContentSchema>;

/** مدخلات مولد شبكة التقييم */
export const rubricInputSchema = z.object({
  lessonId: z.string().optional(),
  lessonContext: z.string().optional(),
  task: z.string().min(3, "المهمة مطلوبة"),
  level: z.string().default(""),
  competency: z.string().default(""),
  criteriaCount: z.coerce.number().int().min(2).max(8).default(4),
});
export type RubricInput = z.infer<typeof rubricInputSchema>;
