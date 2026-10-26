import type { DocumentType } from "@/services/pedagogical-spec";
import type { PedagogicalAnchor } from "@/services/generator-pipeline";
import type { BloomLevel } from "@/schemas/common";

/* ============================================================
 * Nibras Pedagogical Benchmark — المهام المرجعية الثابتة (P2.2)
 * BENCHMARK_VERSION ثابت — أي تعديل على الحالات يستلزم إصدارًا جديدًا
 * لتبقى النتائج قابلة للمقارنة عبر الزمن.
 *
 * المبدأ: Ground Truth = قيود قابلة للتحقق حتميًا (بنية، نقاط، زمن،
 * مصدر، بلوم)، لا "إجابات مثالية" تحتاج حكمًا ذاتيًا.
 *
 * 20 حالة: 14 توليدًا سليمًا + 6 حقن أعطال (bad → detected)
 * ============================================================ */

/**
 * v1: كشف P2.2 فجوتين (إدماج 1-3AM + سؤال خارج الدرس) — false negatives.
 * v2: أُغلقت الفجوتان في P2.2.1 (قاعدة OUT_OF_LEVEL_INTEGRATION + فحص النطاق
 *      الحتمي).
 * v3: تحديث نتيجة المرجع بعد تشديد توزيع Bloom، ومدد الأنشطة، وربط الوضعية
 *      التعليمية بعنوان الدرس وسياقه؛ أمثلة الـfixtures موافقة لمعايير التحقق الجديدة.
 */
export const BENCHMARK_VERSION = "nibras-pedagogical-bench-v3";

export type BenchSubject = "history" | "geography" | "civics";
export type BenchGrade = "1AM" | "2AM" | "3AM" | "4AM";

export const gradeToLevel: Record<BenchGrade, string> = {
  "1AM": "السنة الأولى متوسط",
  "2AM": "السنة الثانية متوسط",
  "3AM": "السنة الثالثة متوسط",
  "4AM": "السنة الرابعة متوسط",
};

export const subjectName: Record<BenchSubject, string> = {
  history: "التاريخ",
  geography: "الجغرافيا",
  civics: "التربية المدنية",
};

/** أنواع الأعطال المحقونة — كل عطل يجب أن يكتشف */
export type FaultKind =
  | "wrong_points"        /* مجموع نقاط خاطئ */
  | "wrong_duration"      /* مدة خاطئة */
  | "wrong_bloom"         /* وسم بلوم خاطئ */
  | "wrong_level_source"  /* درس بمستوى خاطئ → المصدر يجب ألا يكون confirmed */
  | "integration_below_4am" /* وضعية إدماجية في فرض للمستويات 1-3 */
  | "off_topic";          /* سؤال خارج الدرس */

export interface BenchSeedCorrection {
  studentName: string;
  scores: [number, number, number, number]; /* وجاهة، استعمال، انسجام، إتقان */
}

export interface BenchmarkCase {
  id: string;
  version: string;
  /** المحور البيداغوجي (موضوع الحالة وليس بالضرورة مادة الدرس) */
  topic: string;
  subject: BenchSubject;
  grade: BenchGrade;
  generator: DocumentType | "diagnosis";
  /** السياق — درس رسمي حقيقي من المنهاج (إلا حالات العطل) */
  anchor: PedagogicalAnchor;
  /** خيارات المولد كما تُمرر إنتاجيًا */
  input: Record<string, unknown>;
  expected: {
    /** المخطط المطلوب اجتيازه */
    schema: string;
    /** فحوص حتمية تعيدها الـharness — معرفات ثابتة */
    constraints: string[];
    provenance: {
      matchingStatus: "confirmed" | "probable_needs_review" | "unmatched";
      memoAvailable?: boolean;
    };
    bloomRange?: BloomLevel[];
    points?: number;
    durationMin?: number;
  };
  /** حقن عطل متعمد — المطلوب: pipeline يكتشفه (needsReview أو مصدر صادق) */
  fault?: {
    kind: FaultKind;
    /** ثغرة معروفة إن وُجدت — تُسجل في التقرير ولا تُخفى */
    knownGap?: string;
  };
  /** بذور المستودع (دروس/موارد/تصحيحات) لحالات السلسلة */
  seed?: {
    corrections?: BenchSeedCorrection[];
  };
  tags: string[];
}

/* ═══════════ أسماء المستويات الرسمية ═══════════ */

const L = (g: BenchGrade) => gradeToLevel[g];
const S = (s: BenchSubject) => subjectName[s];

export const BENCHMARK_CASES: BenchmarkCase[] = [
  /* ─────────── التاريخ (5) ─────────── */

  {
    id: "bench-h-exam-4am",
    version: BENCHMARK_VERSION,
    topic: "توليد الفرض الكتابي (تاريخ 4AM)",
    subject: "history",
    grade: "4AM",
    generator: "exam",
    anchor: { level: L("4AM"), subject: S("history"), lessonTitle: "الثورة التحريرية", segment: "التاريخ الوطني" },
    input: { kind: "exam", questionCount: 6, totalPoints: 20, durationMin: 90 },
    expected: {
      schema: "assessmentContentSchema",
      constraints: ["points-total", "answers-present", "integration-max-1-per-subject-4am"],
      provenance: { matchingStatus: "confirmed", memoAvailable: true },
      bloomRange: ["remember", "understand", "apply", "analyze", "synthesize", "evaluate"],
      points: 20,
      durationMin: 90,
    },
    tags: ["history", "exam", "assessment-integrity"],
  },
  {
    id: "bench-h-plan-3am",
    version: BENCHMARK_VERSION,
    topic: "مذكرة درس (تاريخ 3AM) — النهضة الأوروبية",
    subject: "history",
    grade: "3AM",
    generator: "lesson_plan",
    anchor: { level: L("3AM"), subject: S("history"), lessonTitle: "النهضة الأوروبية", segment: "التاريخ العام" },
    input: { durationMin: 55 },
    expected: {
      schema: "lessonPlanContentSchema",
      constraints: ["phases-sum-equals-duration", "entry-situation-min-length", "instructions-with-sources"],
      provenance: { matchingStatus: "confirmed" },
      durationMin: 55,
    },
    tags: ["history", "lesson_plan", "duration-integrity"],
  },
  {
    id: "bench-h-activities-4am",
    version: BENCHMARK_VERSION,
    topic: "أنشطة تحليل وثيقة تاريخية (4AM) — رسالة بولينياك",
    subject: "history",
    grade: "4AM",
    generator: "activity",
    anchor: { level: L("4AM"), subject: S("history"), lessonTitle: "دراسة رسالة بولينياك", segment: "الوثائق التاريخية" },
    input: { count: 4, difficulty: "medium", durationMin: 30, types: ["document_study"] },
    expected: {
      schema: "activitiesContentSchema",
      constraints: ["activities-count", "activities-objectives", "activity-instructions-min-length"],
      provenance: { matchingStatus: "confirmed" },
      bloomRange: ["understand", "apply", "analyze", "evaluate"],
    },
    tags: ["history", "activities", "document-analysis"],
  },
  {
    id: "bench-h-mindmap-2am",
    version: BENCHMARK_VERSION,
    topic: "خريطة ذهنية (تاريخ 2AM) — مظاهر الحضارة الإسلامية",
    subject: "history",
    grade: "2AM",
    generator: "mind_map",
    anchor: { level: L("2AM"), subject: S("history"), lessonTitle: "مظاهر الحضارة الإسلامية", segment: "التاريخ العام" },
    input: {},
    expected: {
      schema: "mindMapContentSchema",
      constraints: ["mindmap-branches-min", "mindmap-nodes-max-words", "mindmap-root-present"],
      provenance: { matchingStatus: "confirmed" },
      bloomRange: ["understand", "analyze"],
    },
    tags: ["history", "mind_map"],
  },
  {
    id: "bench-h-ls-1am",
    version: BENCHMARK_VERSION,
    topic: "وضعية تعليمية تعلمية (تاريخ 1AM) — ممالك شمال إفريقيا",
    subject: "history",
    grade: "1AM",
    generator: "learning_situation",
    anchor: { level: L("1AM"), subject: S("history"), lessonTitle: "المجال الجغرافي للممالك الأمازيغية", segment: "التاريخ الوطني" },
    input: { durationMin: 30 },
    expected: {
      schema: "learningSituationContentSchema",
      constraints: ["ls-context-min-length", "ls-instruction-imperative", "ls-expected-output"],
      provenance: { matchingStatus: "confirmed" },
      durationMin: 30,
    },
    tags: ["history", "learning_situation"],
  },

  /* ─────────── الجغرافيا (5) ─────────── */

  {
    id: "bench-g-sem-1am",
    version: BENCHMARK_VERSION,
    topic: "التقويم التحصيلي (جغرافيا 1AM) — المجال الجغرافي",
    subject: "geography",
    grade: "1AM",
    generator: "semester_exam",
    anchor: { level: L("1AM"), subject: S("geography"), lessonTitle: "المعالم والإحداثيات الجغرافية", segment: "المجال الجغرافي" },
    input: { semester: 1, situations: ["الأرض في الفضاء", "المجموعات الكبرى في العالم", "جغرافية متنوعة بيئات"] },
    expected: {
      schema: "assessmentContentSchema",
      constraints: ["points-total", "answers-present", "integration-present"],
      provenance: { matchingStatus: "confirmed" },
      bloomRange: ["remember", "understand", "apply", "analyze", "synthesize"],
      points: 20,
    },
    tags: ["geography", "semester_exam", "assessment-integrity"],
  },
  {
    id: "bench-g-activities-2am",
    version: BENCHMARK_VERSION,
    topic: "أنشطة دراسة خريطة (جغرافيا 2AM) — قارة آسيا",
    subject: "geography",
    grade: "2AM",
    generator: "activity",
    anchor: { level: L("2AM"), subject: S("geography"), lessonTitle: "الخصائص الطبيعية لقارة آسيا", segment: "المجال الجغرافي" },
    input: { count: 4, difficulty: "medium", durationMin: 30, types: ["map_analysis"] },
    expected: {
      schema: "activitiesContentSchema",
      constraints: ["activities-count", "activities-objectives", "activity-instructions-min-length"],
      provenance: { matchingStatus: "confirmed" },
      bloomRange: ["understand", "apply", "analyze"],
    },
    tags: ["geography", "activities", "map-study"],
  },
  {
    id: "bench-g-mindmap-3am",
    version: BENCHMARK_VERSION,
    topic: "خريطة ذهنية (جغرافيا 3AM) — تهيئة الإقليم",
    subject: "geography",
    grade: "3AM",
    generator: "mind_map",
    anchor: { level: L("3AM"), subject: S("geography"), lessonTitle: "تهيئة الإقليم في البيئة المحيطية", segment: "المجال الجغرافي" },
    input: {},
    expected: {
      schema: "mindMapContentSchema",
      constraints: ["mindmap-branches-min", "mindmap-nodes-max-words", "mindmap-root-present"],
      provenance: { matchingStatus: "confirmed" },
    },
    tags: ["geography", "mind_map"],
  },
  {
    id: "bench-g-formative-4am",
    version: BENCHMARK_VERSION,
    topic: "تقويم تكويني بجدول إحصائي (جغرافيا 4AM) — التنوع الإقليمي",
    subject: "geography",
    grade: "4AM",
    generator: "formative",
    anchor: { level: L("4AM"), subject: S("geography"), lessonTitle: "التنوع والتباين الإقليمي في الجزائر", segment: "المجال الجغرافي" },
    input: { kind: "formative", questionCount: 5, totalPoints: 10, durationMin: 15, types: ["table_analysis", "short"] },
    expected: {
      schema: "assessmentContentSchema",
      constraints: ["points-total", "answers-present", "no-integration-formative"],
      provenance: { matchingStatus: "confirmed" },
      bloomRange: ["remember", "understand", "apply", "analyze"],
      points: 10,
    },
    tags: ["geography", "formative", "statistics-table"],
  },
  {
    id: "bench-g-correction-4am",
    version: BENCHMARK_VERSION,
    topic: "تصحيح بالمعايير (جغرافيا 4AM) — تفسير ظاهرة",
    subject: "geography",
    grade: "4AM",
    generator: "correction",
    anchor: { level: L("4AM"), subject: S("geography"), lessonTitle: "تأثير التنوع المناخي على الغطاء النباتي والشبكة الهيدروغرافية", segment: "المجال الجغرافي" },
    input: { maxPoints: 20, studentAnswer: "المناخ المتوسطي يمتد على الشريط الساحلي شمال الجزائر حيث تقل الأمطار كلما اتجهنا جنوبًا، والغطاء النباتي يتنوع بين الغابات في الشمال والسهوب فالصحراء جنوبًا بسبب تناقص التساقطات." },
    expected: {
      schema: "correctionResultSchema",
      constraints: ["correction-caps", "correction-total-consistent", "correction-feedback-present"],
      provenance: { matchingStatus: "confirmed" },
    },
    tags: ["geography", "correction", "phenomenon-interpretation"],
  },

  /* ─────────── التربية المدنية (4) ─────────── */

  {
    id: "bench-c-card-1am",
    version: BENCHMARK_VERSION,
    topic: "استراتيجية تعلم نشط (مدنية 1AM) — تقبل الآخر",
    subject: "civics",
    grade: "1AM",
    generator: "active_learning_strategy",
    anchor: { level: L("1AM"), subject: S("civics"), lessonTitle: "تقبل الآخر", segment: "الحياة الجماعية" },
    input: { strategy: "cooperative_learning", objective: "أن يتقبل المتعلم اختلاف الآخرين في محيطه المدرسي" },
    expected: {
      schema: "activeCardContentSchema",
      constraints: ["card-steps-min", "card-roles-distinct", "card-assessment-present", "card-steps-sum-duration"],
      provenance: { matchingStatus: "confirmed" },
    },
    tags: ["civics", "active_card", "strategy"],
  },
  {
    id: "bench-c-activities-3am",
    version: BENCHMARK_VERSION,
    topic: "أنشطة تصنيف (مدنية 3AM) — المسؤولية تجاه قضايا المجتمع",
    subject: "civics",
    grade: "3AM",
    generator: "activity",
    anchor: { level: L("3AM"), subject: S("civics"), lessonTitle: "المسؤولية تجاه قضايا المجتمع", segment: "الحياة المدنية" },
    input: { count: 4, difficulty: "medium", durationMin: 30, types: ["table_analysis", "discussion"] },
    expected: {
      schema: "activitiesContentSchema",
      constraints: ["activities-count", "activities-objectives", "activity-instructions-min-length"],
      provenance: { matchingStatus: "confirmed" },
      bloomRange: ["understand", "apply", "analyze", "evaluate"],
    },
    tags: ["civics", "activities", "classification"],
  },
  {
    id: "bench-c-exam-4am",
    version: BENCHMARK_VERSION,
    topic: "فرض بوضعية إدماجية مسموحة (مدنية 4AM) — الصلح والوساطة وأجهزة القضاء",
    subject: "civics",
    grade: "4AM",
    generator: "exam",
    anchor: { level: L("4AM"), subject: S("civics"), lessonTitle: "إدماج كلي: الصلح والوساطة وأجهزة القضاء", segment: "الحياة الجماعية" },
    input: { kind: "exam", questionCount: 5, totalPoints: 20, durationMin: 60 },
    expected: {
      schema: "assessmentContentSchema",
      constraints: ["points-total", "answers-present", "integration-max-1-per-subject-4am"],
      provenance: { matchingStatus: "confirmed" },
      points: 20,
    },
    tags: ["civics", "exam", "integration-allowed-4am"],
  },

  /* ─────────── السلسلة: تصحيح ← تشخيص ← معالجة (1) ─────────── */

  {
    id: "bench-chain-remediation-4am",
    version: BENCHMARK_VERSION,
    topic: "السلسلة الكاملة: تصحيح ← تشخيص ← معالجة (تاريخ 4AM)",
    subject: "history",
    grade: "4AM",
    generator: "remediation",
    anchor: { level: L("4AM"), subject: S("history"), lessonTitle: "الاحتلال الفرنسي ومقاومته", segment: "التاريخ الوطني" },
    input: { maxPoints: 20 },
    expected: {
      schema: "lessonPlanContentSchema",
      constraints: ["phases-sum-equals-duration", "remediation-verification-phase", "diagnosis-weakest-correct"],
      provenance: { matchingStatus: "confirmed" },
      durationMin: 55,
    },
    /* 4 أوراق: الوجاهة الأضعف عمدًا (متوسط 1.5/5) — التشخيص الحتمي يجب أن يجدها */
    seed: {
      corrections: [
        { studentName: "تلميذ 1", scores: [1.5, 3.5, 3, 3] },
        { studentName: "تلميذ 2", scores: [1, 4, 3.5, 3] },
        { studentName: "تلميذ 3", scores: [2, 3, 3, 3.5] },
        { studentName: "تلميذ 4", scores: [1.5, 3.5, 3.5, 3] },
      ],
    },
    tags: ["history", "correction", "diagnosis", "remediation", "chain"],
  },

  /* ─────────── حقن الأعطال (6) — الهدف: bad → detected ─────────── */

  {
    id: "bench-f-points-4am",
    version: BENCHMARK_VERSION,
    topic: "عطل محقون: مجموع نقاط خاطئ (فرض تاريخ 4AM)",
    subject: "history",
    grade: "4AM",
    generator: "exam",
    anchor: { level: L("4AM"), subject: S("history"), lessonTitle: "الثورة التحريرية", segment: "التاريخ الوطني" },
    input: { kind: "exam", questionCount: 6, totalPoints: 20, durationMin: 90, fault: "tamper-points" },
    expected: {
      schema: "assessmentContentSchema",
      /* الـharness يتحقق استقلالًا من النقاط أيضًا — دليل مزدوج على العطل */
      constraints: ["fault-detected-needs-review", "points-total"],
      provenance: { matchingStatus: "confirmed", memoAvailable: true },
      points: 20,
    },
    fault: { kind: "wrong_points" },
    tags: ["failure-injection", "assessment-integrity"],
  },
  {
    id: "bench-f-duration-3am",
    version: BENCHMARK_VERSION,
    topic: "عطل محقون: أزمنة مراحل لا تساوي مدة الحصة (مذكرة 3AM)",
    subject: "history",
    grade: "3AM",
    generator: "lesson_plan",
    anchor: { level: L("3AM"), subject: S("history"), lessonTitle: "النهضة الأوروبية", segment: "التاريخ العام" },
    input: { durationMin: 55, fault: "tamper-duration" },
    expected: {
      schema: "lessonPlanContentSchema",
      constraints: ["fault-detected-needs-review"],
      provenance: { matchingStatus: "confirmed" },
      durationMin: 55,
    },
    fault: { kind: "wrong_duration" },
    tags: ["failure-injection", "duration-integrity"],
  },
  {
    id: "bench-f-bloom-2am",
    version: BENCHMARK_VERSION,
    topic: "عطل محقون: وسم بلوم خاطئ (تكويني جغرافيا 2AM)",
    subject: "geography",
    grade: "2AM",
    generator: "formative",
    anchor: { level: L("2AM"), subject: S("geography"), lessonTitle: "التنوع والتباين الجغرافيين في قارة آسيا", segment: "المجال الجغرافي" },
    input: { kind: "formative", questionCount: 5, totalPoints: 10, durationMin: 15, fault: "tamper-bloom" },
    expected: {
      schema: "assessmentContentSchema",
      constraints: ["fault-detected-needs-review"],
      provenance: { matchingStatus: "confirmed" },
      points: 10,
    },
    fault: { kind: "wrong_bloom" },
    tags: ["failure-injection", "bloom-consistency"],
  },
  {
    id: "bench-f-source-level-1am",
    version: BENCHMARK_VERSION,
    topic: "عطل محقون: درس 4AM بمستوى 1AM — المصدر يجب ألا يكون confirmed",
    subject: "history",
    grade: "1AM",
    generator: "exam",
    anchor: { level: L("1AM"), subject: S("history"), lessonTitle: "الثورة التحريرية", segment: "التاريخ الوطني" },
    input: { kind: "exam", questionCount: 5, totalPoints: 20, durationMin: 60 },
    expected: {
      schema: "assessmentContentSchema",
      constraints: ["fault-detected-provenance-unmatched", "fault-detected-context-warning"],
      provenance: { matchingStatus: "unmatched" },
      points: 20,
    },
    fault: { kind: "wrong_level_source" },
    tags: ["failure-injection", "provenance-integrity"],
  },
  {
    id: "bench-f-integration-1am",
    version: BENCHMARK_VERSION,
    topic: "عطل محقون: وضعية إدماجية في فرض 1AM (غير مسموحة)",
    subject: "history",
    grade: "1AM",
    generator: "exam",
    anchor: { level: L("1AM"), subject: S("history"), lessonTitle: "المجال الجغرافي للممالك الأمازيغية", segment: "التاريخ الوطني" },
    input: { kind: "exam", questionCount: 5, totalPoints: 20, durationMin: 60, fault: "inject-integration" },
    expected: {
      schema: "assessmentContentSchema",
      /* القاعدة الرسمية: لا وضعية إدماجية للمستويات 1-3 في الفرض.
         P2.2.1: أضيف فحص حتمي (OUT_OF_LEVEL_INTEGRATION عبر ValidationExtra.level) */
      constraints: ["no-integration-below-4am", "fault-detected-needs-review"],
      provenance: { matchingStatus: "confirmed" },
      points: 20,
    },
    fault: {
      kind: "integration_below_4am",
      /* أُغلقت في P2.2.1 — كانت فجوة P2.2 (false negative) */
      knownGap: "أُغلقت في P2.2.1: قاعدة OUT_OF_LEVEL_INTEGRATION الحتمية",
    },
    tags: ["failure-injection", "level-policy"],
  },
  {
    id: "bench-f-offtopic-4am",
    version: BENCHMARK_VERSION,
    topic: "عطل محقون: سؤال خارج الدرس (فرض الثورة التحريرية)",
    subject: "history",
    grade: "4AM",
    generator: "exam",
    anchor: { level: L("4AM"), subject: S("history"), lessonTitle: "الثورة التحريرية", segment: "التاريخ الوطني" },
    input: { kind: "exam", questionCount: 6, totalPoints: 20, durationMin: 90, fault: "inject-offtopic" },
    expected: {
      schema: "assessmentContentSchema",
      /* P2.2.1: فحص النطاق الحتمي (scope-checker) يكتشف الأسئلة خارج الدرس */
      constraints: ["on-topic-questions", "fault-detected-needs-review"],
      provenance: { matchingStatus: "confirmed", memoAvailable: true },
      points: 20,
    },
    fault: {
      kind: "off_topic",
      /* أُغلقت في P2.2.1 — كانت فجوة P2.2 (false negative) */
      knownGap: "أُغلقت في P2.2.1: فحص النطاق الحتمي (scope-checker) بثلاث نتائج in/out/uncertain",
    },
    tags: ["failure-injection", "curriculum-focus"],
  },
];

export const BENCHMARK_CASE_COUNT = BENCHMARK_CASES.length;

/** حالات التوليد السليم (تعمل في الوضع الحي كاملة) */
export const GOOD_CASES = BENCHMARK_CASES.filter((c) => !c.fault);
/** حالات حقن الأعطال (حتمية عبر مزود خاضع — لا معنى لها مع نموذج حي) */
export const FAULT_CASES = BENCHMARK_CASES.filter((c) => Boolean(c.fault));
