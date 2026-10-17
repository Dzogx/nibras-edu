import { z } from "zod";
import { bloomLevelSchema, difficultySchema, generationMetaSchema, approvalSchema } from "./common";

/** أنواع الأسئلة المدعومة في التقويم والاختبارات */
export const questionTypes = [
  "mcq",
  "true_false",
  "matching",
  "ordering",
  "fill_blank",
  "short",
  "analytical",
  "integration",
] as const;
export const questionTypeSchema = z.enum(questionTypes);
export type QuestionType = z.infer<typeof questionTypeSchema>;

export const questionTypeLabels: Record<QuestionType, string> = {
  mcq: "اختيار من متعدد",
  true_false: "صح / خطأ",
  matching: "مطابقة",
  ordering: "ترتيب",
  fill_blank: "ملء الفراغ",
  short: "سؤال قصير",
  analytical: "سؤال تحليلي",
  integration: "وضعية إدماجية",
};

export const mcqOptionSchema = z.union([
  z.object({ text: z.string().min(1), isCorrect: z.boolean().default(false) }),
  /** النماذج ترسل أحيانًا الخيارات نصوصًا مجردة — نتحمّلها ونحوّلها */
  z
    .string()
    .min(1)
    .transform((s) => ({ text: s, isCorrect: false })),
]);
export type McqOption = z.infer<typeof mcqOptionSchema>;

export const matchingPairSchema = z.union([
  z.object({ left: z.string(), right: z.string() }),
  /** وأحيانًا الأزواج كثنائيات [يسار، يمين] */
  z
    .tuple([z.string(), z.string()])
    .transform(([left, right]) => ({ left, right })),
]);
export type MatchingPair = z.infer<typeof matchingPairSchema>;

export const questionSchema = z.object({
  id: z.string().default(() => Math.random().toString(36).slice(2, 10)),
  type: questionTypeSchema,
  text: z.string().min(1, "نص السؤال مطلوب"),
  /** السند/الوثيقة (نص، جدول، خريطة…) — أساسي في اجتماعيات */
  document: z.string().optional(),
  options: z.array(mcqOptionSchema).default([]),
  pairs: z.array(matchingPairSchema).default([]),
  orderItems: z.array(z.string()).default([]),
  correctOrder: z.array(z.string()).default([]),
  /** المعيار الرسمي الذي يقيسه السؤال (يطابق معايير مساعد التصحيح الأربعة) */
  criterion: z.enum(["relevance", "tools", "coherence", "mastery"]).optional(),
  answer: z.string().default(""),
  points: z.coerce.number().min(0.5).max(20).default(2),
  bloom: bloomLevelSchema.default("understand"),
  difficulty: difficultySchema.default("medium"),
  /** الجزء في الاختبار الرسمي: 1 = وضعيات بسيطة، 2 = الوضعية الإدماجية */
  part: z.coerce.number().int().min(1).max(2).optional(),
  /** المادة في الاختبار المشترك: التاريخ / الجغرافيا */
  subject: z.string().optional(),
  /** الوضعية الإدماجية — البنية الرسمية (دليل 2018): */
  /** السياق: فقرة واقعية تمهد للوضعية */
  context: z.string().optional(),
  /** السندات: نصوص وثائقية بمصادرها */
  sources: z.array(z.object({
    label: z.string().default("السند"),
    text: z.string(),
    origin: z.string().optional(),
  })).optional(),
  /** التعليمة: الفعل الإجرائي المطلوب من المتعلم */
  instruction: z.string().optional(),
})
  /** استرجاع الخيار الصحيح: إن أرسل النموذج خيارات بلا isCorrect نستدله من الجواب */
  .transform((q) => {
    if (q.type === "mcq" && q.options.length > 0 && !q.options.some((o) => o.isCorrect)) {
      const answer = (q.answer ?? "").trim();
      if (answer) {
        const idx = q.options.findIndex(
          (o) => answer.includes(o.text.trim()) || o.text.trim().includes(answer),
        );
        if (idx >= 0) {
          q.options = q.options.map((o, i) => ({ ...o, isCorrect: i === idx }));
        }
      }
    }
    return q;
  });
export type Question = z.infer<typeof questionSchema>;

export const assessmentKinds = ["formative", "exam"] as const;
export const assessmentKindSchema = z.enum(assessmentKinds);
export type AssessmentKind = z.infer<typeof assessmentKindSchema>;

export const assessmentContentSchema = z.object({
  kind: assessmentKindSchema,
  title: z.string().default(""),
  instructions: z.string().default(""),
  questions: z.array(questionSchema).min(1, "يجب أن يحتوي التقويم على سؤال واحد على الأقل"),
    totalPoints: z.coerce.number().min(0.5).default(20),
  durationMin: z.coerce.number().int().min(5).max(240).default(20),
  approval: approvalSchema.optional(),
  meta_info: generationMetaSchema,
});
export type AssessmentContent = z.infer<typeof assessmentContentSchema>;

export const assessmentKindLabels: Record<AssessmentKind, string> = {
  formative: "تقويم تكويني",
  exam: "اختبار",
};

/** مدخلات مولد التقويم */
export const assessmentInputSchema = z.object({
  lessonId: z.string().optional(),
  lessonContext: z.string().optional(),
  kind: assessmentKindSchema,
  questionCount: z.coerce.number().int().min(1).max(30).default(8),
  totalPoints: z.coerce.number().min(1).max(100).default(20),
  difficulty: difficultySchema.default("medium"),
  durationMin: z.coerce.number().int().min(5).max(240).default(45),
  bloom: bloomLevelSchema.default("understand"),
  types: z.array(questionTypeSchema).default([]),
});
export type AssessmentInput = z.infer<typeof assessmentInputSchema>;
