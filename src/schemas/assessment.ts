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
    /** EXECUTION 06: بيان علاقة السند بالمهمة — يُطبع مع السند */
    relevance: z.string().optional(),
    /** EXECUTION 06.3: مصدر السند المعلن (مقطع/مذكرة) — يُطبع مع السند */
    provenance: z.string().optional(),
    /** EXECUTION 06.1: دور السند في حلّ المشكلة (مشكلة/معطى/منهج) */
    role: z.enum(["problem", "resource", "method"]).optional(),
  })).optional(),
  /** التعليمة: الفعل الإجرائي المطلوب من المتعلم */
  instruction: z.string().optional(),
  /** فاصل صفحة قبل السؤال — تنسيق فقط */
  pageBreakBefore: z.boolean().optional(),
  /** عدد الأسطر المخصصة للإجابة؛ تنسيق فقط */
  answerLines: z.coerce.number().int().min(0).max(20).optional(),
  /** جدول إجابة إضافي يحرره الأستاذ (لا يغيّر المفتاح أو النقاط) */
  answerTable: z.object({
    headers: z.array(z.string().max(120)).max(8).default([]),
    rows: z.array(z.array(z.string().max(240)).max(8)).max(24).default([]),
    /**
     * EXECUTION 06.2: خانة معطى تُطبع في ورقة التلميذ، والبقية تُخفى بنقاط
     * (جدول إجابة يملؤه التلميذ). غيابها = جدول معطيات يُطبع كاملًا.
     */
    studentVisibleCols: z.array(z.number().int().min(0)).optional(),
  }).optional(),
  /**
   * سلم تنقيط مفصّل (EXECUTION 06): مؤشرات قابلة للتصحيح، ولكل مؤشر نقطته.
   * مجموع `points` يجب أن يساوي `points` السؤال — والمدقق VE-05 يقرأ النقاط
   * من `answer` بالصيغة «N ن»، فتُكتب هذه الشبكة هناك أيضًا (شبكة واحدة،
   * لا نسختان للتوزيع). تُستعمل للعرض والنقل إلى أدوات التصحيح.
   */
  answerRubric: z
    .array(
      z.object({
        rubric: z.string().optional(),
        indicator: z.string().min(3),
        points: z.coerce.number().min(0).max(20),
        /** EXECUTION 06.1: درجات الأداء — تقيس جودة المعالجة لا حضورها */
        levels: z
          .array(
            z.object({
              label: z.string().min(1),
              criterion: z.string().min(3),
              points: z.coerce.number().min(0).max(20),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
  /** إجابات بديلة مقبولة علميًا للنقاط نفسها (لا تُنقص العلامة) */
  altAnswers: z.array(z.string().min(2)).optional(),
  /** وسوم وصفية للعرض (بيئة/السند/فعل التعليمات/تنبيهات المراجعة) — لا تغيّر التقويم */
  meta: z.record(z.string(), z.unknown()).optional(),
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

/**
 * إعدادات عرض ورقة الاختبار منفصلة عن محتواها التربوي.
 * كل الخيارات اختيارية/ذات افتراضات؛ لذلك تبقى الموارد القديمة صالحة.
 */
export const assessmentPaperSettingsSchema = z.object({
  directorate: z.string().max(160).default(""),
  institution: z.string().max(160).default(""),
  level: z.string().max(80).default(""),
  className: z.string().max(80).default(""),
  subject: z.string().max(100).default(""),
  examTitle: z.string().max(180).default(""),
  examDate: z.string().max(40).default(""),
  fontFamily: z.enum(["Traditional Arabic", "Arial", "Tahoma"]).default("Traditional Arabic"),
  showDirectorate: z.boolean().default(true),
  showInstitution: z.boolean().default(true),
  showStudentFields: z.boolean().default(true),
  footerText: z.string().max(120).default("بالتوفيق والنجاح"),
  keepQuestionsTogether: z.boolean().default(true),
  marginsMm: z.coerce.number().min(8).max(25).default(12),
  fontSizePt: z.coerce.number().min(9).max(16).default(12),
  lineHeight: z.coerce.number().min(1).max(2).default(1.35),
  sectionSpacingMm: z.coerce.number().min(1).max(16).default(5),
  tableBorderPt: z.coerce.number().min(0.25).max(2).default(0.5),
  pageNumbers: z.boolean().default(true),
});
export type AssessmentPaperSettings = z.infer<typeof assessmentPaperSettingsSchema>;

export const assessmentContentSchema = z.object({
  kind: assessmentKindSchema,
  title: z.string().default(""),
  instructions: z.string().default(""),
  questions: z.array(questionSchema).min(1, "يجب أن يحتوي التقويم على سؤال واحد على الأقل"),
    totalPoints: z.coerce.number().min(0.5).default(20),
  durationMin: z.coerce.number().int().min(5).max(240).default(20),
  approval: approvalSchema.optional(),
  /** بيانات دورة حياة المورد ومصدره — تحفظ كما هي عند تحرير الورقة */
  provenance: z.record(z.string(), z.unknown()).optional(),
  validation: z.record(z.string(), z.unknown()).optional(),
  needsReview: z.boolean().optional(),
  validationIssues: z.array(z.string()).optional(),
  validationScore: z.number().optional(),
  inspectorChecks: z.array(z.object({
    id: z.string(),
    label: z.string(),
    pass: z.boolean().nullable(),
    note: z.string().optional(),
  })).optional(),
  blueprint: z.record(z.string(), z.unknown()).optional(),
  linkedLessons: z.array(z.string()).optional(),
  sourceNote: z.string().optional(),
  exportedAt: z.string().optional(),
  /** بيانات المقطع التي يولّدها مولّد الاختبار، لربط الترويسة بالمصدر */
  examMeta: z.object({
    country: z.string().optional(),
    cycle: z.string().optional(),
    level: z.string().optional(),
    subject: z.string().optional(),
    unit: z.string().optional(),
    sequence: z.string().optional(),
    domain: z.string().optional(),
    title: z.string().optional(),
    durationMin: z.coerce.number().optional(),
    learnerCount: z.coerce.number().optional(),
  }).passthrough().optional(),
  /** هيئة ورقة الاختبار (لا تغيّر الأسئلة أو نقاطها) */
  paperSettings: assessmentPaperSettingsSchema.optional(),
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
