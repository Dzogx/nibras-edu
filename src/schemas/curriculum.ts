import { z } from "zod";

/**
 * Bloom levels — متوافقة مع assessment-rules.ts
 * القيم الستة المعتمدة في المنهاج الجزائري
 */
export const BLOOM_LEVELS = [
  "remember",
  "understand",
  "apply",
  "analyze",
  "evaluate",
  "create",
] as const;

export const bloomLevelSchema = z.enum(BLOOM_LEVELS);

export type BloomLevel = z.infer<typeof bloomLevelSchema>;

/**
 * عنصر تعلم مع Bloom tag
 */
export const bloomTaggedElementSchema = z.object({
  element: z.string().min(1),
  bloom: bloomLevelSchema,
});

export type BloomTaggedElement = z.infer<typeof bloomTaggedElementSchema>;

/**
 * السندات — كلها optional
 */
export const supportsSchema = z
  .object({
    texts: z.array(z.string()).optional(),
    images: z.array(z.string()).optional(),
    maps: z.array(z.string()).optional(),
    tables: z.array(z.string()).optional(),
    other: z.array(z.string()).optional(),
  })
  .strict();

export type Supports = z.infer<typeof supportsSchema>;

/**
 * التعليمة الواحدة — صيغتان مقبولتان (توافق رجعي كامل):
 *   1) نص بسيط: "استنتج أهداف الحصار البحري."      ← صيغة PR-2
 *   2) كائن: { text, supports, knowledge }            ← صيغة PR-4
 *      فيها يملأ supports/knowledge عمودي «السندات» و«المضامين المعرفية»
 *      في الجدول المطبوع بدل علامة «—».
 */
export const instructionItemSchema = z.union([
  z.string().min(1),
  z
    .object({
      text: z.string().min(1),
      supports: z.string().optional(),
      knowledge: z.string().optional(),
    })
    .strict(),
]);

export type InstructionItem = z.infer<typeof instructionItemSchema>;

/**
 * التعليمات — كلها optional
 */
export const instructionsSchema = z
  .object({
    first: instructionItemSchema.optional(),
    second: instructionItemSchema.optional(),
    third: instructionItemSchema.optional(),
    fourth: instructionItemSchema.optional(),
    fifth: instructionItemSchema.optional(),
  })
  .strict();

export type Instructions = z.infer<typeof instructionsSchema>;

/**
 * الوضعية المشكلة (الأم والجزئية)
 */
export const problemSituationSchema = z.object({
  global: z.string().min(1),
  partial: z.string().min(1),
});

export type ProblemSituation = z.infer<typeof problemSituationSchema>;

/**
 * الوضعية الموسعة — backward-compatible
 *
 * 13 حقلًا إلزاميًا = مطابقة للـ curriculum-map.json الحالي.
 * الحقول الجديدة = كلها optional.
 *
 * ⚠️ لا تُحوّل أي حقل من optional إلى required.
 */
export const situationExtendedSchema = z
  .object({
    // ─── إلزامية (موجودة في 144 وضعية) ───
    situationNumber: z.number().int().positive(),
    situationTitle: z.string().min(1),
    isIntegration: z.boolean(),
    duration: z.string().min(1),
    competency: z.string(),
    compositeCompetency: z.string(),
    resources: z.array(z.string()),
    learningElements: z.array(z.string()),
    sources: z.array(z.string()),
    activity: z.string(),
    relation: z.string(),
    sourceRef: z.string(),
    verifiedFrom: z.string(),

    // ─── اختيارية جديدة ───
    problemSituation: problemSituationSchema.optional(),
    supports: supportsSchema.optional(),
    instructions: instructionsSchema.optional(),
    product: z.string().optional(),
    partialIntegration: z.string().optional(),
    concepts: z.array(z.string()).optional(),
    values: z.array(z.string()).optional(),
    bloomTags: z.array(bloomTaggedElementSchema).optional(),
  })
  .strict();

export type SituationExtended = z.infer<typeof situationExtendedSchema>;

/* ============================================================
 * أسماء الحقول — مصدر حقيقة واحد (تستورده الأدوات وفحوص السلامة)
 * ============================================================ */

/** الحقول الرسمية الثلاث عشرة — لا تُمسّ إلا بإقرار صريح موثّق */
export const SITUATION_OFFICIAL_FIELDS = [
  "situationNumber",
  "situationTitle",
  "isIntegration",
  "duration",
  "competency",
  "compositeCompetency",
  "resources",
  "learningElements",
  "sources",
  "activity",
  "relation",
  "sourceRef",
  "verifiedFrom",
] as const;

/** حقول الإثراء الثمانية (قاعدة المعرفة) — كلها اختيارية */
export const SITUATION_ENRICHMENT_FIELDS = [
  "problemSituation",
  "supports",
  "instructions",
  "product",
  "partialIntegration",
  "concepts",
  "values",
  "bloomTags",
] as const;

/** كل ما يجوز أن يظهر في وضعية — أي اسم خارجه يعني انحرافًا عن المخطط */
export const ENRICHABLE_OR_OFFICIAL_FIELDS: readonly string[] = [
  ...SITUATION_OFFICIAL_FIELDS,
  ...SITUATION_ENRICHMENT_FIELDS,
];

/**
 * الوحدة الموسعة
 */
export const unitExtendedSchema = z.object({
  unitNumber: z.number().int().positive(),
  unitTitle: z.string().min(1),
  unitDuration: z.string().optional(),
  situations: z.array(situationExtendedSchema),
});

export type UnitExtended = z.infer<typeof unitExtendedSchema>;

/**
 * المادة الموسعة
 */
export const subjectExtendedSchema = z.object({
  units: z.array(unitExtendedSchema),
});

export type SubjectExtended = z.infer<typeof subjectExtendedSchema>;

/**
 * السنة الموسعة — المواد الثلاث إلزامية
 */
export const yearExtendedSchema = z.object({
  "التاريخ": subjectExtendedSchema,
  "الجغرافيا": subjectExtendedSchema,
  "التربية المدنية": subjectExtendedSchema,
});

export type YearExtended = z.infer<typeof yearExtendedSchema>;

/**
 * الخريطة الكاملة — 4 سنوات إلزامية
 */
export const curriculumMapExtendedSchema = z.object({
  "السنة الأولى متوسط": yearExtendedSchema,
  "السنة الثانية متوسط": yearExtendedSchema,
  "السنة الثالثة متوسط": yearExtendedSchema,
  "السنة الرابعة متوسط": yearExtendedSchema,
});

export type CurriculumMapExtended = z.infer<typeof curriculumMapExtendedSchema>;
