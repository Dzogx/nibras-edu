import { z } from "zod";

/* ============================================================
 * كشف التنقيط — المراقبة المستمرة الرقمية
 * يتغذى تلقائيًا من مساعد التصحيح بالمعايير
 * ============================================================ */

export const gradeEntrySchema = z.object({
  id: z.string(),
  /** اسم التلميذ */
  studentName: z.string().min(1),
  /** معرف التقويم المرتبط */
  assessmentId: z.string().optional(),
  /** عنوان التقويم */
  assessmentTitle: z.string().default(""),
  /** نوع التقويم: تكويني / اختبار / إدماجي */
  kind: z.enum(["formative", "exam", "integration"]).default("formative"),
  /** العلامة (من 20) */
  score: z.coerce.number().min(0).max(20),
  /** أضعف معيار (من التصحيح) */
  weakestCriterion: z.string().optional(),
  /** ملاحظة */
  note: z.string().optional(),
  date: z.string(),
});
export type GradeEntry = z.infer<typeof gradeEntrySchema>;

export const gradebookSchema = z.object({
  /** اسم القسم (مثال: 4/1) */
  className: z.string().default(""),
  entries: z.array(gradeEntrySchema).default([]),
});
export type GradebookContent = z.infer<typeof gradebookSchema>;
