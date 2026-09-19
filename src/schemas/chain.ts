import { z } from "zod";
import { provenanceSchema } from "./provenance";

/* ============================================================
 * سياق التسلسل بين المولدات — Structured Chain Context
 *
 * ليس مجرد معاملات URL: كائن مهيكل يُبنى ويُتحقق منه على الخادم
 * من الوثيقة المصدر نفسها، ويُعاد بناؤه كلما عدّل الأستاذ
 * المستوى/المادة/الدرس — فلا يبقى سياق قديم.
 *
 * المسار: الوثيقة المصدر ← resolveChainContext ← المولد التالي
 * (الذي يمر حتميًا عبر عقد التوليد الموحد بدوره).
 * ============================================================ */

/** الأهداف المسلسلة المدعومة (أزرار سياقية لمولدات موجودة فعلًا) */
export const chainTargets = [
  /** بطاقة استراتيجية التعلم النشط */
  "active_card",
  /** أنشطة */
  "activities",
  /** تقويم (تكويني / فرض) */
  "assessment",
  /** خريطة ذهنية */
  "mind_map",
  /** وضعية تعليمية تعلمية */
  "learning_situation",
  /** تصحيح ورقة تلميذ */
  "correction",
  /** تحليل النتائج (ذاكرة القسم) */
  "results_analysis",
  /** معالجة من التشخيص */
  "remediation",
  /** تقويم تحقق بعد المعالجة */
  "reassessment",
] as const;
export type ChainTarget = (typeof chainTargets)[number];

export const chainTargetLabels: Record<ChainTarget, string> = {
  active_card: "استراتيجية تعلم نشط",
  activities: "نشاط",
  assessment: "تقويم",
  mind_map: "خريطة ذهنية",
  learning_situation: "وضعية تعليمية",
  correction: "تصحيح",
  results_analysis: "تحليل النتائج",
  remediation: "معالجة",
  reassessment: "تقويم تحقق",
};

/** طلب حل السياق — من وثيقة مصدر إلى مولد هدف */
export const chainRequestSchema = z.object({
  /** نوع الوثيقة المصدر (resource type أو results للتشخيص) */
  from: z.string().min(1),
  /** معرف الوثيقة المصدر */
  id: z.string().min(1),
  /** المولد الهدف */
  target: z.enum(chainTargets),
  /** تعديلات الأستاذ — تُعيد بناء السياق لا الاحتفاظ بالقديم */
  overrides: z
    .object({
      level: z.string().optional(),
      subject: z.string().optional(),
      unit: z.string().optional(),
      lessonTitle: z.string().optional(),
    })
    .optional(),
});
export type ChainRequest = z.infer<typeof chainRequestSchema>;

/** خلاصة حالة السياق بعد (إعادة) البناء */
export const contextSnapshotSchema = z.object({
  isOfficialLesson: z.boolean().default(false),
  memoAvailable: z.boolean().default(false),
  segment: z.string().default(""),
  matchingStatus: z.enum(["confirmed", "probable_needs_review", "unmatched"]).default("unmatched"),
  confidence: z.number().min(0).max(1).default(0),
});
export type ContextSnapshot = z.infer<typeof contextSnapshotSchema>;

/** السياق المتسلسل الكامل — يُتحقق منه قبل تمريره لأي مولد */
export const chainContextSchema = z.object({
  target: z.enum(chainTargets),
  /** الأصل */
  source: z.object({
    type: z.string(),
    id: z.string(),
    lessonId: z.string().optional(),
    title: z.string().default(""),
  }),
  /** المرتكز البيداغوجي */
  anchor: z.object({
    level: z.string().min(1, "المستوى مطلوب"),
    subject: z.string().min(1, "المادة مطلوبة"),
    unit: z.string().default(""),
    lessonTitle: z.string().default(""),
  }),
  /** الكفاءة والأهداف والمدة — من الوثيقة المصدر */
  competency: z.string().default(""),
  durationMin: z.number().int().min(15).max(240).optional(),
  objectives: z.array(z.string()).default([]),
  strategy: z.string().optional(),
  /** أضعف معيار (من التصحيحات — مسار المعالجة/التحقق) */
  weakestCriterion: z.string().optional(),
  /** تعبئة مسبقة خاصة بالهدف (questionCount/totalPoints/objective/...) */
  prefill: z.record(z.string(), z.unknown()).default({}),
  /** مصدر الوثيقة الأصل — يرافق السلسلة */
  provenance: provenanceSchema.optional(),
  /** خلاصة TeacherContext وقت الحل — تُقارن عند التعديل */
  contextSnapshot: contextSnapshotSchema,
  /** تحذيرات إعادة البناء (درس غير رسمي، مذكرة غير متاحة...) */
  warnings: z.array(z.string()).default([]),
  issuedAt: z.string(),
});
export type ChainContext = z.infer<typeof chainContextSchema>;

/** ختم السلسلة على الوثيقة المولَّدة — يوثق النسب */
export const chainStampSchema = z.object({
  sourceType: z.string(),
  sourceId: z.string(),
  lessonId: z.string().optional(),
  target: z.string(),
  resolvedAt: z.string(),
  /**
   * P4.3 — سياق إضافي لختم «تقويم التحقق» (من لقطة المعالجة):
   * التقويم المصدر الذي شُخِّصت أوراقه قبل المعالجة، وأضعف معيار
   * وقت إنشاء المعالجة (لا التشخيص الحالي).
   */
  sourceAssessmentId: z.string().min(1).optional(),
  weakestCriterion: z.string().min(1).optional(),
});
export type ChainStamp = z.infer<typeof chainStampSchema>;

/** التحقق من ختم السلسلة القادم من الواجهة قبل طبعه على الوثيقة */
export const chainStampInputSchema = z.object({
  sourceType: z.string().min(1),
  sourceId: z.string().min(1),
  lessonId: z.string().optional(),
  target: z.string().min(1),
  /* P4.3 — نفس الحقول الاختيارية أعلاه */
  sourceAssessmentId: z.string().min(1).optional(),
  weakestCriterion: z.string().min(1).optional(),
});

/** أزرار الانتقال المنطقية لكل نوع وثيقة (تُعرض حيث لها معنى فقط) */
export const CHAIN_ACTIONS: Record<string, { target: ChainTarget; label: string }[]> = {
  lesson_plan: [
    { target: "active_card", label: "استراتيجية" },
    { target: "activities", label: "نشاط" },
    { target: "assessment", label: "تقويم" },
    { target: "mind_map", label: "خريطة ذهنية" },
    { target: "learning_situation", label: "وضعية تعليمية" },
  ],
  assessment: [
    { target: "correction", label: "إنشاء تصحيح" },
    { target: "results_analysis", label: "تحليل النتائج" },
  ],
  remediation: [
    { target: "reassessment", label: "تقويم التحقق" },
  ],
};
