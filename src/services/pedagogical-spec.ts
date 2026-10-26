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
import { compareBloom } from "./bloom-validator";
import { prepareScopeCheck, checkQuestionScope } from "./scope-checker";
import { levelShortFromName } from "./teacher-context";
import { getCombinedExamStructure } from "@/data/assessment-rules";
import { normalizeAr } from "@/lib/arabic";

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
      "≥ 3 خطوات تنفيذ ضمن الزمن المحدد",
      "هدف صريح وتفسير لماذا تناسب الاستراتيجية هذا الدرس تحديدًا",
      "مثال تطبيقي من محتوى الدرس يثبت ملاءمة البطاقة للمستوى والمادة",
      "دور الأستاذ ≠ دور المتعلم، والتقويم جزء من النشاط",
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
      "مركز واحد و4-6 محاور",
      "كل محور يحمل 2-4 أفكار فرعية",
      "كل عقدة بين كلمة و6 كلمات",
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
      "العنوان يطابق عنوان الدرس والسياق ≤ 5 أسطر",
      "التعليمة بفعل إجرائي واضح",
      "2-4 عناصر منتوج قابلة للتقويم ومعيارا نجاح على الأقل",
      "مدة الوضعية لا تتجاوز الزمن المتاح",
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
    requiredFields: [
      "items",
      "items[].objective",
      "items[].materials",
      "items[].instructions",
      "items[].expectedOutput",
      "items[].successCriteria",
    ],
    validationRules: [
      "الهدف مرتبط بالكفاءة",
      "التعليمات قابلة للتنفيذ",
      "لكل نشاط سند/مادة ومنتوج منتظر ومعايير نجاح قابلة للملاحظة",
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

  /* تحقق توزيع بلوم المطلوب في المواصفة (هامش سؤال واحد بسبب الأعداد الصغيرة). */
  if (spec.bloomTarget && qs.length > 0) {
    const lowerCount = qs.filter((q) =>
      ["remember", "understand", "apply"].includes(q.bloom ?? "understand"),
    ).length;
    const targetLowerCount = spec.bloomTarget.lower * qs.length;
    if (Math.abs(lowerCount - targetLowerCount) > 1) {
      issues.push(
        `توزيع بلوم خارج الهدف: ${lowerCount}/${qs.length} سؤالًا بمستوى أدنى، والهدف ${Math.round(spec.bloomTarget.lower * 100)}% (مع سماح سؤال واحد للأعداد الصغيرة)`,
      );
      score -= 10;
    }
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
    /* التحصيلي: التجاور تذكّر/فهم نقاش أستاذ لا يُطبع مسودة للتلميذ */
    if (spec.type === "semester_exam" && cmp.verdict !== "mismatch") continue;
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

  /* التقويم التكويني مباشر — لا يحتوي على وضعية إدماجية حسب المواصفة. */
  if (spec.type === "formative") {
    const integrations = qs.filter((q) => q.type === "integration").length;
    if (integrations > 0) {
      issues.push(`التقويم التكويني يتضمن ${integrations} وضعية إدماجية؛ هذا النوع مباشر ولا يقبل الإدماج`);
      score -= 25;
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
    dailyMemo?: { entrySituation?: string; instructions?: { text?: string; sources?: string; knowledge?: string }[] };
  },
  durationMin: number,
  opts: { singleInstructionExpected?: boolean } = {},
): ValidationResult {
  const issues: string[] = [];
  const suggestions: string[] = [];
  let score = 100;

  const phases = content.phases ?? [];
  const phaseSum = phases.reduce((n, p) => n + (p.durationMin ?? 0), 0);
  if (phases.length === 0) {
    issues.push("مراحل الحصة غائبة");
    score -= 20;
  } else if (Math.abs(phaseSum - durationMin) > 0.01) {
    issues.push(`مجموع أزمنة المراحل (${phaseSum}د) ≠ مدة الحصة (${durationMin}د) — يجب أن يتطابقا`);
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
  const incompleteInstructions = insts.filter(
    (i) =>
      !(i.text ?? "").trim() ||
      !(i.sources ?? "").trim() ||
      !(i.knowledge ?? "").trim(),
  ).length;
  if (incompleteInstructions > 0) {
    issues.push(`${incompleteInstructions} تعليمة تفتقر إلى نص واضح أو سند أو مضمون معرفي`);
    score -= Math.min(20, incompleteInstructions * 5);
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
    objective?: string;
    teacherInstructions?: string[];
    learnerInstructions?: string[];
    assessment?: string;
    whyThisLesson?: string;
    lessonApplication?: string;
  },
  extra: ValidationExtra = {},
): ValidationResult {
  const issues: string[] = [];
  const suggestions: string[] = [];
  let score = 100;

  if ((content.objective ?? "").trim().length < 8) {
    issues.push("هدف الاستراتيجية غائب أو غير محدد");
    score -= 10;
  }
  if ((content.whyThisLesson ?? "").trim().length < 20) {
    issues.push("لا يوضح لماذا تناسب الاستراتيجية هذا الدرس تحديدًا");
    score -= 10;
  }
  if ((content.lessonApplication ?? "").trim().length < 25) {
    issues.push("لا يشرح تطبيق الاستراتيجية على محتوى الدرس بمثال ملموس");
    score -= 10;
  }
  if (extra.level && extra.subject && extra.lessonTitle) {
    const prepared = prepareScopeCheck({
      level: extra.level,
      subject: extra.subject,
      lessonTitle: extra.lessonTitle,
      segment: extra.segment,
    });
    const scope = checkQuestionScope(
      { text: [content.whyThisLesson, content.lessonApplication].filter(Boolean).join(" "), subject: extra.subject },
      prepared.ctx,
      prepared.pool,
      prepared.index,
      prepared.cross,
    );
    if (scope.verdict !== "in_scope") {
      issues.push(`لا يمكن إثبات ملاءمة الاستراتيجية للدرس: ${scope.message} [${scope.code ?? "OUT_OF_SCOPE_UNCERTAIN"}]`);
      score -= 15;
    }
  } else {
    issues.push("تعذّر التحقق من ارتباط الاستراتيجية بالمستوى والمادة والدرس");
    score -= 15;
  }

  const steps = content.steps ?? [];
  if (steps.length < 3) {
    issues.push(`خطوات التنفيذ ${steps.length} — المطلوب 3 على الأقل`);
    score -= 15;
  }

  const total = (content.durationMin ?? 30) as number;
  const stepsSum = steps.reduce((n, s) => n + (s.durationMin ?? 0), 0);
  if (steps.length > 0 && stepsSum === 0) {
    issues.push("أزمنة خطوات التنفيذ غير محددة");
    score -= 10;
  } else if (stepsSum > total) {
    issues.push(`مجموع أزمنة الخطوات (${stepsSum}د) يتجاوز زمن النشاط (${total}د)`);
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
  const teacherRole = normalizeAr((content.teacherInstructions ?? []).join(" "));
  const learnerRole = normalizeAr((content.learnerInstructions ?? []).join(" "));
  if (teacherRole && learnerRole && teacherRole === learnerRole) {
    issues.push("دور الأستاذ مطابق لدور المتعلم — يجب تمييز المهمتين");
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
  if (branches.length < 4 || branches.length > 6) {
    issues.push(`عدد المحاور ${branches.length} — المطلوب من 4 إلى 6`);
    score -= 15;
  }

  const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
  const nodes = [content.root ?? "", ...branches.flatMap((branch) => [branch.title, ...(branch.children ?? [])])];
  const emptyNodes = nodes.filter((node) => !node.trim()).length;
  if (emptyNodes > 0) {
    issues.push(`${emptyNodes} عقدة بلا نص`);
    score -= Math.min(15, emptyNodes * 5);
  }
  const longNodes = nodes.filter((node) => node.trim() && wordCount(node) > 6);
  if (longNodes.length > 0) {
    issues.push(`${longNodes.length} عقدة تتجاوز 6 كلمات (مثال: «${longNodes[0]}»)`);
    score -= Math.min(15, longNodes.length * 5);
  }

  const malformedBranches = branches.filter((branch) => (branch.children ?? []).length < 2 || (branch.children ?? []).length > 4).length;
  if (malformedBranches > 0) {
    issues.push(`${malformedBranches} محور خارج نطاق 2-4 أفكار فرعية`);
    score -= Math.min(15, malformedBranches * 5);
  }

  if (issues.length === 0) suggestions.push("الخريطة هرمية بعقد قصيرة");
  return { passed: issues.length === 0, score: Math.max(0, score), issues, suggestions };
}

/** الأنشطة: هدف وتعليمات قابلة للتوزيع وأزمنة معقولة */
export function validateActivities(
  content: {
    items?: {
      title?: string;
      objective?: string;
      instructions?: string;
      materials?: string[];
      expectedOutput?: string;
      successCriteria?: string[];
      durationMin?: number;
    }[];
  },
  totalDurationMin?: number,
  extra: ValidationExtra = {},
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

  const noMaterials = items.filter((a) => !(a.materials ?? []).some((m) => m.trim())).length;
  if (noMaterials > 0) {
    issues.push(`${noMaterials} نشاط بلا سند أو مادة عمل`);
    score -= Math.min(15, noMaterials * 8);
  }

  const noExpectedOutput = items.filter((a) => (a.expectedOutput ?? "").trim().length < 10).length;
  if (noExpectedOutput > 0) {
    issues.push(`${noExpectedOutput} نشاط بلا منتوج متعلم محدد`);
    score -= Math.min(15, noExpectedOutput * 8);
  }

  const insufficientCriteria = items.filter(
    (a) => (a.successCriteria ?? []).filter((criterion) => criterion.trim().length >= 5).length < 2,
  ).length;
  if (insufficientCriteria > 0) {
    issues.push(`${insufficientCriteria} نشاط بلا معيارَي نجاح قابلين للفحص على الأقل`);
    score -= Math.min(15, insufficientCriteria * 8);
  }

  const thinInstructions = items.filter((a) => (a.instructions ?? "").trim().length < 40).length;
  if (thinInstructions > 0) {
    issues.push(`${thinInstructions} نشاط بتعليمات قصيرة جدًا (غير قابلة للتوزيع)`);
    score -= Math.min(20, thinInstructions * 10);
  }

  const sum = items.reduce((n, a) => n + (a.durationMin ?? 0), 0);
  if (totalDurationMin && sum > totalDurationMin) {
    issues.push(`مجموع أزمنة الأنشطة (${sum}د) يتجاوز زمن الحصة المتاح (${totalDurationMin}د)`);
    score -= 10;
  }

  if (extra.level && extra.subject && extra.lessonTitle) {
    const prepared = prepareScopeCheck({
      level: extra.level,
      subject: extra.subject,
      lessonTitle: extra.lessonTitle,
      segment: extra.segment,
    });
    for (const [i, item] of items.entries()) {
      const scope = checkQuestionScope(
        {
          text: [item.title, item.objective, item.instructions, item.expectedOutput].filter(Boolean).join(" "),
          subject: extra.subject,
        },
        prepared.ctx,
        prepared.pool,
        prepared.index,
        prepared.cross,
      );
      if (scope.verdict !== "in_scope") {
        issues.push(`النشاط ${i + 1} — ${scope.message} [${scope.code ?? "OUT_OF_SCOPE_UNCERTAIN"}]`);
        score -= 10;
      }
    }
  } else {
    issues.push("تعذّر التحقق من ارتباط الأنشطة بالمستوى والمادة والدرس");
    score -= 15;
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
  const requiredCount = Math.max(4, expectedCount ?? 4);
  if (criteria.length < 4) {
    issues.push(`عدد المعايير ${criteria.length} — لا بد من المعايير الرسمية الأربعة على الأقل`);
    score -= 15;
  }
  if (expectedCount !== undefined && criteria.length !== requiredCount) {
    issues.push(`عدد المعايير ${criteria.length} لا يطابق العدد المطلوب (${requiredCount})`);
    score -= 10;
  }

  const officialKeys = ["ملاءمة", "استعمال", "انسجام", "إتقان"];
  const officialPresent = officialKeys.filter((k) =>
    criteria.some((c) => c.name.includes(k)),
  ).length;
  /* الشبكة لا تُقبل ما لم تتضمن المعايير الرسمية الأربعة كلها. */
  if (officialPresent !== officialKeys.length) {
    issues.push(`المعايير الرسمية الأربعة غير مكتملة (حُضر ${officialPresent} من 4) — الملاءمة، الاستعمال السليم، الانسجام، الإتقان`);
    score -= 15;
  }

  const levelKeys = ["excellent", "very_good", "good", "needs_improvement"];
  const incompleteLevels = criteria.filter(
    (criterion) => levelKeys.some((key) => ((criterion.levels ?? {})[key] ?? "").trim().length < 20),
  ).length;
  if (incompleteLevels > 0) {
    issues.push(`${incompleteLevels} معيار فيه وصف مستوى أقصر من 20 حرفًا أو غائب`);
    score -= Math.min(20, incompleteLevels * 10);
  }
  const duplicateLevelDescriptions = criteria.filter((criterion) => {
    const descriptions = levelKeys.map((key) => normalizeAr((criterion.levels ?? {})[key] ?? ""));
    return new Set(descriptions).size !== descriptions.length;
  }).length;
  if (duplicateLevelDescriptions > 0) {
    issues.push(`${duplicateLevelDescriptions} معيار يكرر الوصف نفسه عبر مستويات مختلفة`);
    score -= Math.min(15, duplicateLevelDescriptions * 5);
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
  extra: ValidationExtra = {},
): ValidationResult {
  const issues: string[] = [];
  const suggestions: string[] = [];
  let score = 100;

  if ((content.situation ?? "").trim().length < 40) {
    issues.push("وضعية التحدي قصيرة جدًا (أقل من 40 حرفًا)");
    score -= 15;
  }

  if (extra.level && extra.subject && extra.lessonTitle) {
    const prepared = prepareScopeCheck({
      level: extra.level,
      subject: extra.subject,
      lessonTitle: extra.lessonTitle,
      segment: extra.segment,
    });
    const scopeTexts = [
      { label: "سياق التحدي", text: content.situation ?? "" },
      ...(content.questions ?? []).map((question, index) => ({
        label: `السؤال ${index + 1}`,
        text: question.text ?? "",
      })),
    ];
    for (const entry of scopeTexts) {
      const scope = checkQuestionScope(
        { text: entry.text, subject: extra.subject },
        prepared.ctx,
        prepared.pool,
        prepared.index,
        prepared.cross,
      );
      if (scope.verdict !== "in_scope") {
        issues.push(`${entry.label} — ${scope.message} [${scope.code ?? "OUT_OF_SCOPE_UNCERTAIN"}]`);
        score -= 15;
      }
    }
  } else {
    issues.push("تعذّر التحقق من ارتباط التحدي بالمستوى والمادة والدرس");
    score -= 15;
  }

  const questions = content.questions ?? [];
  if (questions.length < 2) {
    issues.push(`عدد الأسئلة ${questions.length} — المطلوب سؤالان على الأقل`);
    score -= 15;
  }

  for (const [i, q] of questions.entries()) {
    if (q.type === "mcq") {
      if ((q.options ?? []).length !== 3) {
        issues.push(`السؤال ${i + 1}: يجب أن يحتوي MCQ على ثلاثة خيارات بالضبط`);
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

/** وضعية التعلم: فحص العنوان والبنية وإثبات صلتها بالدرس */
export function validateLearningSituation(
  content: {
    title?: string;
    context?: string;
    problem?: string;
    instruction?: string;
    expectedOutput?: string;
    productElements?: string[];
    successCriteria?: string[];
    durationMin?: number;
  },
  extra: ValidationExtra = {},
): ValidationResult {
  const issues: string[] = [];
  const title = (content.title ?? "").trim();
  const context = (content.context ?? "").trim();
  const problem = (content.problem ?? "").trim();
  const instruction = (content.instruction ?? "").trim();
  const expectedOutput = (content.expectedOutput ?? "").trim();

  if (!title || !context || !problem || !instruction || !expectedOutput) {
    issues.push("الوضعية تفتقر إلى العنوان أو السياق أو المشكلة أو التعليمة أو الإنتاج المنتظر");
  }
  const productElements = (content.productElements ?? []).filter((element) => element.trim().length >= 5);
  if (productElements.length < 2 || productElements.length > 4) {
    issues.push(`عناصر المنتوج المقترح ${productElements.length} — المطلوب من 2 إلى 4 عناصر قابلة للتقويم`);
  }
  const successCriteria = (content.successCriteria ?? []).filter((criterion) => criterion.trim().length >= 5);
  if (successCriteria.length < 2) {
    issues.push("الوضعية بلا معيارَي نجاح قابلين للملاحظة على الأقل");
  }
  const duration = Number(content.durationMin ?? 0);
  if (!Number.isFinite(duration) || duration <= 0) {
    issues.push("زمن إنجاز الوضعية غير محدد");
  } else if (extra.durationMin && duration > extra.durationMin) {
    issues.push(`زمن الوضعية (${duration}د) يتجاوز زمن الحصة المتاح (${extra.durationMin}د)`);
  }
  if (extra.lessonTitle) {
    if (normalizeAr(title) !== normalizeAr(extra.lessonTitle)) {
      issues.push(`عنوان الوضعية لا يطابق عنوان الدرس الرسمي «${extra.lessonTitle}»`);
    }
  } else {
    issues.push("تعذّر التحقق من مطابقة عنوان الوضعية لعنوان الدرس الرسمي");
  }
  if (context.replace(/\r\n/g, "\n").split("\n").length > 5) {
    issues.push("سياق الوضعية يتجاوز خمسة أسطر");
  }

  const normalizedInstruction = normalizeAr(instruction);
  if (!/(اذكر|حدد|اشرح|فسر|حلل|قارن|استخرج|استنتج|علل|وظف|طبق|اكتب|حرر|انجز|ارسم|صنف|رتب|ناقش|اقترح|قيم|بين|وضح|اعتمد|استعمل|استخدم|احسب|صمم)/u.test(normalizedInstruction)) {
    issues.push("تعليمة الوضعية لا تتضمن فعلًا إجرائيًا واضحًا");
  }

  if (extra.level && extra.subject && extra.lessonTitle) {
    const prepared = prepareScopeCheck({
      level: extra.level,
      subject: extra.subject,
      lessonTitle: extra.lessonTitle,
      segment: extra.segment,
    });
    const scope = checkQuestionScope(
      { text: [context, problem, instruction].filter(Boolean).join(" "), subject: extra.subject },
      prepared.ctx,
      prepared.pool,
      prepared.index,
      prepared.cross,
    );
    if (scope.verdict !== "in_scope") {
      issues.push(`${scope.message} [${scope.code ?? "OUT_OF_SCOPE_UNCERTAIN"}]`);
    }
  } else {
    issues.push("تعذّر التحقق من ارتباط الوضعية بالمستوى والمادة والدرس");
  }

  return {
    passed: issues.length === 0,
    score: Math.max(0, 100 - issues.length * 15),
    issues,
    suggestions: issues.length === 0 ? ["الوضعية مستوفية لبنيتها ومرتبطة بالدرس"] : [],
  };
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
  /** مذكرة إدماج كلي تسمح بتعليمة شاملة واحدة وفق قرار الأستاذ */
  singleInstructionExpected?: boolean;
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
      const base = validateLessonPlanDoc(content as never, extra.durationMin ?? 55, {
        singleInstructionExpected: extra.singleInstructionExpected,
      });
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
      return validateActiveCard(content as never, extra);
    case "mind_map":
      return validateMindMap(content as never);
    case "activity":
      return validateActivities(content as never, extra.durationMin, extra);
    case "rubric":
      return validateRubric(content as never, extra.criteriaCount);
    case "challenge":
      return validateChallenge(content as never, extra);
    case "learning_situation":
      return validateLearningSituation(content as never, extra);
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
    default: {
      const presence = validateRequiredFields(content, spec);
      return {
        ...presence,
        passed: false,
        score: Math.min(presence.score, 50),
        issues: [
          ...presence.issues,
          `لا توجد قواعد تحقق دلالي مكتملة لنوع الوثيقة «${spec.label}»؛ لا تُصنّف متحققة حتى يُنفّذ مدققها الخاص`,
        ],
        suggestions: ["أكمل مدقق هذا النوع واختبر حالات صحيحة وفاسدة قبل الاعتماد"],
      };
    }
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
