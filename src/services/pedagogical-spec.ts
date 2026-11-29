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
import { verbBloomSpan } from "./verb-taxonomy";
import { compareBloom } from "./bloom-validator";
import { prepareScopeCheck, checkQuestionScope } from "./scope-checker";
import { levelShortFromName } from "./teacher-context";
import { getCombinedExamStructure } from "@/data/assessment-rules";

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
  "correction",
  "challenge",
  "diagnostic",
  "remediation",
  "learning_situation",
  "integration_situation",
  "strategy_kit",
  "rubric",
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
  correction: {
    type: "correction",
    label: "تصحيح بالمعايير",
    description: "تقييم إجابة متعلم بالمعايير الرسمية الأربعة مع اقتراح علامة",
    constraints: [
      "المعايير الأربعة الرسمية: الوجاهة، الاستعمال السليم، الانسجام، الإتقان",
      "كل معيار من سقفه (العلامة الكلية ÷ 4) — لا يتجاوزه",
      "العلامة المقترحة ≤ العلامة الكلية للتقويم",
      "نصف نقطة أدق وحدة تنقيط — والحساب حتمي لا يُترك للنموذج",
      "الحكم النهائي للأستاذ — لغة تربوية مشجعة بلا تجريح",
    ],
    requiredFields: ["relevanceScore", "toolsScore", "coherenceScore", "masteryScore", "totalScore", "feedback"],
    validationRules: [
      "كل معيار ≤ سقفه (الكلية ÷ 4)",
      "المجموع ≤ العلامة الكلية ويساوي مجموع المعايير",
      "درجات بنصف نقطة",
    ],
    subjectSpecific: false,
  },
  challenge: {
    type: "challenge",
    label: "وضعية تحدٍ",
    description: "وضعية أصعب من وضعية الحصة بروح المنافسة — في حدود ما دُرِّس",
    constraints: [
      "أصعب من الوضعية الأصلية لكن من الدرس نفسه — لا مفاهيم خارجية",
      "من واقع التلميذ اليومي",
      "تلميح واحد يوجه ولا يحل",
      "كل سؤال اختيار من متعدد له خيار صحيح واحد محدد",
    ],
    requiredFields: ["title", "situation", "questions"],
    validationRules: [
      "≥ سؤالان",
      "كل MCQ بثلاثة خيارات ومؤشر صحيح",
      "كل سؤال مفتوح بإجابة نموذجية",
    ],
    subjectSpecific: true,
  },
  rubric: {
    type: "rubric",
    label: "شبكة تقييم",
    description: "شبكة مراقبة الوضعية الإدماجية بالمعايير الرسمية ومستويات متدرجة",
    constraints: [
      "المعايير الرسمية الأربعة أولًا وبأسمائها: الملاءمة، الاستعمال السليم، الانسجام، الإتقان",
      "أربعة مستويات متدرجة فعليًا لكل معيار (ممتاز → يحتاج تحسين)",
      "أوصاف قابلة للملاحظة والقياس مرتبطة بالمهمة — لا عبارات عامة",
      "وزن كل معيار معلن",
    ],
    requiredFields: ["criteria", "task"],
    validationRules: [
      "≥ 3 معايير",
      "المستويات الأربعة مكتوبة لكل معيار",
      "أسماء المعايير الرسمية حاضرة",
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
  /** تدقيق بلوم المستقل (P2.1): مقارنة وسم النموذج بالاستدلال الصياغي */
  bloomAudit?: {
    questionIndex: number;
    verdict: "match" | "mismatch" | "uncertain";
    ai: string;
    heuristic: string | null;
    note: string;
  }[];
}

/** التحقق من التقويم: مجموع النقاط، البنية، البلوم، النطاق */
const STRUCTURED_EXAM_TYPES = new Set(["semester_exam", "exam"]);

export function validateAssessment(
  content: { questions: { points: number; type: string; bloom?: string; answer?: string; subject?: string; text?: string; instruction?: string; part?: number; context?: string; sources?: { text?: string }[] }[]; totalPoints?: number; durationMin?: number },
  spec: DocumentSpec,
  extra: ValidationExtra = {},
): ValidationResult {
  const issues: string[] = [];
  const suggestions: string[] = [];
  let score = 100;
  /* تدقيق بلوم المستقل: مقارنة وسم النموذج باستدلال الصياغة —
     التطابق لا يثبت الصحة والتعارض يستحق مراجعة الأستاذ */
  const bloomAudit: NonNullable<ValidationResult["bloomAudit"]> = [];
  let bloomPenalty = 0;
  /* فحص النطاق (P2.2.1): يجهَّز مرة لكل وثيقة — بلا سياق درس لا يعمل */
  const scopeReady = Boolean(extra.lessonTitle && extra.subject && extra.level);
  const scope = scopeReady ? prepareScopeCheck({ level: extra.level!, subject: extra.subject!, lessonTitle: extra.lessonTitle!, segment: extra.segment }) : null;
  let scopePenalty = 0;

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

  /* ═══ تدقيق بلوم المستقل (P2.1-A) ═══ */
  for (const [i, q] of qs.entries()) {
    const text = (q.text ?? "").trim();
    if (!text) continue;
    const instruction = (q.instruction ?? "").trim();
    /* بعض الأسئلة تحفظ السياق/المعطى في text وتفصل الإجراء المطلوب في instruction؛
       بلوم يصف المهمة كاملة، لذلك لا يجوز تجاهل التعليمة المنفصلة. */
    const bloomTask = instruction ? `${text} ${instruction}` : text;
    const cmp = compareBloom(q.bloom ?? "understand", bloomTask, q.type);
    if (cmp.verdict === "match") {
      bloomAudit.push({ questionIndex: i, verdict: "match", ai: q.bloom ?? "understand", heuristic: cmp.heuristic.level, note: cmp.note });
      continue;
    }
    bloomAudit.push({
      questionIndex: i,
      verdict: cmp.verdict,
      ai: q.bloom ?? "understand",
      heuristic: cmp.heuristic.level,
      note: cmp.note,
    });
    /* التحصيلي (وفرض الفصل ذات البنية المركّبة): التجاور تذكّر/فهم نقاش
       أستاذ لا يُطبع مسودة للتلميذ؛ التعارض الواضح يبقى إشارة مراجعة. */
    if (STRUCTURED_EXAM_TYPES.has(spec.type) && cmp.verdict !== "mismatch") continue;
    issues.push(`الوضعية ${i + 1} — بلوم: ${cmp.note}`);
    bloomPenalty += cmp.verdict === "mismatch" ? 6 : 4;
  }
  if (bloomPenalty > 0) score -= Math.min(20, bloomPenalty);

  /* ═══ إغلاق فجوة P2.2 الثانية: فحص النطاق الحتمي لكل وضعية ═══ */
  if (scope && spec.type !== "semester_exam") {
    for (const [i, q] of qs.entries()) {
      const text = (q.text ?? "").trim();
      if (!text) continue;
      /* P3.1: الوضعية الإدماجية محتواها الحقيقي في context/sources/instruction —
         تُفحص كلها (ونص السند document) لا العنوان وحده */
      const integrationFields = (q as { context?: string; instruction?: string; sources?: { text?: string }[] }) ?? {};
      const fullText = [text, integrationFields.context, integrationFields.instruction, ...(integrationFields.sources ?? []).map((x) => x.text)]
        .filter(Boolean)
        .join(" ");
      const scopeResult = checkQuestionScope(
        { text: fullText, document: (q as { document?: string }).document, subject: q.subject },
        scope.ctx,
        scope.pool,
        scope.index,
        scope.cross,
      );
      if (scopeResult.verdict === "in_scope") continue;
      issues.push(
        `الوضعية ${i + 1} — نطاق: ${scopeResult.message} [${scopeResult.code}] (${scopeResult.evidence})`,
      );
      scopePenalty += scopeResult.verdict === "out_of_scope" ? 10 : 5;
    }
    if (scopePenalty > 0) score -= Math.min(25, scopePenalty);
  }

  /* ═══ مبدأ التقويم: السؤال لا يحمل إجابته ═══
     الأشكال المبلغ عنها فقط: «تعريف أ: ب» كامل، أو بيانات بعد نقطتين (أرقام)،
     أو واقعة زمنية معرَّفة («1914-1918: …»). العناوين ذات النقطتين («إدماج كلي:
     الصلح والوساطة…») أسماء وضعيات صحيحة — لا تُمسّ. */
  const ANSWER_IN_QUESTION: RegExp[] = [
    /«\s*تعريف\s+[^»]{0,60}[:：]/,
    /«[^»]{1,40}[:：]\s*\d/,
    /«[^»]{0,30}\d[^»]{0,30}[:：]/,
  ];
  for (const [i, q] of qs.entries()) {
    const visible = `${q.text ?? ""} ${q.instruction ?? ""}`;
    if (ANSWER_IN_QUESTION.some((re) => re.test(visible))) {
      issues.push(
        `الوضعية ${i + 1} — السؤال يحمل إجابته داخله (تعريف أو بيانات بعد نقطتين في الاقتباس)؛ اجعل التعريف في عناصر الإجابة [ANSWER_IN_QUESTION]`,
      );
      score -= 10;
    }
  }

  /* ═══ التصنيف الرسمي للأفعال: فعل التعليمات يوافق مستوى بلوم (فارق ≤2) ═══
     المصدر: «تصنيف المستويات الخاصة بالإتقان» (مادة الاجتماعيات) —
     عرّف/اذكر/سمِّ/حدّد تواريخ → معرفة · فسّر/وضّح/ناقش → فهم ·
     استعمل/وظّف/حوّل → تطبيق · حلّل/صنّف/علّل → تحليل ·
     أنشئ/ابتكر/حرّر/اعتمدًا على → تركيب · قيّم/برّر/انتقد/دقّق → تقويم. */
  for (const [i, q] of qs.entries()) {
    const span = verbBloomSpan(q.instruction || q.text || "", String(q.bloom ?? "understand"));
    if (span.family && !span.ok) {
      issues.push(
        `الوضعية ${i + 1} — ${span.note}؛ لا يوافق تصنيف بلوم المعلن (فارق ${span.gap} مستويات) [VERB_TAXONOMY]`,
      );
      score -= 5;
    }
  }

  /* ═══ F2 (P3.1): [heuristic / plausibility guard — NOT official_rule] ═══
     التصنيف الصريح: هذه العتبات **heuristic استدلالية لاكتشاف التناقضات
     الزمنية الواضحة فقط** — لا تمثل زمنًا تربويًا رسميًا موصى به، ولا
     يستند أي رقم منها إلى PedagogicalSpec أو دليل 2018 (المصادر الرسمية
     تحدد زمن الاختبار الكلي فقط: 90د للمشترك و60د للمدنية).
     تُستخدم حصريًا لرفض المستحيل الواضح (وضعية إدماجية 8 أسطر لا
     تُنجز في أقل من 8 دقائق). لا حد أعلى للمدة ولا أزمنة موصى بها. */
  const declaredDuration = Number(content.durationMin ?? 0);
  if (declaredDuration > 0 && qs.length > 0) {
    const TYPE_MIN_MINUTES: Record<string, number> = {
      mcq: 1, true_false: 1, fill_blank: 1.5, matching: 2, ordering: 2,
      short: 2, analytical: 4, integration: 8,
    };
    const minimalPlausible = qs.reduce((n, q) => n + (TYPE_MIN_MINUTES[q.type] ?? 2), 0);
    if (declaredDuration < minimalPlausible) {
      issues.push(
        `زمن التقويم (${declaredDuration}د) أقل من الحد الأدنى المعقول لمكوناته (${minimalPlausible}د: ${qs.map((q) => `${q.type}≥${TYPE_MIN_MINUTES[q.type] ?? 2}د`).join("، ")}) [TIME_PLAUSIBILITY_GUARD — heuristic لا official_rule]`,
      );
      score -= 15;
    }
  }

  /* وضعية إدماجية في الفرض: واحدة لكل مادة كأقصى حد (الورقة المشتركة
     تاريخ+جغرافيا تسمح بإدماج لكل مادة في السنة الرابعة — كما في نماذج
     الميدان؛ الشاذ إدماجان لمادة واحدة أو إدماج في المستويات 1-3) */
  if (spec.type === "exam") {
    const integration = qs.filter((q) => q.type === "integration");
    const bySubject = new Map<string, number>();
    for (const q of integration) {
      const subj = (q as { subject?: string }).subject ?? "";
      bySubject.set(subj, (bySubject.get(subj) ?? 0) + 1);
    }
    const overPerSubject = [...bySubject.entries()].filter(([, n]) => n > 1);
    if (overPerSubject.length > 0) {
      issues.push(`أكثر من وضعية إدماجية لمادة واحدة في الفرض (${overPerSubject.map(([s, n]) => `${s || "بلا مادة"}: ${n}`).join("، ")})`);
      score -= 10;
    }
    /* ═══ إغلاق فجوة P2.2 الأولى: إدماج في فرض المستويات 1-3 ═══
       المواصفة: أسئلة مباشرة فقط — الإدماج تحضير BEM للسنة الرابعة حصرًا.
       حتمية كاملة: المستوى يمر عبر ValidationExtra (يضيفه العقد من الـanchor). */
    const short = extra.level ? levelShortFromName(extra.level) : "";
    if (["1AM", "2AM", "3AM"].includes(short) && integration.length > 0) {
      issues.push(
        `وضعية إدماجية (${integration.length}) في فرض ${short} — المستويات 1-3 أسئلة مباشرة فقط والإدماج للسنة الرابعة حصرًا [OUT_OF_LEVEL_INTEGRATION]`,
      );
      score -= 25;
    }
  }

  if (spec.type === "semester_exam") {
    const structure = extra.level && extra.subject
      ? getCombinedExamStructure(extra.level, extra.subject)
      : null;
    const integration = qs.filter((q) => q.type === "integration");
    if (integration.length === 0) {
      issues.push("لا وضعية إدماجية في التقويم التحصيلي");
      score -= 25;
    }
    if (extra.sourceAvailability === "titles_only" && integration.some((q) => (q.sources?.length ?? 0) > 0)) {
      issues.push("السندات المولدة غير موثقة: أُعطي النموذج عناوين الوضعيات فقط بلا نصوص مصادر؛ استبدلها بسند حقيقي قبل الاعتماد [UNVERIFIED_GENERATED_SOURCES]");
      score -= 15;
    }
    if (!structure) {
      issues.push("تعذّر التحقق من توزيع التقويم التحصيلي: المستوى أو المادة غائبان");
      score -= 20;
    } else {
      for (const { name, rule } of structure.subjects) {
        const subjectQuestions = qs.filter((q) => q.subject === name);
        if (subjectQuestions.length === 0) {
          issues.push(`لا توجد أسئلة لمادة ${name}`);
          score -= 20;
          continue;
        }
        const subjectTotal = subjectQuestions.reduce((n, q) => n + (Number(q.points) || 0), 0);
        if (Math.abs(subjectTotal - rule.subjectPoints) > 0.01) {
          issues.push(`مجموع ${name} ${subjectTotal}ن ≠ ${rule.subjectPoints}ن الرسمية`);
          score -= 15;
        }
        const simple = subjectQuestions.filter((q) => q.part === 1 && q.type !== "integration");
        const integrations = subjectQuestions.filter((q) => q.part === 2 && q.type === "integration");
        const simpleTotal = simple.reduce((n, q) => n + (Number(q.points) || 0), 0);
        if (Math.abs(simpleTotal - rule.blueprint.part1Points) > 0.01) {
          issues.push(`نقاط الوضعيات البسيطة في ${name} ${simpleTotal}ن ≠ ${rule.blueprint.part1Points}ن`);
          score -= 12;
        }
        if (simple.length < rule.blueprint.part1MinQuestions || simple.length > rule.blueprint.part1MaxQuestions) {
          issues.push(`عدد الوضعيات البسيطة في ${name} (${simple.length}) خارج المجال ${rule.blueprint.part1MinQuestions}-${rule.blueprint.part1MaxQuestions}`);
          score -= 10;
        }
        if (integrations.length !== 1) {
          issues.push(`يجب وضعية إدماج واحدة فقط في ${name}؛ الموجود ${integrations.length}`);
          score -= 15;
        }
        const integrationTotal = integrations.reduce((n, q) => n + (Number(q.points) || 0), 0);
        if (Math.abs(integrationTotal - rule.blueprint.part2Points) > 0.01) {
          issues.push(`نقاط الإدماج في ${name} ${integrationTotal}ن ≠ ${rule.blueprint.part2Points}ن`);
          score -= 12;
        }
      }
      const expectedSubjects = new Set(structure.subjects.map((s) => s.name));
      for (const q of qs) {
        if (!q.subject || !expectedSubjects.has(q.subject)) {
          issues.push(`وضعية بلا مادة صحيحة: ${q.subject || "غير محددة"}`);
          score -= 8;
        }
        if (q.part !== 1 && q.part !== 2) {
          issues.push(`الوضعية «${(q.text ?? "").slice(0, 40)}» بلا جزء محدد (1 بسيط / 2 إدماج)`);
          score -= 5;
        } else if ((q.part === 2) !== (q.type === "integration")) {
          issues.push(`عدم تطابق الجزء والنوع في الوضعية «${(q.text ?? "").slice(0, 40)}»`);
          score -= 8;
        }
        if (q.type === "integration") {
          if ((q.context ?? "").trim().length < 20) issues.push("السياق في الوضعية الإدماجية غائب أو قصير جدًا");
          if (!q.sources?.some((source) => (source.text ?? "").trim().length >= 10)) issues.push("الوضعية الإدماجية بلا سند ذي محتوى");
          if ((q.instruction ?? "").trim().length < 12) issues.push("تعليمة الوضعية الإدماجية غائبة أو غير واضحة");
        }
      }
      if (integration.length !== structure.subjects.length) {
        issues.push(`عدد الوضعيات الإدماجية ${integration.length} ≠ عدد المواد ${structure.subjects.length}`);
        score -= 15;
      }
    }
  }

  /* ── VE-10: تعليمة مفقودة (قياس 2026-11-28) ──────────────────────
     كان فحص التعليمة مقصورًا على الوضعية الإدماجية، فسؤال بسيط نصّه
     معطًى بلا مطلب يمر بلا خصم ويصل score=100. الفحص هنا عام على كل
     أنواع التقويم (لا على semester_exam وحده).
     القاعدة: إمّا تعليمة صريحة، وإمّا أن يكون نص السؤال نفسه صيغة أمر
     (فالطلب فيه). الغيابان معًا ⇒ مراجعة واجبة. */
  {
    const missing = qs.filter((q) => {
      if (q.type === "integration") return false; // مغطّى أعلاه
      const instr = (q.instruction ?? "").trim();
      if (instr.length > 0) return false;
      const text = (q.text ?? "").trim();
      /* بلا نص إطلاقًا = عيب آخر (سؤال فارغ) لا شأن هذه القاعدة به.
         القاعدة تخصّ: نصٌّ يقدّم معطًى ولا يطلب إجراءً. */
      if (text.length === 0) return false;
      /* قد يسبق الفعلَ عنوانُ ترقيم: «الوضعية الأولى:» أو «السؤال 2:»
         أو رقم/رمز. نتجاوز البادئة ثم نفحص أول فعل. */
      const core = text
        .replace(/^(?:\s|[-•*])*/, "")
        .replace(/^(?:الوضعية|السؤال|النشاط|التمرين|المهمة)\s*[^.\n:：]{0,20}[:：]\s*/, "")
        .replace(/^[0-9\u0660-\u0669]+[.):\-]\s*/, "");
      const startsWithVerb = /^(?:\s|[-•])*(?:عرّ?ف|حدّ?د|اذكر|عدّ?د|أرّ?خ|صنّ?ف|قارن|اشرح|فسّ?ر|علّ?ل|وضّ?ح|بيّ?ن|استخرج|استنتج|أكمل|املأ|حلّ?ل|رتب|طابق|احسب|أنجز|حرّر|اكتب|صمّم|اقترح)/.test(core);
      return !startsWithVerb;
    });
    if (missing.length > 0) {
      const nums = missing.map((q) => qs.indexOf(q) + 1).join("، ");
      issues.push(`${missing.length} سؤالًا بلا تعليمة صريحة (الوضعية ${nums}) — السؤال يقدّم معطًى ولا يطلب إجراءً`);
      score -= Math.min(24, missing.length * 8);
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
    bloomAudit,
  };
}

/** التحقق من المذكرة */
export function validateLessonPlanDoc(
  content: {
    phases?: { durationMin: number }[];
    dailyMemo?: { entrySituation?: string; instructions?: { sources?: string; knowledge?: string }[] };
  },
  durationMin: number,
  opts: { singleInstructionExpected?: boolean } = {},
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
  /* قرار الأستاذ المرتقب (بند 6): بطاقات الإدماج الكلي تحمل تعليمة واحدة شاملة
     بحكم تصميم المذكرات الرسمية — عند تفعيل الاستثناء لا تُحتسب قضية «تعليمتين». */
  if (insts.length < 2 && !opts.singleInstructionExpected) {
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

/* ═══════════════ محرك التحقق — بقية أنواع الوثائق ═══════════════ */

/** بطاقة التعلم النشط: خطوات، أدوار، زمن */
export function validateActiveCard(
  content: {
    steps?: { title?: string; description?: string; durationMin?: number }[];
    durationMin?: number;
    teacherInstructions?: string[];
    learnerInstructions?: string[];
    assessment?: string;
  },
): ValidationResult {
  const issues: string[] = [];
  const suggestions: string[] = [];
  let score = 100;

  const steps = content.steps ?? [];
  if (steps.length < 3) {
    issues.push(`خطوات التنفيذ ${steps.length} — المطلوب 3 على الأقل`);
    score -= 15;
  }

  const total = (content.durationMin ?? 30) as number;
  const stepsSum = steps.reduce((n, s) => n + (s.durationMin ?? 0), 0);
  if (steps.length > 0 && stepsSum > 0 && Math.abs(stepsSum - total) > 10) {
    issues.push(`مجموع أزمنة الخطوات (${stepsSum}د) بعيد عن زمن النشاط (${total}د)`);
    score -= 10;
  }

  if ((content.teacherInstructions ?? []).length < 2) {
    issues.push("أقل من تعليمتين للأستاذ");
    score -= 10;
  }
  if ((content.learnerInstructions ?? []).length < 1) {
    issues.push("لا تعليمات للمتعلم");
    score -= 10;
  }
  if ((content.assessment ?? "").trim().length < 5) {
    issues.push("التقويم غائب أو شكلي");
    score -= 10;
  }

  if (issues.length === 0) suggestions.push("البطاقة مطابقة لبنية الاستراتيجية");
  return { passed: issues.length === 0, score: Math.max(0, score), issues, suggestions };
}

/** الخريطة الذهنية: بنية هرمية وعقد قصيرة */
export function validateMindMap(
  content: { root?: string; branches?: { title: string; children: string[] }[] },
): ValidationResult {
  const issues: string[] = [];
  const suggestions: string[] = [];
  let score = 100;

  if (!(content.root ?? "").trim()) {
    issues.push("لا مفهوم مركزي للخريطة");
    score -= 20;
  }

  const branches = content.branches ?? [];
  if (branches.length < 3) {
    issues.push(`عدد المحاور ${branches.length} — المطلوب 3 على الأقل`);
    score -= 15;
  }

  const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
  const longNodes: string[] = [];
  for (const b of branches) {
    if (wordCount(b.title) > 6) longNodes.push(b.title);
    for (const c of b.children) if (wordCount(c) > 6) longNodes.push(c);
  }
  if (longNodes.length > 0) {
    issues.push(`${longNodes.length} عقدة تتجاوز 6 كلمات (مثال: «${longNodes[0]}»)`);
    score -= Math.min(15, longNodes.length * 5);
  }

  const emptyBranches = branches.filter((b) => (b.children ?? []).length === 0).length;
  if (emptyBranches > 0) {
    issues.push(`${emptyBranches} محور بلا أفكار فرعية`);
    score -= Math.min(10, emptyBranches * 5);
  }

  if (issues.length === 0) suggestions.push("الخريطة هرمية بعقد قصيرة");
  return { passed: issues.length === 0, score: Math.max(0, score), issues, suggestions };
}

/** الأنشطة: هدف وتعليمات قابلة للتوزيع وأزمنة معقولة */
export function validateActivities(
  content: { items?: { title?: string; objective?: string; instructions?: string; durationMin?: number }[] },
  totalDurationMin?: number,
): ValidationResult {
  const issues: string[] = [];
  const suggestions: string[] = [];
  let score = 100;

  const items = content.items ?? [];
  if (items.length < 2) {
    issues.push(`عدد الأنشطة ${items.length} — المطلوب نشاطان على الأقل`);
    score -= 15;
  }

  const noObjective = items.filter((a) => (a.objective ?? "").trim().length < 8).length;
  if (noObjective > 0) {
    issues.push(`${noObjective} نشاط بلا هدف واضح`);
    score -= Math.min(15, noObjective * 8);
  }

  const thinInstructions = items.filter((a) => (a.instructions ?? "").trim().length < 40).length;
  if (thinInstructions > 0) {
    issues.push(`${thinInstructions} نشاط بتعليمات قصيرة جدًا (غير قابلة للتوزيع)`);
    score -= Math.min(20, thinInstructions * 10);
  }

  const sum = items.reduce((n, a) => n + (a.durationMin ?? 0), 0);
  if (totalDurationMin && sum > totalDurationMin + 15) {
    issues.push(`مجموع أزمنة الأنشطة (${sum}د) يتجاوز زمن الحصة (${totalDurationMin}د) بلا مبرر`);
    score -= 10;
  }

  if (issues.length === 0) suggestions.push("الأنشطة مرتبطة بالدرس وقابلة للتنفيذ");
  return { passed: issues.length === 0, score: Math.max(0, score), issues, suggestions };
}

/** شبكة التقييم: المعايير الرسمية والمستويات الأربعة */
export function validateRubric(
  content: { criteria?: { name: string; weight?: number; levels?: Record<string, string> }[] },
  expectedCount?: number,
): ValidationResult {
  const issues: string[] = [];
  const suggestions: string[] = [];
  let score = 100;

  const criteria = content.criteria ?? [];
  const minCount = Math.max(3, Math.min(expectedCount ?? 4, 4));
  if (criteria.length < minCount) {
    issues.push(`عدد المعايير ${criteria.length} — المطلوب ${minCount} على الأقل`);
    score -= 15;
  }

  const officialKeys = ["ملاءمة", "استعمال", "انسجام", "إتقان"];
  const officialPresent = officialKeys.filter((k) =>
    criteria.some((c) => c.name.includes(k)),
  ).length;
  /* فحص المعايير الرسمية من الحد الأدنى المطلق (3) — الشبكة التي تجهل
     الملاءمة/الانسجام/الإتقان مختلقة مهما كان عددها المطلوب */
  if (criteria.length >= 3 && officialPresent < 3) {
    issues.push(`المعايير الرسمية الأربعة غائبة (حُضر ${officialPresent} من 4) — الملاءمة، الاستعمال السليم، الانسجام، الإتقان`);
    score -= 15;
  }

  const levelKeys = ["excellent", "very_good", "good", "needs_improvement"];
  const thinLevels = criteria.filter(
    (c) => levelKeys.filter((k) => ((c.levels ?? {})[k] ?? "").trim().length >= 5).length < 4,
  ).length;
  if (thinLevels > 0) {
    issues.push(`${thinLevels} معيار بمستويات ناقصة أو فارغة`);
    score -= Math.min(20, thinLevels * 10);
  }

  const names = criteria.map((c) => c.name.trim());
  if (new Set(names).size !== names.length) {
    issues.push("معايير بأسماء مكررة");
    score -= 10;
  }

  const zeroWeight = criteria.filter((c) => (c.weight ?? 1) <= 0).length;
  if (zeroWeight > 0) {
    issues.push(`${zeroWeight} معيار بوزن صفري`);
    score -= 5;
  }

  if (issues.length === 0) suggestions.push("الشبكة مكتملة المستويات والمعايير");
  return { passed: issues.length === 0, score: Math.max(0, score), issues, suggestions };
}

/** وضعية التحدي: بنية أسئلة سليمة */
export function validateChallenge(
  content: {
    situation?: string;
    questions?: { type?: string; text?: string; options?: string[]; correctIndex?: number; answer?: string }[];
  },
): ValidationResult {
  const issues: string[] = [];
  const suggestions: string[] = [];
  let score = 100;

  if ((content.situation ?? "").trim().length < 40) {
    issues.push("وضعية التحدي قصيرة جدًا (أقل من 40 حرفًا)");
    score -= 15;
  }

  const questions = content.questions ?? [];
  if (questions.length < 2) {
    issues.push(`عدد الأسئلة ${questions.length} — المطلوب سؤالان على الأقل`);
    score -= 15;
  }

  for (const [i, q] of questions.entries()) {
    if (q.type === "mcq") {
      if ((q.options ?? []).length < 2) {
        issues.push(`السؤال ${i + 1}: خيارات MCQ ناقصة`);
        score -= 10;
      }
      if (q.correctIndex === undefined || q.correctIndex < 0 || q.correctIndex >= (q.options ?? []).length) {
        issues.push(`السؤال ${i + 1}: لا مؤشر للخيار الصحيح`);
        score -= 10;
      }
    } else if ((q.answer ?? "").trim().length < 3) {
      issues.push(`السؤال ${i + 1}: سؤال مفتوح بلا إجابة نموذجية`);
      score -= 10;
    }
  }

  if (issues.length === 0) suggestions.push("التحدي سليم البنية وقابل للتصحيح الذاتي");
  return { passed: issues.length === 0, score: Math.max(0, score), issues, suggestions };
}

/* ═══════════════ الحسابات الحتمية — لا تُترك للنموذج ═══════════════ */

const roundHalf = (n: number) => Math.round(n * 2) / 2;

/**
 * تطبيع علامات التصحيح بالمعايير الأربعة حتميًا:
 * كل معيار يُخفض لسقفه (الكلية ÷ 4)، والمجموع يُعاد حسابه من المعايير
 * لا من جمع النموذج. أي خفض حقيقي يُعلن كإشارة مراجعة.
 */
export function normalizeCorrectionScores(
  result: {
    relevanceScore: number;
    toolsScore: number;
    coherenceScore: number;
    masteryScore: number;
    totalScore: number;
  },
  maxPoints: number,
): { data: typeof result; issues: string[] } {
  const cap = maxPoints / 4;
  const issues: string[] = [];
  const keys = [
    ["relevanceScore", "الوجاهة"],
    ["toolsScore", "الاستعمال السليم"],
    ["coherenceScore", "الانسجام"],
    ["masteryScore", "الإتقان"],
  ] as const;

  const data = { ...result };
  for (const [key, label] of keys) {
    const raw = Number(data[key]) || 0;
    if (raw > cap + 0.25) {
      issues.push(`علامة ${label} (${raw}) تجاوزت سقفها (${roundHalf(cap)}) — خُفِّضت حتميًا`);
    }
    data[key] = roundHalf(Math.max(0, Math.min(raw, cap)));
  }

  const computed = roundHalf(data.relevanceScore + data.toolsScore + data.coherenceScore + data.masteryScore);
  if (Math.abs((Number(result.totalScore) || 0) - computed) > 0.01) {
    issues.push(
      `المجموع المقترح (${roundHalf(Number(result.totalScore) || 0)}) ≠ مجموع المعايير — أُعيد حسابه حتميًا إلى ${Math.min(computed, maxPoints)}`,
    );
  }
  data.totalScore = Math.min(computed, maxPoints);
  return { data, issues };
}

/** تطبيع علامات تصحيح الوضعية (مصفوفة معايير بأسقفها الخاصة) */
export function normalizeSituationCorrection(
  result: {
    criteriaScores?: { criterion: string; score: number; max: number }[];
    overallScore: number;
  },
): { data: typeof result; issues: string[] } {
  const issues: string[] = [];
  const data = { ...result, criteriaScores: (result.criteriaScores ?? []).map((c) => ({ ...c })) };

  for (const c of data.criteriaScores ?? []) {
    const raw = Number(c.score) || 0;
    const max = Math.max(1, Number(c.max) || 1);
    if (raw > max + 0.25) {
      issues.push(`علامة «${c.criterion}» (${raw}) تجاوزت سقفها (${max}) — خُفِّضت حتميًا`);
    }
    c.score = Math.max(0, Math.min(raw, max));
  }

  const rawOverall = Number(result.overallScore) || 0;
  const capped = Math.max(0, Math.min(rawOverall, 20));
  if (Math.abs(rawOverall - capped) > 0.01) {
    issues.push(`المجموع العام (${rawOverall}) خارج مجال 20 — خُفِّض إلى ${capped}`);
  }
  data.overallScore = capped;
  return { data, issues };
}

/**
 * تطبيع التقويمات حتميًا: النقاط المعلنة تُعاد حسابها من مجموع أسئلتها
 * (النموذج لا يجمع — نحن نجمع). عدم مطابقة المجموع للسقف الرسمي يُعلن ولا يُخفى.
 */
export function normalizeAssessmentPoints(
  content: { questions: { points: number }[]; totalPoints?: number },
): { data: { totalPoints: number }; issues: string[] } {
  const sum = (content.questions ?? []).reduce((n, q) => n + (Number(q.points) || 0), 0);
  const issues: string[] = [];
  if (content.totalPoints !== undefined && Math.abs((Number(content.totalPoints) || 0) - sum) > 0.01) {
    issues.push(`النقاط المعلنة (${content.totalPoints}) ≠ مجموع الأسئلة (${sum}) — صُحِّحت حتميًا إلى ${sum}`);
  }
  return { data: { totalPoints: sum }, issues };
}

/* ═══════════════ الموزّع الموحد للتحقق ═══════════════ */

export interface ValidationExtra {
  /** مدة الحصة (المذكرات والمعالجة) */
  durationMin?: number;
  /** النقاط المتوقعة المعلنة (تقويمات الحزمة: تكويني 10، فرض حسب دليل 2018) */
  expectedPoints?: number;
  /** العلامة الكلية (التصحيح) */
  maxPoints?: number;
  /** عدد المعايير المطلوب (شبكات التقييم) */
  criteriaCount?: number;
  /* ── سياق النطاق (P2.2.1): يمّرها العقد تلقائيًا من الـanchor ── */
  /** مستوى المتعلم — لقاعدة الوضعية الإدماجية في فرض 1-3AM وفحص النطاق */
  level?: string;
  /** المادة — لفحص النطاق */
  subject?: string;
  /** عنوان الدرس — لفحص النطاق */
  lessonTitle?: string;
  /** المقطع — لتحديد وضعيات المقطع الشقيقة */
  segment?: string;
  /** هل زُوّد المولّد بنصوص السندات الموثقة، أم بعناوين الوضعيات فقط؟ */
  sourceAvailability?: "verified" | "titles_only" | "not_provided";
}

/** تحقق عام لكل الأنواع غير المولدة حاليًا: الحقول المطلوبة حاضرة فعلًا */
function validateRequiredFields(content: unknown, spec: DocumentSpec): ValidationResult {
  const issues: string[] = [];
  const obj = (content ?? {}) as Record<string, unknown>;
  for (const field of spec.requiredFields) {
    const v = obj[field];
    const missing =
      v === undefined || v === null || v === "" ||
      (Array.isArray(v) && v.length === 0);
    if (missing) issues.push(`الحقل المطلوب «${field}» غائب أو فارغ`);
  }
  return {
    passed: issues.length === 0,
    score: Math.max(0, 100 - issues.length * 15),
    issues,
    suggestions: issues.length === 0 ? ["الوثيقة مطابقة للحقول المطلوبة"] : [],
  };
}

/**
 * نقطة التحقق الموحدة لكل أنواع الوثائق — يفحص المحتوى النهائي
 * (بعد التطبيع الحتمي) وفق مواصفة نوعه.
 */
export function validateDocument(
  type: DocumentType,
  content: unknown,
  extra: ValidationExtra = {},
): ValidationResult {
  const spec = DOCUMENT_SPECS[type];
  if (!spec) {
    return { passed: false, score: 0, issues: [`نوع وثيقة غير معروف: ${type}`], suggestions: [] };
  }

  switch (type) {
    case "lesson_plan":
    case "remediation": {
      const base = validateLessonPlanDoc(content as never, extra.durationMin ?? 55);
      if (type === "remediation") {
        const phases = ((content as { phases?: { title?: string; assessment?: string }[] })?.phases ?? []);
        const hasVerification = phases.some(
          (p) => /تقويم|تحقق/.test(p.title ?? "") || /تقويم|تحقق/.test(p.assessment ?? ""),
        );
        if (!hasVerification) {
          return {
            ...base,
            passed: false,
            issues: [...base.issues, "لا مرحلة تقويم تحقق في مذكرة المعالجة (قاعدة المواصفة)"],
            score: Math.max(0, base.score - 15),
          };
        }
      }
      return base;
    }
    case "assessment":
    case "formative":
    case "exam":
    case "semester_exam": {
      const effSpec: DocumentSpec =
        extra.expectedPoints !== undefined && spec.pointsTotal !== undefined
          ? { ...spec, pointsTotal: extra.expectedPoints }
          : spec;
      return validateAssessment(content as never, effSpec, extra);
    }
    case "active_learning_strategy":
      return validateActiveCard(content as never);
    case "mind_map":
      return validateMindMap(content as never);
    case "activity":
      return validateActivities(content as never, extra.durationMin);
    case "rubric":
      return validateRubric(content as never, extra.criteriaCount);
    case "challenge":
      return validateChallenge(content as never);
    case "correction": {
      const c = content as {
        relevanceScore: number; toolsScore: number; coherenceScore: number;
        masteryScore: number; totalScore: number;
      };
      const max = extra.maxPoints ?? 20;
      const cap = max / 4;
      const issues: string[] = [];
      if ((Number(c.relevanceScore) || 0) > cap + 0.01) issues.push("علامة الوجاهة تتجاوز سقفها");
      if ((Number(c.toolsScore) || 0) > cap + 0.01) issues.push("علامة الاستعمال السليم تتجاوز سقفها");
      if ((Number(c.coherenceScore) || 0) > cap + 0.01) issues.push("علامة الانسجام تتجاوز سقفها");
      if ((Number(c.masteryScore) || 0) > cap + 0.01) issues.push("علامة الإتقان تتجاوز سقفها");
      const sum = (Number(c.relevanceScore) || 0) + (Number(c.toolsScore) || 0) + (Number(c.coherenceScore) || 0) + (Number(c.masteryScore) || 0);
      if (Math.abs(sum - (Number(c.totalScore) || 0)) > 0.01) issues.push("المجموع لا يساوي مجموع المعايير");
      if ((Number(c.totalScore) || 0) > max + 0.01) issues.push(`المجموع يتجاوز العلامة الكلية (${max})`);
      return {
        passed: issues.length === 0,
        score: Math.max(0, 100 - issues.length * 15),
        issues,
        suggestions: issues.length === 0 ? ["العلامات ضمن حدودها ومجموعها سليم"] : [],
      };
    }
    default:
      return validateRequiredFields(content, spec);
  }
}

/**
 * التطبيع الحتمي الموحد — يُطبق قبل التحقق في كل مولد.
 * النقاط والأزمنة المعلنة تُحسب محليًا، لا من جمع النموذج.
 */
export function deterministicNormalize(
  type: DocumentType,
  content: unknown,
  extra: ValidationExtra = {},
): { data: unknown; issues: string[] } {
  switch (type) {
    case "assessment":
    case "formative":
    case "exam":
    case "semester_exam": {
      const c = content as { questions: { points: number }[]; totalPoints?: number };
      const { data, issues } = normalizeAssessmentPoints(c);
      return { data: { ...c, totalPoints: data.totalPoints }, issues };
    }
    case "correction":
      return normalizeCorrectionScores(content as never, extra.maxPoints ?? 20);
    default:
      return { data: content, issues: [] };
  }
}
