import { z } from "zod";
import {
  bloomLevelSchema,
  generationMetaSchema, approvalSchema,
  pedagogicalScoreSchema,
} from "./common";

/* ============================================================
 * معلومات الدرس (المدخلات)
 * ============================================================ */

export const lessonMetaSchema = z.object({
  country: z.string().min(1, "الدولة مطلوبة"),
  /** وضعيات الاجتماعيات: تعليمية تعلمية أو إدماج كلي */
  situationType: z.enum(["learning", "integration"]).optional(),
  /** نوع الوضعية داخل المقطع: معرفية / منهجية / قيمية / إدماج */
  situationKind: z.enum(["cognitive", "methodological", "affective", "integration"]).optional(),
  /** ولاية المؤسسة — لترسيخ الوضعيات في واقع المتعلمين المحلي */
  region: z.string().optional(),
  /** خصوصيات محيط المؤسسة كما يحددها الأستاذ (أولوية قصوى للتوليد) */
  regionNotes: z.string().max(300).optional(),
  /** ذاكرة القسم: تصحيحات مساعد التصحيح (تخزين مرن — لا يولّده AI) */
  corrections: z.array(z.record(z.string(), z.unknown())).optional(),
  systemId: z.string().optional(),
  /** مصدر الوضعية المشكلة: إبداع من سياق المذكرة (افتراضي) أو نص المذكرة حرفيًا.
   *  memo-fallback = سقوط كريم حين يتعذّر النموذج (تُكتب في generation.ts منذ
   *  2026-10-02). كانت مرفوضة هنا فانهارت صفحات الطباعة لـ58 مذكرة مخزونة
   *  (قياس scripts/doc-parse-audit.ts) — الانسجام مع مخطط المحتوى إلزامي. */
  situationOrigin: z.enum(["creative", "memo", "memo-fallback"]).optional(),
  /** محرك توليد المذكرة: ai سلسلة المزودين / local المؤرض الرسمي (يُحفظ للشفافية) */
  engine: z.enum(["ai", "local"]).optional(),
  /** ربط التحضير بالتوزيع السنوي والجدول الأسبوعي (يُحفظ في meta لقوائم الجدول) */
  placement: z
    .object({
      annualIndex: z.number().optional(),
      annualTotal: z.number().optional(),
      segmentIndex: z.number().optional(),
      segmentTitle: z.string().optional(),
      section: z.string().optional(),
      day: z.number().optional(),
      startTime: z.string().optional(),
      endTime: z.string().optional(),
      room: z.string().optional(),
    })
    .optional(),
  cycle: z.string().min(1, "الطور مطلوب"),
  level: z.string().min(1, "المستوى مطلوب"),
  subject: z.string().min(1, "المادة مطلوبة"),
  unit: z.string().min(1, "الوحدة مطلوبة"),
  sequence: z.string().optional().default(""),
  domain: z.string().optional().default(""),
  title: z.string().min(3, "عنوان الدرس مطلوب"),
  durationMin: z.coerce.number().int().min(15).max(240),
  learnerCount: z.coerce.number().int().min(1).max(120).optional(),
});
export type LessonMeta = z.infer<typeof lessonMetaSchema>;

/* ============================================================
 * الأهداف التعليمية
 * ============================================================ */

export const objectiveSchema = z.object({
  text: z.string().min(3, "نص الهدف مطلوب"),
  bloom: bloomLevelSchema.default("understand"),
});
export type Objective = z.infer<typeof objectiveSchema>;

export const objectivesSetSchema = z.object({
  cognitive: z.array(objectiveSchema).default([]),
  skill: z.array(objectiveSchema).default([]),
  affective: z.array(objectiveSchema).default([]),
});
export type ObjectivesSet = z.infer<typeof objectivesSetSchema>;

/* ============================================================
 * الكفاءة
 * ============================================================ */

export const competencySchema = z.object({
  target: z.string().default(""),
  finals: z.array(z.string()).default([]),
  components: z.array(z.string()).default([]),
  knowledgeResources: z.array(z.string()).default([]),
  methodologicalResources: z.array(z.string()).default([]),
});
export type Competency = z.infer<typeof competencySchema>;

/* ============================================================
 * مراحل الحصة
 * ============================================================ */

export const lessonPhaseSchema = z.object({
  id: z.string().default(() => Math.random().toString(36).slice(2, 10)),
  title: z.string().min(1, "عنوان المرحلة مطلوب"),
  durationMin: z.coerce.number().int().min(0).max(180).default(10),
  teacherRole: z.string().default(""),
  learnerRole: z.string().default(""),
  activity: z.string().default(""),
  tools: z.array(z.string()).default([]),
  assessment: z.string().default(""),
  /* P7 «الدرس أولًا» — عناصر التدريس الفعلي الناقصة (اختيارية: المذكرات القديمة تبقى صالحة) */
  /** الأسئلة الموجهة للمتعلمين في هذه المرحلة */
  promptingQuestions: z.array(z.string()).default([]),
  /** المنتوج/الإجابة المنتظرة من المرحلة */
  expectedOutput: z.string().default(""),
  /** كيف يتدخل الأستاذ إذا تعثر المتعلمون */
  remediationTips: z.string().default(""),
});
export type LessonPhase = z.infer<typeof lessonPhaseSchema>;

/* ============================================================
 * ملف استراتيجية التعلم النشط — يُدمج في مذكرة الدرس
 * ============================================================ */

export const strategyProfileSchema = z.object({
  name: z.string().default(""),
  rationale: z.string().default(""),
  grouping: z.string().default(""),
  teacherRole: z.array(z.string()).default([]),
  learnerRole: z.array(z.string()).default([]),
  implementationSteps: z
    .array(z.object({ title: z.string().default(""), description: z.string().default("") }))
    .default([]),
  techniques: z.array(z.string()).default([]),
});
export type StrategyProfileContent = z.infer<typeof strategyProfileSchema>;

/**
 * P7 «الدرس أولًا»: ملف استراتيجية خفيف — سطر الربط فقط في المذكرة
 * (الشرح والخطوات والأدوار في بطاقة الاستراتيجية المستقلة).
 */
export function leanStrategyProfile(name: string, rationale = ""): StrategyProfileContent {
  return {
    name,
    rationale,
    grouping: "",
    teacherRole: [],
    learnerRole: [],
    implementationSteps: [],
    techniques: [],
  };
}

/* ============================================================
 * المذكرة اليومية الرسمية — النسق الجزائري الرسمي
 * (بنية مذكرات الأساتذة: مرحلة انطلاق ← بناء تعلمات بجدول
 * التعليمات/المضامين/المفاهيم/المؤشرات ← إدماج جزئي)
 * ============================================================ */

export const memoInstructionSchema = z.object({
  /** التعليمة كما تُكتب في الجدول */
  text: z.string().default(""),
  /** السندات ومراجع صفحات الكتاب المدرسي */
  sources: z.string().default(""),
  /** المضامين المعرفية (ما يُبنى عبر التعليمة) */
  knowledge: z.string().default(""),
  /** المفاهيم الأساسية المتعلقة */
  concepts: z.array(z.string()).default([]),
  /** مؤشرات الكفاءة */
  indicators: z.string().default(""),
  /** استراتيجية هذه التعليمة كما يسطّرها الأستاذ بقلمه (قرار 2026-10-15:
      حقل لكل تعليمة؛ المولّد لا يختلقها — تبقى غائبة حتى يملأها) */
  strategy: z.string().optional(),
  /** زمن هذه التعليمة بالدقائق؛ يقترحه المولّد بتوزيع زمن مرحلة البناء
      (غائب/0 = غير مضبوط ← تعرض الورقة خلية الزمن مدموجة كما سابقًا) */
  durationMin: z.coerce.number().int().min(0).max(180).optional(),
});
export type MemoInstruction = z.infer<typeof memoInstructionSchema>;

export const dailyMemoSchema = z.object({
  /** مركب الكفاءة المستهدف */
  competencyComponent: z.string().default(""),
  /** المنتوج المتوقع (الأثر الكتابي) */
  product: z.string().default(""),
  /** الوضعية المشكلة الجزئية للدرس (مشتقة من انطلاقية المقطع — معيار المفتش) */
  entrySituation: z.string().default(""),
  /** الوضعيات المشكلة الجزئية */
  partialSituations: z.array(z.string()).default([]),
  /** تعليمات مرحلة بناء التعلمات */
  instructions: z.array(memoInstructionSchema).default([]),
  /** وضعية الإدماج الجزئي */
  integrationSituation: z.string().default(""),
});
export type DailyMemoContent = z.infer<typeof dailyMemoSchema>;

/* ============================================================
 * المذكرة الكاملة
 * ============================================================ */

/** تسطيح قيمة نصية قد يعيدها النموذج ككائن/مصفوفة */
function asText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value == null) return "";
  if (Array.isArray(value)) return value.map((v) => asText(v)).filter(Boolean).join(" — ");
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => (typeof v === "string" && v ? `${k}: ${v}` : asText(v)))
      .filter(Boolean)
      .join(" — ");
  }
  return String(value);
}

const flexibleText = z.preprocess(asText, z.string().default(""));

export const lessonPlanContentSchema = z.object({
  meta: lessonMetaSchema,
  competency: competencySchema,
  objectives: objectivesSetSchema,
  prerequisites: z.array(z.string()).default([]),
  materials: z.array(z.string()).default([]),
  teachingMethods: z.array(z.string()).default([]),
  strategyProfile: strategyProfileSchema.optional(),
  dailyMemo: dailyMemoSchema.optional(),
  /** ما طُبّق فعليًا على الوضعية: creative | memo | memo-fallback (سقوط كريم) */
  situationOrigin: z.enum(["creative", "memo", "memo-fallback"]).optional(),
  /** استمرارية القسم: provenance بالمعرّفات من الذاكرة التشغيلية (Remediation → Next Lesson) */
  continuity: z
    .object({
      prevLessonId: z.string().optional(),
      prevRemediationId: z.string().optional(),
      prevDiagnosisId: z.string().optional(),
      prevAssessmentId: z.string().optional(),
      weakestKey: z.string().optional(),
      weakestCriterion: z.string().optional(),
      weakestAvg: z.number().optional(),
      capturedAt: z.string().optional(),
    })
    .optional(),
  /** سندات حقيقية مقترحة من بنك الزملاء (تُرفق آليًا — لا يولدها الذكاء الاصطناعي) */
  bankResources: z
    .array(
      z.object({
        title: z.string().default(""),
        url: z.string().default(""),
        description: z.string().default(""),
        category: z.string().default(""),
      }),
    )
    .default([]),
  phases: z.array(lessonPhaseSchema).min(1, "يجب أن تحتوي المذكرة على مرحلة واحدة على الأقل"),
  assessment: flexibleText,
  summary: flexibleText,
  keyTerms: z.array(z.object({ term: z.string(), definition: z.string() })).default([]),
  /* ── معيار المفتش (2026-10-04): أقسام المذكرة النموذجية المتكاملة ── */
  /** الكفاءة الشاملة (مرتبطة بالمقطع) */
  competencyGlobal: flexibleText.optional(),
  /** الكفاءة الختامية (مرتبطة بالوضعية التعلمية) */
  competencyFinal: flexibleText.optional(),
  /** الوضعية المشكلة الانطلاقية للمقطع — تُذكر مرة واحدة ويُشار أنها للمقطع ككل */
  segmentLaunchSituation: flexibleText.optional(),
  /** الجدول المنهجي المرجعي حسب المادة (خطوات دراسة الوثيقة/الظاهرة/النص) */
  methodologyTable: z
    .object({ title: z.string().default(""), steps: z.array(z.string()).default([]) })
    .optional(),
  /** خطاطة التركيب/الخلاصة (نص مخطط بصناديق وأسهم) */
  summaryDiagram: flexibleText.optional(),
  /** النشاط المنزلي المقترح */
  homework: flexibleText.optional(),
  /** الكفاءة العرضية: القيم والمواقف المستخلصة */
  transversalCompetency: flexibleText.optional(),
  /** التقويم المرحلي والختامي كأسئلة صريحة */
  evaluation: z
    .object({ formative: z.array(z.string()).default([]), summative: z.array(z.string()).default([]) })
    .optional(),
  /** تركيز شهادة التعليم المتوسط (4AM) */
  bemFocus: flexibleText.optional(),
  /** المنتوج الكتابي: الدرس الكامل للكراس (قرار المفتش 2026-10-05) */
  writtenProduct: z.array(z.object({ title: z.string(), body: z.string() })).optional(),
  /** ربط التحضير بالتوزيع السنوي والجدول الأسبوعي للأستاذ (قرار 2026-10-05) */
  placement: z
    .object({
      annualIndex: z.number().optional(),
      annualTotal: z.number().optional(),
      segmentIndex: z.number().optional(),
      segmentTitle: z.string().optional(),
      section: z.string().optional(),
      day: z.number().optional(),
      startTime: z.string().optional(),
      endTime: z.string().optional(),
      room: z.string().optional(),
    })
    .optional(),
  approval: approvalSchema.optional(),
  meta_info: generationMetaSchema,
  pedagogicalScore: pedagogicalScoreSchema,
});
export type LessonPlanContent = z.infer<typeof lessonPlanContentSchema>;

/** المدخلات الكاملة لمولد الحزمة */
/** وثيقة مرجعية مرفقة (نص مستخرج من الكتاب/الوثيقة الرسمية) */
export const documentContextSchema = z.object({
  fileName: z.string().default("وثيقة"),
  text: z.string().max(60_000),
});

export const lessonPackageInputSchema = z.object({
  documentContext: documentContextSchema.optional(),
  meta: lessonMetaSchema,
  /** محرك المذكرة (قرار الأستاذ 2026-10-04): ai = سلسلة المزودين، local = المذكرة الرسمية المؤرضة */
  engine: z.enum(["ai", "local"]).default("ai"),
  /** ربط يختاره الأستاذ من المعالج (وإلا حُسب حتميًا من جدوله) */
  placement: z
    .object({
      section: z.string().optional(),
      day: z.number().optional(),
      startTime: z.string().optional(),
      endTime: z.string().optional(),
      room: z.string().optional(),
    })
    .optional(),
  objectivesMode: z.enum(["auto", "manual"]).default("auto"),
  objectives: objectivesSetSchema.default({ cognitive: [], skill: [], affective: [] }),
  competency: competencySchema.default({
    target: "",
    finals: [],
    components: [],
    knowledgeResources: [],
    methodologicalResources: [],
  }),
  strategyMode: z.enum(["auto", "manual"]).default("auto"),
  strategy: z.string().optional(),
  /**
   * التوليد الكسول (PR-lazy-generation) — افتراضيًا **مفعّل**.
   * true  : المذكرة + الأهداف فورًا، وباقي الموارد عند الطلب (pending_resources)
   * false : الحزمة كاملة دفعة واحدة (السلوك السابق — يبقى للمسارات الدفعيّة
   *         كأداة التقييم والحصص الاحتياطية)
   */
  lazy: z.boolean().default(true),
  resources: z
    .object({
      lessonPlan: z.boolean().default(true),
      activeCard: z.boolean().default(true),
      mindMap: z.boolean().default(true),
      activities: z.boolean().default(true),
      formative: z.boolean().default(true),
      exam: z.boolean().default(true),
      rubric: z.boolean().default(true),
      summaryKeyTerms: z.boolean().default(true),
    })
    .default({
      lessonPlan: true,
      activeCard: true,
      mindMap: true,
      activities: true,
      formative: true,
      exam: true,
      rubric: true,
      summaryKeyTerms: true,
    }),
});
export type LessonPackageInput = z.infer<typeof lessonPackageInputSchema>;

/** اقتراح «التوليد السريع» — يقترح الباقي من 3 حقول فقط */
export const quickSuggestSchema = z.object({
  level: z.string().min(1),
  subject: z.string().min(1),
  title: z.string().min(3),
  country: z.string().default("الجزائر"),
  cycle: z.string().default(""),
});
export type QuickSuggestInput = z.infer<typeof quickSuggestSchema>;

export const quickSuggestionSchema = z.object({
  unit: z.string(),
  domain: z.string(),
  durationMin: z.number().int().min(15).max(240),
  learnerCount: z.number().int().min(1).max(120),
  objectives: objectivesSetSchema,
  competency: competencySchema,
  strategy: z.string(),
  rationale: z.string().default(""),
});
export type QuickSuggestion = z.infer<typeof quickSuggestionSchema>;
