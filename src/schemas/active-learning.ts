import { z } from "zod";
import { generationMetaSchema, approvalSchema } from "./common";

/** بطاقة التعلم النشط — وثيقة مستقلة قابلة للطباعة */
export const activeCardContentSchema = z.object({
  strategy: z.string().min(1),
  objective: z.string().default(""),
  durationMin: z.coerce.number().int().min(5).max(180).default(30),
  learnerCount: z.coerce.number().int().min(1).max(120).default(30),
  grouping: z.string().default(""),
  tools: z.array(z.string()).default([]),
  teacherInstructions: z.array(z.string()).default([]),
  learnerInstructions: z.array(z.string()).default([]),
  steps: z
    .array(
      z.object({
        title: z.string().default(""),
        description: z.string().default(""),
        durationMin: z.coerce.number().int().min(0).max(120).default(5),
      }),
    )
    .default([]),
  promptingQuestions: z.array(z.string()).default([]),
  outcomes: z.array(z.string()).default([]),
  assessment: z.string().default(""),
  /* P7 «الدرس أولًا» — البطاقة مرجع مستقل يجيب: لماذا وكيف مع هذا الدرس تحديدًا */
  /** لماذا تناسب هذه الاستراتيجية هذا الدرس تحديدًا */
  whyThisLesson: z.string().default(""),
  /** كيف تُطبَّق على هذا الدرس بالذات — مثال من مضمونه */
  lessonApplication: z.string().default(""),
  /** نقاط الانتباه والأخطاء المحتملة */
  watchouts: z.array(z.string()).default([]),
  /* تصميم 2026-10-10: ربط البطاقة بوضعية الدرس — جملة الاقتباس من
     وثيقة الدرس نفسها (لا توليد جديد)؛ فارغ = تُخفى العصبة */
  situationRef: z.string().default(""),
  approval: approvalSchema.optional(),
  meta_info: generationMetaSchema,
});
export type ActiveCardContent = z.infer<typeof activeCardContentSchema>;
