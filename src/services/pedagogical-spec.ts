import { z } from "zod";

/* ============================================================
 * Pedagogical Specification Engine
 *
 * لكل نوع وثيقة مواصفة بيداغوجية قبل أن يبدأ AI في الكتابة:
 * البنية، القيود، توزيع النقاط، مستويات بلوم، التحقق.
 *
 * الوثيقة لا تحدد بنيتها بعد الكتابة — بل قبلها.
 * ============================================================ */

import { teacherContextSchema, provenanceSchema, type TeacherContext } from "./teacher-context";

/* ═══════════════ نموذج الوثيقة الموحد ═══════════════ */

export const documentTypes = [
  "lesson_plan",
  "active_learning_strategy",
  "activity",
  "mind_map",
  "assessment",
  "formative",
  "exam",
  "semester_exam",
  "answer_key",
  "diagnostic",
  "remediation",
  "learning_situation",
  "integration_situation",
  "strategy_kit",
] as const;
export type DocumentType = (typeof documentTypes)[number];

export const pedagogicalDocumentSchema = z.object({
  documentType: z.enum(documentTypes),
  title: z.string().min(3),
  teacherContext: teacherContextSchema.partial().optional(),
  provenance: provenanceSchema.optional(),

  /* البنية البيداغوجية */
  competency: z.string().optional(),
  objectives: z.array(z.string()).default([]),
  durationMin: z.number().min(10).max(240).optional(),

  /* المحتوى (يختلف حسب النوع — يُوسع في الأنواع الفرعية) */
  content: z.unknown(),

  /* التحقق */
  validation: z
    .object({
      passed: z.boolean(),
      score: z.number().min(0).max(100),
      issues: z.array(z.string()).default([]),
      suggestions: z.array(z.string()).default([]),
      bloomDistribution: z.record(z.string(), z.number()).optional(),
    })
    .optional(),
});
export type PedagogicalDocument = z.infer<typeof pedagogicalDocumentSchema>;

/* ═══════════════ مواصفات الوثائق ═══════════════ */

export interface DocumentSpec {
  type: DocumentType;
  label: string;
  description: string;
  /* القيود البيداغوجية — تُحقن في الموجّه */
  constraints: string[];
  /* توزيع النقاط (للتقويمات) */
  pointsTotal?: number;
  /* نسبة بلوم المستهدفة */
  bloomTarget?: { lower: number; higher: number };
  /* حقول مطلوبة */
  requiredFields: string[];
  /* عناصر التحقق */
  validationRules: string[];
  /* القالب يتغير حسب المادة؟ */
  subjectSpecific: boolean;
}

export const DOCUMENT_SPECS: Record<DocumentType, DocumentSpec> = {
  lesson_plan: {
    type: "lesson_plan",
    label: "مذكرة درس",
    description: "وثيقة تخطيط كاملة وفق البنية الرسمية للمذكرات الجزائرية",
    constraints: [
      "الوضعية الانطلاقية من المذكرة المرجعية حصرًا (لا تختلقها)",
      "التعليمات بسندها ومراجع صفحات الكتاب",
      "المراحل بتوقيتاتها مطابقة لمدة الحصة",
      "الكفاءة من المخطط السنوي الرسمي",
      "القالب يتغير حسب المادة (تاريخ≠جغرافيا≠مدنية)",
    ],
    requiredFields: ["competency", "objectives", "entrySituation", "instructions", "phases"],
    validationRules: [
      "مجموع أزمنة المراحل = مدة الحصة",
      "الوضعية الانطلاقية ≥ 40 حرفًا",
      "≥ 2 تعليمات بسندات",
      "الكفاءة من مصدر رسمي أو موسومة بـ«تحتاج مراجعة»",
    ],
    subjectSpecific: true,
  },
  active_learning_strategy: {
    type: "active_learning_strategy",
    label: "استراتيجية تعلم نشط",
    description: "استراتيجية مرتبطة بهدف التعلم والوضعية التعليمية",
    constraints: [
      "الاستراتيجية مرتبطة بنوع الوضعية (معرفية/منهجية/قيمية)",
      "خطوات التنفيذ قابلة للتنفيذ في الزمن المحدد",
      "دور الأستاذ ودور المتعلم واضحان ومختلفان",
      "التقويم جزء من الاستراتيجية لا إضافة منفصلة",
    ],
    requiredFields: ["name", "steps", "teacherRole", "learnerRole", "assessment"],
    validationRules: [
      "≥ 3 خطوات تنفيذ",
      "دور الأستاذ ≠ دور المتعلم",
      "الزمن المقدر ≤ مدة الحصة",
    ],
    subjectSpecific: true,
  },
  mind_map: {
    type: "mind_map",
    label: "خريطة ذهنية",
    description: "بنية مفاهيمية هرمية قابلة للتحويل البصري",
    constraints: [
      "عقد قصيرة (≤ 6 كلمات) لا فقرات",
      "بنية هرمية: مركز → محاور → مفاهيم → أمثلة",
      "مناسبة للمستوى",
      "علاقات وتسلسل عند الحاجة",
    ],
    requiredFields: ["centralIdea", "branches"],
    validationRules: [
      "مركز واحد",
      "≥ 3 محاور",
      "كل عقدة ≤ 6 كلمات",
    ],
    subjectSpecific: true,
  },
  assessment: {
    type: "assessment",
    label: "تقويم",
    description: "تقويم عام قابل للتخصيص حسب النوع",
    constraints: [
      "مجموع النقاط محدد ومعلن",
      "كل سؤال له جواب",
      "أنواع أسئلة متنوعة",
    ],
    requiredFields: ["questions", "totalPoints"],
    validationRules: ["مجموع النقاط صحيح", "كل سؤال له جواب"],
    subjectSpecific: true,
  },
  formative: {
    type: "formative",
    label: "تقويم تكويني",
    description: "تقويم قصير أثناء التعلم",
    constraints: [
      "أسئلة مباشرة ومتنوعة",
      "لا وضعية إدماجية",
      "المجموع = 20 نقطة",
    ],
    pointsTotal: 20,
    bloomTarget: { lower: 0.7, higher: 0.3 },
    requiredFields: ["questions", "totalPoints"],
    validationRules: [
      "مجموع النقاط = 20",
      "≥ 3 أسئلة",
      "كل سؤال له جواب",
    ],
    subjectSpecific: true,
  },
  exam: {
    type: "exam",
    label: "الفرض الكتابي",
    description: "فرض يسبق التقويم التحصيلي بأسبوع أو أسبوعين",
    constraints: [
      "المستويات 1-3: أسئلة مباشرة فقط — لا وضعية إدماجية",
      "4AM فقط: يمكن وضعية إدماجية واحدة (تدريب BEM)",
      "أقصر وأبسط من التقويم التحصيلي",
    ],
    pointsTotal: 20,
    bloomTarget: { lower: 0.6, higher: 0.4 },
    requiredFields: ["questions", "totalPoints"],
    validationRules: [
      "مجموع النقاط = 20",
      "المستويات 1-3: لا سؤال type=integration",
      "كل سؤال له جواب",
      "لا سؤال خارج الدرس",
    ],
    subjectSpecific: true,
  },
  semester_exam: {
    type: "semester_exam",
    label: "التقويم التحصيلي",
    description: "تقويم شامل بنهاية الفصل بالبنية الرسمية",
    constraints: [
      "الجزء الأول: وضعيات بسيطة متدرجة",
      "الجزء الثاني: وضعية إدماجية (السياق + السندات + التعليمة)",
      "التوزيع حسب دليل 2018 (4AM: تاريخ 13 + جغرافيا 7)",
      "ترتيب: كل وضعيات التاريخ ثم كل وضعيات الجغرافيا",
    ],
    pointsTotal: 20,
    bloomTarget: { lower: 0.6, higher: 0.4 },
    requiredFields: ["questions", "totalPoints", "part1", "part2"],
    validationRules: [
      "مجموع النقاط = 20",
      "وضعية إدماجية واحدة على الأقل لكل مادة",
      "الوضعية الإدماجية لها سياق وسندات وتعليمة",
      "كل سؤال له جواب",
    ],
    subjectSpecific: true,
  },
  diagnostic: {
    type: "diagnostic",
    label: "تشخيص",
    description: "من النتيجة إلى المهارة غير المتحكم فيها ونوع الخطأ",
    constraints: [
      "لا يكتفي بـ«التلميذ ضعيف» — يحدد المهارة والخطأ",
      "يربط بنشاط علاجي محدد",
      "يقترح تقويمًا قصيرًا للتحقق",
    ],
    requiredFields: ["competency", "skill", "errorPattern", "remediation", "reassessment"],
    validationRules: [
      "مهارة محددة (لا عامة)",
      "نشاط علاجي ≠ إعادة شرح بنفس الطريقة",
    ],
    subjectSpecific: true,
  },
  remediation: {
    type: "remediation",
    label: "معالجة",
    description: "نشاط علاجي مختلف عن الشرح الأصلي",
    constraints: [
      "يغير نوع النشاط/الوسيلة/التدرج حسب نوع التعثر",
      "تعثر قراءة خريطة ≠ تعثر فهم مفهوم ≠ تعثر تحليل وثيقة",
      "ينتهي بتقويم قصير للتحقق",
    ],
    requiredFields: ["targetSkill", "activityType", "steps", "verification"],
    validationRules: [
      "نشاط مختلف عن الشرح الأصلي",
      "تقويم قصير في النهاية",
    ],
    subjectSpecific: true,
  },
  learning_situation: {
    type: "learning_situation",
    label: "وضعية تعليمية تعلمية",
    description: "وضعية-مشكلة ذات معنى مرتبطة بالدرس",
    constraints: [
      "ذات معنى من واقع المتعلم",
      "مرتبطة بالدرس تحديدًا",
      "قابلة للإنجاز في الزمن",
      "تنتهي بطلب مساعدة أو حل مشكل",
      "ليست قصة طويلة بلا وظيفة تعليمية",
    ],
    requiredFields: ["context", "problem", "instruction", "expectedOutput"],
    validationRules: [
      "السياق ≤ 5 أسطر",
      "التعليمة بفعل إجرائي",
      "الإنتاج المنتظر محدد",
    ],
    subjectSpecific: true,
  },
  integration_situation: {
    type: "integration_situation",
    label: "وضعية إدماجية",
    description: "وضعية تركّب مفاهيم من وضعيات متعددة",
    constraints: [
      "السياق + السند 1 + السند 2 + التعليمة",
      "كل سند له مصدر",
      "التعليمة تحدد عدد الأسطر",
      "تركيب من وضعيات متعددة لا وضعية واحدة",
    ],
    requiredFields: ["context", "sources", "instruction", "answerKey"],
    validationRules: [
      "≥ 2 سندات بمصادر",
      "التعليمة بفعل إجرائي وعدد أسطر",
      "جواب نموذجي بشبكة تقويم",
    ],
    subjectSpecific: true,
  },
  strategy_kit: {
    type: "strategy_kit",
    label: "عدة استراتيجية",
    description: "مواد طباعية كاملة للاستراتيجية",
    constraints: [
      "بطاقات من مذكرة الوضعية",
      "ورقة عمل بتمارين من المذكرة",
      "سلم تصحيح",
      "ملصق سبورة",
    ],
    requiredFields: ["board", "studentCards", "worksheet", "answerKey"],
    validationRules: [
      "≥ 2 بطاقات",
      "≥ 3 تمارين",
      "سلم يغطي كل التمارين",
    ],
    subjectSpecific: true,
  },
  activity: {
    type: "activity",
    label: "نشاط",
    description: "نشاط مرتبط بالدرس والمستوى والكفاءة",
    constraints: [
      "مرتبط بالدرس تحديدًا (لا عام)",
      "له هدف وسندات وتعليمات",
      "إنتاج متعلم محدد",
      "معايير نجاح",
    ],
    requiredFields: ["objective", "instructions", "expectedOutput", "successCriteria"],
    validationRules: [
      "الهدف مرتبط بالكفاءة",
      "التعليمات قابلة للتنفيذ",
    ],
    subjectSpecific: true,
  },
  answer_key: {
    type: "answer_key",
    label: "تصحيح نموذجي",
    description: "إجابات + سلم تنقيط + أخطاء شائعة",
    constraints: [
      "متوافق مع الاختبار المولد",
      "عناصر إجابة + توزيع نقاط",
      "قبول الإجابات المكافئة",
      "أخطاء شائعة",
    ],
    requiredFields: ["answers", "scoringRubric", "commonErrors"],
    validationRules: [
      "مجموع سلم التنقيط = مجموع نقاط الاختبار",
      "كل سؤال له إجابة",
    ],
    subjectSpecific: true,
  },
};

/* ═══════════════ محرك التحقق ═══════════════ */

export interface ValidationResult {
  passed: boolean;
  score: number;
  issues: string[];
  suggestions: string[];
  bloomDistribution?: Record<string, number>;
}

/** التحقق من التقويم: مجموع النقاط، البنية، البلوم */
export function validateAssessment(
  content: { questions: { points: number; type: string; bloom?: string; answer?: string }[]; totalPoints?: number },
  spec: DocumentSpec,
): ValidationResult {
  const issues: string[] = [];
  const suggestions: string[] = [];
  let score = 100;

  const qs = content.questions ?? [];
  const sum = qs.reduce((n, q) => n + (q.points ?? 0), 0);

  /* مجموع النقاط */
  if (spec.pointsTotal && sum !== spec.pointsTotal) {
    issues.push(`مجموع النقاط ${sum} ≠ ${spec.pointsTotal} المطلوبة`);
    score -= 20;
  }
  if (content.totalPoints && content.totalPoints !== sum) {
    issues.push(`النقاط المعلنة (${content.totalPoints}) ≠ مجموع الأسئلة (${sum})`);
    score -= 10;
  }

  /* كل سؤال له جواب */
  const noAnswer = qs.filter((q) => !q.answer || q.answer.trim().length < 2);
  if (noAnswer.length > 0) {
    issues.push(`${noAnswer.length} سؤال بلا جواب`);
    score -= noAnswer.length * 5;
  }

  /* عدد الأسئلة */
  if (qs.length < 3) {
    issues.push("أقل من 3 أسئلة");
    score -= 15;
  }

  /* توزيع بلوم */
  const bloomCount: Record<string, number> = {};
  for (const q of qs) {
    const b = q.bloom ?? "understand";
    bloomCount[b] = (bloomCount[b] ?? 0) + 1;
  }

  /* وضعية إدماجية للمستويات 1-3 */
  if (spec.type === "exam") {
    const integration = qs.filter((q) => q.type === "integration");
    /* يتحقق المتصل من المستوى — هنا نفترض أن الموجّه منعها للمستويات 1-3 */
    if (integration.length > 1) {
      issues.push("أكثر من وضعية إدماجية في الفرض (المسموح: واحدة للسنة الرابعة فقط)");
      score -= 10;
    }
  }

  if (spec.type === "semester_exam") {
    const integration = qs.filter((q) => q.type === "integration");
    if (integration.length === 0) {
      issues.push("لا وضعية إدماجية في التقويم التحصيلي");
      score -= 25;
    }
  }

  if (issues.length === 0) {
    suggestions.push("الوثيقة مطابقة للمواصفات البيداغوجية");
  }

  return {
    passed: issues.length === 0,
    score: Math.max(0, score),
    issues,
    suggestions,
    bloomDistribution: bloomCount,
  };
}

/** التحقق من المذكرة */
export function validateLessonPlanDoc(
  content: {
    phases?: { durationMin: number }[];
    dailyMemo?: { entrySituation?: string; instructions?: { sources?: string; knowledge?: string }[] };
  },
  durationMin: number,
): ValidationResult {
  const issues: string[] = [];
  const suggestions: string[] = [];
  let score = 100;

  const phases = content.phases ?? [];
  const phaseSum = phases.reduce((n, p) => n + (p.durationMin ?? 0), 0);
  if (phases.length > 0 && Math.abs(phaseSum - durationMin) > 5) {
    issues.push(`مجموع أزمنة المراحل (${phaseSum}د) ≠ مدة الحصة (${durationMin}د)`);
    score -= 15;
  }

  const entry = content.dailyMemo?.entrySituation ?? "";
  if (entry.length < 40) {
    issues.push("الوضعية الانطلاقية قصيرة جدًا (أقل من 40 حرفًا)");
    score -= 15;
  }

  const insts = content.dailyMemo?.instructions ?? [];
  if (insts.length < 2) {
    issues.push("أقل من تعليمتين");
    score -= 15;
  }
  const withSources = insts.filter((i) => (i.sources ?? "").trim().length > 0).length;
  if (insts.length > 0 && withSources < Math.ceil(insts.length / 2)) {
    issues.push(`معظم التعليمات بلا سندات (${withSources}/${insts.length})`);
    score -= 10;
  }

  if (issues.length === 0) suggestions.push("المذكرة مطابقة للبنية الرسمية");

  return { passed: issues.length === 0, score: Math.max(0, score), issues, suggestions };
}

/**
 * حقن المواصفة البيداغوجية في موجّه AI.
 */
export function specPromptSection(spec: DocumentSpec, ctx?: TeacherContext): string {
  const lines: string[] = [
    `\n## ═══ مواصفة بيداغوجية: ${spec.label} ═══`,
    `الغرض: ${spec.description}`,
    "",
    "### قيود إلزامية:",
    ...spec.constraints.map((c, i) => `${i + 1}. ${c}`),
    "",
    "### عناصر التحقق (تُفحص قبل العرض):",
    ...spec.validationRules.map((r) => `- ${r}`),
  ];
  if (spec.bloomTarget) {
    lines.push(
      "",
      `### توزيع بلوم المستهدف: ${Math.round(spec.bloomTarget.lower * 100)}% مستويات دنيا / ${Math.round(spec.bloomTarget.higher * 100)}% مستويات عليا`,
    );
  }
  if (spec.pointsTotal) {
    lines.push(`### مجموع النقاط: ${spec.pointsTotal} بالضبط`);
  }
  if (spec.subjectSpecific && ctx) {
    lines.push("", `### تكييف حسب المادة (${ctx.subject}):`, spec.constraints.length > 0 ? "القالب والأنشطة تتغير حسب طبيعة المادة — لا تستعمل نفس القالب لكل المواد." : "");
  }
  return lines.join("\n") + "\n";
}
