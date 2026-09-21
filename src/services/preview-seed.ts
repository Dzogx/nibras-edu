import type { DataRepository } from "@/lib/data/types";
import { buildKitFacts } from "@/services/kit-content";
import { lessonPlanDemo, activeCardDemo, objectivesDemo } from "@/lib/ai/demo-engine";
import { buildStrategyProfileContent, topStrategyForMeta } from "@/lib/strategies/recommend";
import { leanStrategyProfile, lessonPlanContentSchema, type LessonPlanContent, type LessonMeta } from "@/schemas/lesson";
import { assessmentContentSchema, type AssessmentContent, type Question } from "@/schemas/assessment";
import { activeCardContentSchema } from "@/schemas/active-learning";
import { buildClassDiagnosis, type RemediationSnapshot } from "@/services/class-diagnosis";
import { checkReassessmentFocus } from "@/services/reassessment-focus";
import type { CorrectionRecord } from "@/prompts/correction";
import { defaultColumns, newMarkId, type GradebookContent } from "@/schemas/gradebook";
import { randomUUID } from "crypto";

/* ============================================================
 * P8 — بذرة وضع المعاينة (الخاص بصاحب المنصة)
 *
 * حتمية بالكامل (صفر AI، صفر شبكة): كل المحتوى من المحرك
 * المحلي المؤرَّض (مذكرات رسمية) ومناهج مبنية يدويًا بمحتوى
 * الدرس الحقيقي. معرفات التصحيحات ثابتة UUID حتى تكون إعادة
 * التهيئة idempotent (المرآة upsert بنفس المعرفات).
 * ============================================================ */

export interface PreviewSeedSummary {
  lessons: number;
  resources: number;
  corrections: number;
  gradebooks: number;
}

/** معرفات ثابتة — إعادة التهيئة لا تضاعف المرآة */
const FIXED = {
  before: {
    amin: "a1000000-0000-4000-8000-000000000001",
    sara: "a1000000-0000-4000-8000-000000000002",
    yasin: "a1000000-0000-4000-8000-000000000003",
  },
  after: {
    amin: "a1000000-0000-4000-8000-000000000011",
    sara: "a1000000-0000-4000-8000-000000000012",
    yasin: "a1000000-0000-4000-8000-000000000013",
  },
  geo: {
    amin: "a1000000-0000-4000-8000-000000000021",
    sara: "a1000000-0000-4000-8000-000000000022",
    karim: "a1000000-0000-4000-8000-000000000023",
  },
} as const;

const AT_BEFORE = "2026-09-15T08:30:00.000Z";
const AT_AFTER = "2026-09-22T08:30:00.000Z";
const AT_GEO = "2026-09-18T09:00:00.000Z";

const META_HISTORY: LessonMeta = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: "السنة الرابعة متوسط",
  subject: "التاريخ",
  unit: "التاريخ الوطني",
  sequence: "الثورة التحريرية 1954",
  domain: "",
  title: "الثورة التحريرية 1954",
  durationMin: 55,
  learnerCount: 38,
  situationType: "learning",
};

const META_GEO: LessonMeta = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: "السنة الرابعة متوسط",
  subject: "الجغرافيا",
  unit: "التنمية وبيئة الجزائر",
  sequence: "السكان في الجزائر",
  domain: "",
  title: "السكان في الجزائر",
  durationMin: 55,
  learnerCount: 38,
  situationType: "learning",
};

/* ═══ مذكرة مؤرَّضة — النسخة المكثفة من مسار البرق (P6/P7) ═══ */
function buildGroundedPlan(
  meta: LessonMeta,
  strategy: string,
  rationale: string,
): LessonPlanContent {
  const facts = buildKitFacts(meta.level, meta.subject, meta.sequence || meta.title, meta.unit);
  const objectives = objectivesDemo(meta);
  const comp = {
    target: "",
    finals: [] as string[],
    components: [] as string[],
    knowledgeResources: [] as string[],
    methodologicalResources: [] as string[],
  };
  const plan = lessonPlanDemo({ meta, objectives, competency: comp, strategy });

  /* P7: ملف خفيف — سطر الربط */
  plan.strategyProfile = leanStrategyProfile(
    buildStrategyProfileContent(strategy, {
      subject: meta.subject,
      level: meta.level,
      title: meta.title,
      sequence: meta.sequence,
      unit: meta.unit,
    }).name,
    rationale,
  );

  const cleanTxt = (x: string | undefined | null): string =>
    (x ?? "").replace(/\s+/g, " ").replace(/[.،؛:]$/, "").trim();
  const body = facts.memoBody as
    | { globalCompetency?: string; finalCompetency?: string; cluster?: string; launch?: string; blocks: { instruction: string; source?: string; content: string }[] }
    | null;

  if (body) {
    const globalCompFull = cleanTxt(body.globalCompetency);
    const finalCompShort = cleanTxt(body.finalCompetency) || cleanTxt(facts.competency);
    const finalTarget = globalCompFull.length >= 40 ? globalCompFull : finalCompShort;
    if (finalTarget.length >= 15) plan.competency.target = finalTarget;
    const globalComp = globalCompFull;
    const clusterTxt = cleanTxt(body.cluster);
    if (clusterTxt.length >= 10) plan.competency.components = [clusterTxt];
    if (globalComp.length >= 20) plan.competency.finals = [globalComp];
    if (facts.concepts.length > 0) plan.competency.knowledgeResources = facts.concepts.slice(0, 6);

    const dm = (plan.dailyMemo ??= {
      competencyComponent: "", product: "", entrySituation: "",
      partialSituations: [], instructions: [], integrationSituation: "",
    });
    const launch = cleanTxt(body.launch || facts.sourceExcerpt);
    if (launch.length > 30) dm.entrySituation = launch.slice(0, 500);
    if (body.blocks.length > 0) {
      dm.instructions = body.blocks.map((blk) => ({
        text: blk.instruction,
        sources: blk.source || "سندات المذكرة المرجعية",
        knowledge: blk.content,
        concepts: facts.concepts.slice(0, 3),
        indicators: body.cluster ?? "",
      }));
      dm.partialSituations = body.blocks.map((blk) => blk.instruction);
    }
    if (clusterTxt) dm.competencyComponent = clusterTxt;

    /* حقن الوضعية والسند الفعليين في المراحل */
    const firstBlock = body.blocks[0];
    for (const ph of plan.phases ?? []) {
      const title = String(ph.title ?? "");
      if (/انطلاق|تمهيد|وضعية/i.test(title) && launch.length > 40) {
        ph.activity = `وضعية الانطلاق من المذكرة الرسمية: «${launch.slice(0, 220)}${launch.length > 220 ? "…" : ""}»`;
        if (firstBlock?.source) ph.tools = [...new Set([...(ph.tools ?? []), `السند: ${firstBlock.source}`])];
      }
      if (/بناء التعلمات|بناء/.test(title) && firstBlock) {
        ph.activity = `${firstBlock.instruction}${firstBlock.source ? ` (السند: ${firstBlock.source})` : ""}`;
      }
    }
  }

  if (facts.concepts.length >= 2) {
    plan.keyTerms = facts.concepts.slice(0, 6).map((term) => ({
      term,
      definition: facts.definitions.find((d) => d.term === term)?.text ?? "",
    }));
  }
  const planWithHomework = plan as { homework?: string };
  if (!planWithHomework.homework && facts.concepts.length > 0) {
    planWithHomework.homework =
      `تثبيت المصطلحات الأساسية (${facts.concepts.slice(0, 3).join("، ")}) في الدفتر، وإنجاز تمارين التقويم المرحلي.`;
  }
  return lessonPlanContentSchema.parse(plan);
}

/* ═══ تصحيح بقيم مضبوطة ═══ */
function correction(
  id: string,
  assessmentId: string,
  assessmentTitle: string,
  name: string,
  maxPoints: number,
  scores: [number, number, number, number],
  total: number,
  questionScores: { index: number; score: number; max: number }[],
  at: string,
): CorrectionRecord {
  return {
    id,
    assessmentId,
    assessmentTitle,
    studentName: name,
    maxPoints,
    variant: undefined,
    result: {
      relevanceScore: scores[0], toolsScore: scores[1], coherenceScore: scores[2], masteryScore: scores[3],
      relevanceNote: "", toolsNote: "", coherenceNote: "", masteryNote: "",
      totalScore: total,
      feedback: `${name}: راجع الشبكة وعدّل ما يلزم — تقدير المعاينة الافتراضي.`,
      strengths: ["حاول الإجابة عن الوضعية"],
      improvements: ["دقة أكبر في توظيف السندات"],
      teacherPrivateNote: "بيانات معاينة افتراضية.",
      questionScores,
    },
    answerExcerpt: "",
    createdAt: at,
  };
}

/* ═══ أسئلة تقويم حتمية بمحتوى الدرس الحقيقي ═══ */
function historyExamQuestions(): Question[] {
  return [
    { type: "fill_blank", text: "تأسست اللجنة الثورية للوحدة والعمل (CRUA) سنة 1954 التي لعبت دورًا حاسمًا في التحضير لتفجير الثورة — أعد كتابة العبارة مع استبدال ما تحته خط بالتاريخ الصحيح.", points: 4, answer: "1954", document: "نص الكتاب المدرسي ص 62", bloom: "remember", difficulty: "easy" } as never,
    { type: "short", text: "اعتمادًا على وثيقة بيان أول نوفمبر 1954، استخرج ثلاثًا من الأهداف التي حددها البيان للثورة التحريرية.", points: 5, answer: "الاستقلال الوطني، إقامة دولة ديمقراطية اجتماعية في إطار المبادئ الإسلامية، احترام كل الحريات الأساسية.", document: "وثيقة: بيان أول نوفمبر 1954 (ص 64 من الكتاب)", bloom: "understand", difficulty: "medium" } as never,
    { type: "short", text: "من خلال السند، علّل الظروف الخارجية التي ساهمت في اندلاع الثورة التحريرية (اذكر اثنتين).", points: 6, answer: "انفراج العلاقات الدولية نحو التعايش السلمي، ظهور الحركات التحررية في تونس والمغرب، انهزام فرنسا في ديان بيان فو 1954.", document: "وثيقة: جذاذة الظروف الخارجية", bloom: "analyze", difficulty: "medium" } as never,
    { type: "ordering", text: "رتّب الأحداث التالية ترتيبًا زمنيًا من الأقدم إلى الأحدث: مؤتمر الصومام — بيان أول نوفمبر — مجازر 8 ماي 1945 — معركة ديان بيان فو.", points: 5, answer: "مجازر 8 ماي 1945 (1945) — معركة ديان بيان فو (ماي 1954) — بيان أول نوفمبر (1954) — مؤتمر الصومام (1956).", bloom: "understand", difficulty: "medium" } as never,
  ];
}

function historyReassessmentQuestions(): Question[] {
  return [
    { type: "short", text: "استخرج من الوثيقة (مقتطف من بيان أول نوفمبر) الهدف الأساسي المعلن للثورة.", points: 3, answer: "الاستقلال الوطني.", document: "وثيقة: مقتطف بيان أول نوفمبر 1954", bloom: "understand", difficulty: "easy" } as never,
    { type: "fill_blank", text: "أكمل: انطلقت الثورة التحريرية في الأول ______ 1954.", points: 2, answer: "نوفمبر", bloom: "remember", difficulty: "easy" } as never,
    { type: "short", text: "اربط كل حدث بتاريخه الصحيح من الجدول (مؤتمر الصومام — مجازر 8 ماي — بيان نوفمبر).", points: 3, answer: "مؤتمر الصومام: 1956 — مجازر 8 ماي: 1945 — بيان نوفمبر: 1954.", document: "جدول التواريخ", bloom: "understand", difficulty: "medium" } as never,
    { type: "short", text: "حدد من السند الشرط الجغرافي الذي يذكره البيان لضمان الاستقلال.", points: 2, answer: "الوحدة الوطنية.", document: "سند: من نص البيان", bloom: "understand", difficulty: "medium" } as never,
  ];
}

function geoFormativeQuestions(): Question[] {
  return [
    { type: "short", text: "احسب الكثافة السكانية العامة للجزائر اعتمادًا على المعطيات: المساحة 2.381.741 كم² والعدد 44 مليون نسمة.", points: 4, answer: "≈ 18.5 ن/كم².", document: "معطيات: الجهاز الوطني للإحصائيات", bloom: "apply", difficulty: "medium" } as never,
    { type: "short", text: "علّل تكدس السكان في الشريط الشمالي للجزائر (اذكر سببين).", points: 4, answer: "ملاءمة المناخ، توفر الأراضي الزراعية والأنشطة الاقتصادية والمدن الكبرى.", bloom: "analyze", difficulty: "medium" } as never,
    { type: "short", text: "من الخريطة، استخرج ثلاث ولايات ذات كثافة سكانية مرتفعة.", points: 2, answer: "الجزائر، البليدة، وهران (تقبل أية ولاية شمالية).", document: "خريطة توزيع السكان", bloom: "understand", difficulty: "easy" } as never,
  ];
}

function assessmentContent(kind: "exam" | "formative", title: string, questions: Question[], totalPoints: number, durationMin: number): AssessmentContent {
  return assessmentContentSchema.parse({
    kind, title, instructions: "",
    questions,
    totalPoints, durationMin,
    meta_info: { provider: "preview-seed", note: "بيانات معاينة افتراضية", generatedAt: AT_BEFORE },
  });
}

/* ═══ البذر الكامل ═══ */
export async function seedPreviewData(
  repo: DataRepository,
  userId: string,
): Promise<PreviewSeedSummary> {
  let resources = 0;
  let correctionsCount = 0;

  async function makeLesson(meta: LessonMeta) {
    const pick = topStrategyForMeta({
      subject: meta.subject, level: meta.level, title: meta.title,
      sequence: meta.sequence, unit: meta.unit, situationType: "learning",
    });
    return {
      strategy: pick.strategy,
      rationale: pick.rationale,
      lesson: await repo.createLesson(userId, {
        title: meta.title,
        meta,
        status: "complete",
      }),
      plan: buildGroundedPlan(meta, pick.strategy, pick.rationale || "من طبيعة الوضعية"),
    };
  }

  /* ════ الدرس 1: التاريخ — الحلقة الكاملة ════ */
  const history = await makeLesson(META_HISTORY);
  const planRes = await repo.createResource(userId, {
    id: randomUUID(), lessonId: history.lesson.id, userId, type: "lesson_plan", kind: null,
    title: `مذكرة: ${META_HISTORY.sequence}`,
    content: { ...history.plan, approval: { status: "draft" } },
    isFavorite: false, tags: [],
  });
  resources += 1;

  /* بطاقة الاستراتيجية (P7) بختم النسب */
  const card = activeCardDemo({ meta: META_HISTORY, strategy: history.strategy, objective: history.plan.objectives.skill[0]?.text ?? "" });
  const cardContent = activeCardContentSchema.parse(card);
  (cardContent as unknown as Record<string, unknown>).chain = {
    sourceType: "lesson_plan", sourceId: planRes.id, lessonId: history.lesson.id,
    target: "active_card", resolvedAt: AT_BEFORE,
  };
  await repo.createResource(userId, {
    id: randomUUID(), lessonId: history.lesson.id, userId, type: "active_card", kind: null,
    title: `بطاقة تعلم نشط: ${META_HISTORY.title}`,
    content: { ...cardContent, approval: { status: "draft" } },
    isFavorite: false, tags: [],
  });
  resources += 1;

  /* الفرض المصحح (قبل) */
  const exam = assessmentContent("exam", "الفرض الكتابي 1 — الثورة التحريرية", historyExamQuestions(), 20, 60);
  const examRes = await repo.createResource(userId, {
    id: randomUUID(), lessonId: history.lesson.id, userId, type: "assessment", kind: "exam",
    title: "الفرض الكتابي 1 — الثورة التحريرية",
    content: { ...exam, approval: { status: "approved", approvedAt: AT_BEFORE } },
    isFavorite: false, tags: [],
  });
  resources += 1;

  const beforeCorrections = [
    correction(FIXED.before.amin, examRes.id, examRes.title, "أمين بلحاج", 20, [2, 2.5, 2.5, 2], 9, [{ index: 1, score: 1.5, max: 4 }, { index: 2, score: 2.5, max: 5 }, { index: 3, score: 2, max: 6 }, { index: 4, score: 3, max: 5 }], AT_BEFORE),
    correction(FIXED.before.sara, examRes.id, examRes.title, "سارة مرابط", 20, [2, 2, 2.5, 2], 8.5, [{ index: 1, score: 1, max: 4 }, { index: 2, score: 2.5, max: 5 }, { index: 3, score: 2.5, max: 6 }, { index: 4, score: 2.5, max: 5 }], AT_BEFORE),
    correction(FIXED.before.yasin, examRes.id, examRes.title, "ياسين زروقي", 20, [1, 1, 1, 1], 4, [{ index: 1, score: 0.5, max: 4 }, { index: 2, score: 1, max: 5 }, { index: 3, score: 1, max: 6 }, { index: 4, score: 1.5, max: 5 }], AT_BEFORE),
  ];

  /* مذكرة المعالجة — بلقطة التشخيص الحقيقية من التصحيحات */
  const diagnosis = buildClassDiagnosis(beforeCorrections)!;
  const snapshot: RemediationSnapshot = {
    assessmentId: examRes.id,
    assessmentTitle: examRes.title,
    weakest: diagnosis.weakest ?? { key: "relevanceScore", label: "الوجاهة (فهم التعليمة)" },
    weakCount: diagnosis.weakStudents.length,
    studentsCount: diagnosis.studentsCount,
    criteriaAvgs: diagnosis.criteriaAvgs,
    generatedAt: AT_BEFORE,
  };
  const remediationPlan = lessonPlanContentSchema.parse({
    meta: { ...META_HISTORY, sequence: "مذكرة معالجة", title: "معالجة — الثورة التحريرية 1954", situationType: "learning" },
    competency: { target: `معالجة التعثر في ${snapshot.weakest.label}`, finals: [], components: [snapshot.weakest.label], knowledgeResources: diagnosis.criteriaAvgs.map(() => ""), methodologicalResources: [] },
    objectives: {
      cognitive: [{ text: `أن يعالج المتعثر خطأه في ${snapshot.weakest.label} عبر تمارين مكافئة مبسطة`, bloom: "apply" }],
      skill: [{ text: "أن يعيد استثمار المفاهيم المتعثرة في وضعية إدماج مبسطة", bloom: "apply" }],
      affective: [{ text: "أن يستعيد الثقة في التعامل مع الوضعيات المشابهة", bloom: "understand" }],
    },
    prerequisites: [`مكتسبات الوضعية: ${META_HISTORY.sequence}`],
    materials: ["نماذج إجابات مصححة", "بطاقات تمارين مكافئة", "السبورة"],
    teachingMethods: ["العمل بالمجموعات", "دعم الأقران", "التمرين الموجه"],
    phases: [
      { title: "وضعية انطلاق علاجية", durationMin: 10, teacherRole: "يطمئن المتعثرين ويقدم وضعية قصيرة مبسطة تعيد الثقة", learnerRole: "يحاول حل الوضعية البسيطة بلا خوف", activity: "مناقشة موجزة لخطأ شائع ظهر في التصحيح (بلا ذكر أسماء)", tools: ["السبورة"], assessment: "ملاحظة شفهية", promptingQuestions: ["ما الخطأ الذي تكرر في أوراقنا؟"], expectedOutput: "تشخيص مشترك للخطأ", remediationTips: "طمأنة المتعثرين بأن الخطأ مرحلة تعلم" },
      { title: "تذكير بالمفاهيم المتعثرة", durationMin: 10, teacherRole: "يلخص المفاهيم التي ظهر تعثرها في التقييم", learnerRole: "يعيد تنظيم مكتسباته حول المفاهيم", activity: "خرائط مفاهيمية سريعة على السبورة", tools: ["السبورة", "بطاقات المفاهيم"], assessment: "أسئلة شفهية موجهة", promptingQuestions: ["لخص المفهوم بكلماتك."], expectedOutput: "خريطة مفاهيمية جماعية", remediationTips: "مثال محلول قبل التطبيق" },
      { title: "نشاط تصحيحي جماعي", durationMin: 15, teacherRole: "يعرض الخطأ الشائع ويصححه جماعيًا خطوة بخطوة", learnerRole: "يشارك في التصحيح ويتعرف على معايير الإجابة السليمة", activity: "تصحيح جماعي لنموذج إجابة متعثر مقابل نموذج سليم", tools: ["نموذجا الإجابة"], assessment: "مناقشة موجهة", promptingQuestions: ["ما الفرق بين الإجابتين؟"], expectedOutput: "معايير إجابة سليمة معلنة", remediationTips: "إبراز معيار واحد في كل مرة" },
      { title: "عمل المجموعات — دعم الأقران", durationMin: 10, teacherRole: "يشكل مجموعات تضم متعثرين ومتفوقين ويوزع التمارين المكافئة", learnerRole: "المتعثر يحل بمساعدة قرينه والمتفوق يشرح", activity: "حل تمارين مكافئة للتقييم بمستوى أبسط درجة", tools: ["بطاقات التمارين"], assessment: "متابعة فردية", promptingQuestions: ["اشرح لزميلك كيف وصلت للنتيجة."], expectedOutput: "أوراق عمل مكتملة", remediationTips: "تدوير الأدوار داخل المجموعة" },
      { title: "تقويم العلاج", durationMin: 10, teacherRole: "يعرض وضعية إدماج مبسطة مكافئة ويتحقق من زوال التعثر", learnerRole: "ينجز الوضعية فرديًا", activity: `وضعية إدماج مبسطة تركّز على ${snapshot.weakest.label}`, tools: ["ورقة التقويم"], assessment: "مقارنة بمعايير الإجابة الأربعة", promptingQuestions: ["طبق ما صححناه اليوم."], expectedOutput: "ورقة تقويم فردية", remediationTips: "من لم يزل متعثرًا: متابعة فردية في الاستراحة" },
    ],
    keyTerms: [],
    assessment: "تقويم العلاج بوضعية مكافئة + مقارنة بمعايير الإجابة",
    summary: `مذكرة معالجة تستهدف ${snapshot.weakest.label} وفق تشخيص ${diagnosis.count} أوراق مصححة.`,
    meta_info: { provider: "preview-seed", note: "بيانات معاينة افتراضية", generatedAt: AT_BEFORE },
    pedagogicalScore: { score: 0, strengths: [], weaknesses: [], suggestions: [] },
    homework: "إنجاز وضعية إدماج مكافئة في الدفتر",
  });
  const remediationRes = await repo.createResource(userId, {
    id: randomUUID(), lessonId: history.lesson.id, userId, type: "lesson_plan", kind: "remediation",
    title: `مذكرة معالجة: ${META_HISTORY.sequence}`,
    content: { ...remediationPlan, remediationMeta: snapshot, approval: { status: "draft" } },
    isFavorite: false, tags: ["معالجة"],
  });
  resources += 1;

  /* تقويم التحقق (بعد) — ختم سلسلة موسع + فحص دلالي حقيقي */
  const reassessment = assessmentContent("formative", "تقويم التحقق 1 — بعد المعالجة", historyReassessmentQuestions(), 10, 12);
  const weakestKey = snapshot.weakest.key;
  const focus = checkReassessmentFocus(reassessment.questions as never, weakestKey, snapshot.weakest.label);
  const reassessContent: Record<string, unknown> = {
    ...reassessment,
    chain: {
      sourceType: "lesson_plan", sourceId: remediationRes.id, lessonId: history.lesson.id,
      target: "reassessment", sourceAssessmentId: examRes.id,
      weakestCriterion: snapshot.weakest.label, resolvedAt: AT_BEFORE,
    },
    reassessmentFocus: {
      weakestKey: focus.weakestKey, weakestLabel: focus.weakestLabel,
      passed: focus.passed, matchedQuestions: focus.matchedQuestions,
      matchedTerms: focus.matchedTerms, checkedBy: "reassessment-focus-v1",
    },
    approval: { status: "draft" },
  };
  const reassessRes = await repo.createResource(userId, {
    id: randomUUID(), lessonId: history.lesson.id, userId, type: "assessment", kind: "formative",
    title: "تقويم التحقق 1 — بعد المعالجة",
    content: reassessContent,
    isFavorite: false, tags: [],
  });
  resources += 1;

  const afterCorrections = [
    correction(FIXED.after.amin, reassessRes.id, reassessRes.title, "أمين بلحاج", 10, [3, 2, 2, 1], 8, [{ index: 1, score: 2.5, max: 3 }, { index: 2, score: 2, max: 2 }, { index: 3, score: 2, max: 3 }, { index: 4, score: 1.5, max: 2 }], AT_AFTER),
    correction(FIXED.after.sara, reassessRes.id, reassessRes.title, "سارة مرابط", 10, [3, 2, 2, 0.5], 7.5, [{ index: 1, score: 2.5, max: 3 }, { index: 2, score: 2, max: 2 }, { index: 3, score: 2, max: 3 }, { index: 4, score: 1, max: 2 }], AT_AFTER),
    correction(FIXED.after.yasin, reassessRes.id, reassessRes.title, "ياسين زروقي", 10, [1.5, 1, 1, 1], 4.5, [{ index: 1, score: 1, max: 3 }, { index: 2, score: 1, max: 2 }, { index: 3, score: 1.5, max: 3 }, { index: 4, score: 1, max: 2 }], AT_AFTER),
  ];

  /* حفظ تصحيحات الدرس (قبل + بعد) في المصدر + المرآة */
  const allHistoryCorrections = [...beforeCorrections, ...afterCorrections];
  await repo.updateLesson(userId, history.lesson.id, {
    meta: { ...META_HISTORY, corrections: allHistoryCorrections as unknown as Record<string, unknown>[] },
  });
  for (const c of allHistoryCorrections) {
    await repo.addCorrection(userId, {
      id: c.id, lessonId: history.lesson.id, assessmentId: c.assessmentId,
      assessmentTitle: c.assessmentTitle, studentName: c.studentName,
      maxPoints: c.maxPoints, result: c.result, variant: null, createdAt: c.createdAt,
    }).catch(() => false);
  }
  correctionsCount += allHistoryCorrections.length;

  /* ════ الدرس 2: الجغرافيا — تشخيص بلا معالجة ════ */
  const geo = await makeLesson(META_GEO);
  await repo.createResource(userId, {
    id: randomUUID(), lessonId: geo.lesson.id, userId, type: "lesson_plan", kind: null,
    title: `مذكرة: ${META_GEO.sequence}`,
    content: { ...geo.plan, approval: { status: "draft" } },
    isFavorite: false, tags: [],
  });
  resources += 1;

  const geoFormative = assessmentContent("formative", "تقويم مرحلي — السكان في الجزائر", geoFormativeQuestions(), 10, 15);
  const geoFormativeRes = await repo.createResource(userId, {
    id: randomUUID(), lessonId: geo.lesson.id, userId, type: "assessment", kind: "formative",
    title: "تقويم مرحلي — السكان في الجزائر",
    content: { ...geoFormative, approval: { status: "draft" } },
    isFavorite: false, tags: [],
  });
  resources += 1;

  const geoCorrections = [
    correction(FIXED.geo.amin, geoFormativeRes.id, geoFormativeRes.title, "أمين بلحاج", 10, [3, 2, 1.5, 1.5], 8, [{ index: 1, score: 3.5, max: 4 }, { index: 2, score: 3, max: 4 }, { index: 3, score: 1.5, max: 2 }], AT_GEO),
    correction(FIXED.geo.sara, geoFormativeRes.id, geoFormativeRes.title, "سارة مرابط", 10, [2.5, 2, 1.5, 1.5], 7.5, [{ index: 1, score: 3, max: 4 }, { index: 2, score: 3, max: 4 }, { index: 3, score: 1.5, max: 2 }], AT_GEO),
    correction(FIXED.geo.karim, geoFormativeRes.id, geoFormativeRes.title, "كريم بوعلام", 10, [1, 1.5, 1, 1.5], 5, [{ index: 1, score: 1.5, max: 4 }, { index: 2, score: 2, max: 4 }, { index: 3, score: 1.5, max: 2 }], AT_GEO),
  ];
  await repo.updateLesson(userId, geo.lesson.id, {
    meta: { ...META_GEO, corrections: geoCorrections as unknown as Record<string, unknown>[] },
  });
  for (const c of geoCorrections) {
    await repo.addCorrection(userId, {
      id: c.id, lessonId: geo.lesson.id, assessmentId: c.assessmentId,
      assessmentTitle: c.assessmentTitle, studentName: c.studentName,
      maxPoints: c.maxPoints, result: c.result, variant: null, createdAt: c.createdAt,
    }).catch(() => false);
  }
  correctionsCount += geoCorrections.length;

  /* ════ دفتر التنقيط — مرتبط بالفرض ════ */
  const gbColumns = defaultColumns();
  const devoirCol = { id: newMarkId(), kind: "devoir" as const, label: "الفرض الكتابي 1 — الثورة التحريرية", assessmentId: examRes.id };
  gbColumns.push(devoirCol);
  const students = [
    { id: newMarkId(), name: "أمين بلحاج", marks: { [devoirCol.id!]: 16, [(gbColumns.find(c => c.kind === "discipline")?.id ?? "")!]: 4, [(gbColumns.find(c => c.kind === "homework")?.id ?? "")!]: 4 } },
    { id: newMarkId(), name: "سارة مرابط", marks: { [devoirCol.id!]: 15, [(gbColumns.find(c => c.kind === "discipline")?.id ?? "")!]: 5, [(gbColumns.find(c => c.kind === "homework")?.id ?? "")!]: 5 } },
    { id: newMarkId(), name: "ياسين زروقي", marks: { [devoirCol.id!]: 9, [(gbColumns.find(c => c.kind === "discipline")?.id ?? "")!]: 3, [(gbColumns.find(c => c.kind === "homework")?.id ?? "")!]: 3 } },
    { id: newMarkId(), name: "كريم بوعلام", marks: { [devoirCol.id!]: 10, [(gbColumns.find(c => c.kind === "participation")?.id ?? "")!]: 4 } },
    { id: newMarkId(), name: "نبيلة حمودي", marks: { [devoirCol.id!]: 17, [(gbColumns.find(c => c.kind === "participation")?.id ?? "")!]: 5 } },
  ];
  const gbContent: GradebookContent = {
    columns: gbColumns,
    students,
    months: {}, reminders: [], attendance: {},
    seating: { rows: 4, cols: 5, seats: {} },
  };
  await repo.createGradebook(userId, {
    className: "4/1 (معاينة)",
    level: "4AM",
    semester: 1,
    content: gbContent,
  });

  return {
    lessons: 2,
    resources,
    corrections: correctionsCount,
    gradebooks: 1,
  };
}
