/**
 * محرك القوالب المحلي — مزود «تجريبي» يولّد بنى تعليمية سليمة بنيويًا
 * من مدخلات المعلم، بدون أي استدعاء خارجي.
 * النواتج مقاومة للمراجعة: كل مخرجاته موسومة بملاحظة واضحة في الواجهة.
 */
import type { AITask } from "./provider";
import type {
  LessonMeta,
  ObjectivesSet,
  Competency,
  LessonPlanContent,
  DailyMemoContent,
} from "@/schemas/lesson";
import { leanStrategyProfile } from "@/schemas/lesson";
import type { QuickSuggestInput, QuickSuggestion } from "@/schemas/lesson";
import type { ActiveCardContent } from "@/schemas/active-learning";
import type { MindMapContent } from "@/schemas/mind-map";
import type { ActivitiesContent, Activity, ActivitiesInput, ActivityType } from "@/schemas/activities";
import type { AssessmentContent, AssessmentInput, Question } from "@/schemas/assessment";
import type { RubricContent, RubricInput } from "@/schemas/rubric";
import { strategyLabels, type TeachingStrategy } from "@/data/strategies";
import { teacherGlossaryDefinition } from "@/data/teacher-glossary";
import { OFFICIAL_GLOSSARY_4AM, officialGlossary4am } from "@/data/official-glossary-4am";
import { strategyDisplayName } from "@/data/strategy-labels";
import { isSocialStudies } from "@/data/subject-families";
import { POPULATION_SERIES_TABLE, VERIFIED_FACTS } from "@/data/verified-facts";
import {
  topStrategyForMeta,
  buildStrategyProfileContent,
} from "@/lib/strategies/recommend";
import { referenceSituationsForTopic } from "@/data/reference-situations";
import { bemExamplesForTopic } from "@/data/bem-exams";
import { suggestedBankResources, bankCategoryLabels } from "@/data/resource-bank";
import { SITUATIONS, getSituations } from "@/data/situations";
import { getCompetencyData } from "@/data/competencies";
import { getCurriculumSituationForMeta } from "@/data/curriculum-map-lookup";
import {
  getAssessmentRule,
  getCombinedExamStructure,
  INTEGRATION_RUBRIC,
} from "@/data/assessment-rules";
import { buildExamSourcePack, fillQuestionsFromPacks } from "@/services/exam-source-pack";
import { evalVerb, VERB_FAMILY_LABEL, normalizeAr } from "@/services/verb-taxonomy";
import { levelShortFromName } from "@/lib/strategies/recommend";
import { integrationBloom } from "@/prompts/exam-simple-roles";
import { withScoringGrid } from "@/services/exam-rubric";

export const DEMO_NOTE =
  "هذا المحتوى مولَّد في الوضع التجريبي (محرك القوالب المحلي بدون مزود ذكاء اصطناعي) — راجعه وعدّله قبل الاستعمال الصفّي.";

const rid = () => Math.random().toString(36).slice(2, 10);

function officialTermsNear(meta: LessonMeta, max = 6): { term: string; definition: string }[] {
  const hay = `${meta.title} ${meta.sequence ?? ""} ${meta.unit ?? ""}`;
  const fromBank: { term: string; definition: string }[] = [];
  for (const term of Object.keys(OFFICIAL_GLOSSARY_4AM)) {
    const words = term.split(/\s+/).filter((w) => w.length >= 4);
    if (hay.includes(term) || words.some((w) => hay.includes(w))) {
      const definition = officialGlossary4am(term, meta.subject) ?? OFFICIAL_GLOSSARY_4AM[term]!;
      if (!fromBank.some((x) => x.term === term)) fromBank.push({ term, definition });
    }
    if (fromBank.length >= max) break;
  }
  return fromBank;
}

/* ============================================================
 * مساعدات عامة
 * ============================================================ */

/** توزيع مدة الحصة على نسب المراحل مع تدوير إلى مضاعفات 5 وتصحيح المجموع */
export function allocateDurations(total: number, ratios: number[]): number[] {
  // لا يمكن أن يقلّ عدد المراحل عن total/5 (كل مرحلة 5 دقائق على الأقل)
  const maxPhases = Math.max(1, Math.floor(total / 5));
  const active = ratios.slice(0, maxPhases);
  const rounded = active.map((r) => Math.max(5, Math.round((total * r) / 5) * 5));
  let sum = rounded.reduce((a, b) => a + b, 0);
  let guard = 0;
  while (sum !== total && guard < 500) {
    if (sum < total) {
      const i = indexOfMax(rounded);
      rounded[i] = (rounded[i] ?? 0) + 5;
    } else {
      const candidates = rounded
        .map((v, i) => [v, i] as const)
        .filter(([v]) => v > 5);
      if (candidates.length === 0) break;
      const [_, minI] = candidates.reduce((best, cur) => (cur[0] < best[0] ? cur : best));
      rounded[minI] = (rounded[minI] ?? 0) - 5;
    }
    sum = rounded.reduce((a, b) => a + b, 0);
    guard++;
  }
  return rounded;
}

function indexOfMax(arr: number[]): number {
  return arr.reduce((best, v, i) => (v > arr[best]! ? i : best), 0);
}

function isPrimary(level: string): boolean {
  return level.includes("ابتدائي");
}

/** اختيار استراتيجية أنسب حسب المادة ونوع الوضعية وعنوانها (في الوضع التجريبي) */
export function pickStrategy(meta: {
  subject: string;
  level?: string;
  title?: string;
  sequence?: string;
  unit?: string;
  situationType?: "learning" | "integration";
  situationKind?: "cognitive" | "methodological" | "affective" | "integration";
}): TeachingStrategy {
  return topStrategyForMeta(meta).strategy;
}

/* ============================================================
 * التوليد السريع (اقتراح الباقي)
 * ============================================================ */

/** مطابقة عنوان درس مع بنك الوضعيات الرسمي — لاستنتاج المقطع تلقائيًا
 *  المنهجية: المفتاح الرباعي — مطابقة تامة حصرًا (لا includes للانتماء)
 *  المصدر: SITUATIONS المحدثة من curriculum-map.json 144
 */
function matchOfficialSituation(input: {
  subject?: string;
  level?: string;
  title: string;
}): { segment: string; situation: string } | null {
  const levelId = levelShortFromName(input.level ?? "");
  if (!levelId) return null;
  const subjectKey = /جغراف/i.test(input.subject ?? "")
    ? "sub-geo"
    : /مدني/i.test(input.subject ?? "")
      ? "sub-civ"
      : "sub-hist";
  const bySubject = SITUATIONS[levelId]?.[subjectKey];
  if (!bySubject) return null;
  const title = input.title.trim();
  for (const [segment, situations] of Object.entries(bySubject)) {
    for (const s of situations) {
      // مطابقة تامة فقط — لا تشابه لغوي
      if (s.title.trim() === title) {
        return { segment, situation: s.title };
      }
    }
  }
  return null;
}

function suggestDemo(input: QuickSuggestInput): QuickSuggestion {
  const duration = isPrimary(input.level) ? 45 : input.cycle.includes("متوسط") ? 55 : 60;
  const top = topStrategyForMeta({ subject: input.subject, level: input.level, title: input.title });
  const strategy = top.strategy;
  // ابحث عن الوضعية في البرنامج الرسمي — لا نسأل الأستاذ عما نعرفه
  const match = matchOfficialSituation({ subject: input.subject, level: input.level, title: input.title });
  const unit = match?.segment ?? "";
  const comp = match
    ? getCompetencyData(levelShortFromName(input.level ?? ""), input.subject, unit)
    : { comprehensive: "", final: "" };
  const meta: LessonMeta = {
    country: input.country,
    systemId: undefined,
    cycle: input.cycle,
    level: input.level,
    subject: input.subject,
    unit,
    sequence: "",
    domain: comp.final || "",
    title: input.title,
    durationMin: duration,
    learnerCount: 32,
  };
  return {
    unit,
    domain: comp.final || comp.comprehensive || "",
    durationMin: duration,
    learnerCount: 32,
    objectives: objectivesDemo(
      meta,
      comp.final || (input as { competency?: { target?: string } }).competency?.target,
    ),
    competency: comp.final
      ? {
          ...competencyDemo(meta),
          target: comp.final,
          finals: [comp.comprehensive].filter(Boolean),
        }
      : competencyDemo(meta),
    strategy,
    rationale:
      top.rationale ||
      `اقتراح تلقائي مناسب لمادة «${input.subject}» في ${input.level}. يمكنك تعديل كل التفاصيل قبل التوليد.`,
  };
}

/* ============================================================
 * الأهداف
 * ============================================================ */

export function objectivesDemo(meta: LessonMeta, officialCompetency?: string): ObjectivesSet {
  const t = meta.title;
  const comp = officialCompetency || "";
  // 1) إن وُجدت في الخريطة المهيكلة 144 — استخدم عناصرها الحقيقية (لا حشو)
  const cur = getCurriculumSituationForMeta(meta);
  if (cur && cur.learningElements.length > 0) {
    const les = cur.learningElements;
    const cogCount = Math.min(3, les.length);
    const cognitive = les.slice(0, cogCount).map((le, i) => ({
      text: i === 0 ? `يذكر: ${le}` : i === 1 ? `يشرح: ${le}` : `يوظف: ${le}`,
      bloom: (i === 0 ? "remember" : i === 1 ? "understand" : "apply") as ObjectivesSet["cognitive"][number]["bloom"],
    }));
    // أكمل إلى 3 إن لزم
    while (cognitive.length < 3) {
      cognitive.push({ text: `يوظف مكتسباته حول «${t}» في وضعية دالة`, bloom: "apply" as const });
    }
    const skill = [
      { text: `يحلل سندات «${t}» (${cur.resources.slice(0, 2).join("، ")}) ويستخرج معطيات منظمة`, bloom: "analyze" as const },
      { text: `ينتج تركيبًا (جدول/خريطة) يجيب عن مطلوب «${t}» — النشاط: ${cur.activity.slice(0, 80)}`, bloom: "synthesize" as const },
    ];
    const affective = [
      { text: `يتعاون مع أقرانه أثناء «${t}» باحترام قواعد العمل الجماعي`, bloom: "evaluate" as const },
      { text: `يقدّر قيمة ${cur.compositeCompetency ? cur.compositeCompetency.slice(0, 60) : t} وطنيًا`, bloom: "understand" as const },
    ];
    return { cognitive, skill, affective };
  }
  // 2) إن وُجدت كفاءة رسمية — صُغ الأهداف لخدمتها تحديدًا
  if (comp) {
    return {
      cognitive: [
        { text: `يتعرّف المفاهيم الأساسية في «${t}» المطلوبة لتحقيق: ${comp.slice(0, 80)}…`, bloom: "remember" },
        { text: `يشرح العلاقة بين عناصر «${t}» موظّفًا المصطلحات المناسبة لمادة ${meta.subject}.`, bloom: "understand" },
        { text: `يوظّف مكتسباته حول «${t}» في معالجة وضعية دالة من محيطه.`, bloom: "apply" },
      ],
      skill: [
        { text: `يحلّل سندات مرتبطة بـ«${t}» (وثيقة، خريطة، جدول) ويستخلص معطيات منظمة.`, bloom: "analyze" },
        { text: `ينتج تركيبًا معرفيًا يجيب من خلاله عن مطلوب الوضعية بتنظيم ومنهجية.`, bloom: "synthesize" },
      ],
      affective: [
        { text: `يتعاون مع أقرانه باحترام قواعد العمل الجماعي أثناء إنجاز أنشطة «${t}».`, bloom: "evaluate" },
        { text: `يقدّر أهمية ما تعلّمه في «${t}» لفهم محيطه المحلي والوطني.`, bloom: "understand" },
      ],
    };
  }
  // بلا كفاءة رسمية — القالب العام
  return {
    cognitive: [
      { text: `يتعرّف مفهوم «${t}» ويحدّد عناصره الأساسية.`, bloom: "remember" },
      { text: `يشرح «${t}» بأسلوبه الخاص مع التمثيل بأمثلة من محيطه.`, bloom: "understand" },
      { text: `يوظّف مكتسباته حول «${t}» في حلّ وضعيات تعلّمية بسيطة.`, bloom: "apply" },
    ],
    skill: [
      { text: `يحلّل معطيات مرتبطة بـ«${t}» ويستخلص منها نتائج منظمة.`, bloom: "analyze" },
      { text: `ينجز تركيبًا معرفيًا (خريطة/ملخصًا) يلخّص محاور «${t}».`, bloom: "synthesize" },
    ],
    affective: [
      { text: `يتعاون مع أقرانه أثناء إنجاز الأنشطة المتعلقة بـ«${t}» باحترام قواعد العمل الجماعي.`, bloom: "evaluate" },
      { text: `يقدّر أهمية «${t}» في حياته اليومية وفي مادة ${meta.subject}.`, bloom: "understand" },
    ],
  };
}

/* ============================================================
 * الكفاءة
 * ============================================================ */

export function competencyDemo(meta: LessonMeta): Competency {
  const cur = getCurriculumSituationForMeta(meta);
  if (cur) {
    // من الخريطة 144 — النص الرسمي مع المصدر
    return {
      target: cur.competency,
      finals: [cur.compositeCompetency].filter(Boolean),
      components: cur.learningElements.slice(0, 3),
      knowledgeResources: cur.resources,
      methodologicalResources: cur.sources,
    };
  }
  const t = meta.title;
  return {
    target: `توظيف الموارد المعرفية والمنهجية المتعلقة بـ«${t}» في حلّ وضعيات إدماجية ذات دلالة من محيط المتعلم.`,
    finals: [
      `يتصرّف المتعلم بصفة إيجابية تجاه قضايا محيطه موظّفًا مكتسباته حول «${t}».`,
    ],
    components: [
      `فهم المفاهيم الأساسية لـ«${t}»`,
      `توظيف المصطلحات المرتبطة بالدرس في سياقات جديدة`,
      `تحليل وضعيات وتقديم حلول مناسبة`,
    ],
    knowledgeResources: [
      `المفاهيم والمصطلحات المرتبطة بـ«${t}»`,
      "المكتسبات القبلية للمتعلمين",
      "المعطيات الواردة في الكتاب المدرسي",
    ],
    methodologicalResources: [
      "منهجية تحليل الوثائق والمعطيات",
      "تنظيم العمل الجماعي وتوزيع الأدوار",
      "تقنيات العرض والتقويم الذاتي",
    ],
  };
}

/* ============================================================
 * مذكرة الدرس
 * ============================================================ */

interface LessonPlanDemoInput {
  meta: LessonMeta;
  objectives: ObjectivesSet;
  competency: Competency;
  strategy: string;
}


/** الفروق الفردية — تكييف محلي بلا مزود (الوضع التجريبي) */
export function differentiateDemo(
  resourceType: "assessment" | "activities",
  baseContent: unknown,
  variant: "support" | "enrichment",
): unknown {
  const label = variant === "support" ? "نسخة الدعم" : "نسخة الإثراء";
  const base = baseContent as {
    kind?: string;
    title?: string;
    instructions?: string;
    durationMin?: number;
    totalPoints?: number;
    questions?: Record<string, unknown>[];
    items?: Record<string, unknown>[];
  };

  if (resourceType === "assessment" && base.questions) {
    const questions =
      variant === "support"
        ? base.questions.slice(0, Math.max(2, Math.ceil(base.questions.length / 2))).map((q) => ({
            ...q,
            text: `📌 تذكّر أولًا ما درسته، ثم أجب: ${String(q.text ?? "").slice(0, 160)}`,
            points: Math.max(1, Math.round((q.points as number ?? 2) / 2)),
          }))
        : [
            ...base.questions,
            {
              id: rid(),
              type: "analytical",
              text: `تحدٍّ إضافي: حلّل الموضوع من زاوية معاصرة (بيئية أو اقتصادية) واقترح حلًّا مبتكرًا معللًا.`,
              answer: "تحليل نقدي معلل + اقتراح حل مبتكر + توظيف موارد الدرس ومكتسبات سابقة.",
              points: 3,
              bloom: "evaluate",
              difficulty: "hard",
              part: 1,
            },
          ];
    const total = questions.reduce((a, q) => a + ((q.points as number) ?? 0), 0);
    return {
      kind: base.kind ?? "formative",
      title: `${label}: ${base.title ?? "تقويم"}`,
      instructions:
        variant === "support"
          ? "خذ وقتك: اقرأ كل سؤال مرتين، واستعن بالتذكير قبل الإجابة — المهم أن تفهم وتحاول."
          : "أسئلة التحدي تنتظرك: حلل، علل، واقترح — توظيف الموارد والمكتسبات معًا.",
      durationMin: base.durationMin ?? 20,
      totalPoints: total,
      questions,
      meta_info: { provider: "demo", model: "template-engine-v1", note: DEMO_NOTE, generatedAt: new Date().toISOString() },
    };
  }

  if (base.items) {
    const items =
      variant === "support"
        ? base.items.slice(0, Math.max(2, Math.ceil(base.items.length / 2))).map((a) => ({
            ...a,
            difficulty: "easy",
            instructions: ["📌 تذكّر المفهوم أولًا", ...(Array.isArray(a.instructions) ? a.instructions.slice(0, 2) : [])],
          }))
        : [
            ...base.items,
            {
              id: rid(),
              title: "مهمة بحث المتحدين",
              type: "research",
              durationMin: 15,
              difficulty: "hard",
              description: "ابحث في الكتاب أو مصدر موثوق عن معطى إضافي حول الموضوع واستعمله في مهمة إبداعية من تصميمك.",
              instructions: ["حدد المصدر", "استخرج ثلاث معطيات", "وظفها في منتج من اختيارك (فقرة، خطاطة، عرض)"],
              materials: ["الكتاب المدرسي", "مصدر موثوق"],
            },
          ];
    return {
      objective: (base as { objective?: string }).objective ?? "",
      items,
      meta_info: { provider: "demo", model: "template-engine-v1", note: DEMO_NOTE, generatedAt: new Date().toISOString() },
    };
  }

  return baseContent;
}

/** سندات حقيقية مقترحة من بنك الزملاء (تُرفق بالمذكرة حتميًا) */
function bankResourcesDemo(meta: LessonMeta): LessonPlanContent["bankResources"] {
  return suggestedBankResources({
    level: meta.level,
    subject: meta.subject,
    title: meta.sequence || meta.title,
    count: 5,
  }).map((r) => ({
    title: r.title,
    url: r.url,
    description: r.description,
    category: bankCategoryLabels[r.category]?.label ?? "",
  }));
}


/* ═══ استخراج التعليمات من الوضعية المرجعية الحقيقية ═══
   الوضعيات المرجعية تحتوي على تعليمات مرقمة داخل النص
   (مثال: "1- عرّف... 2- عدد... 3- اذكر...") — نستخرجها مباشرة */
function extractInstructions(
  entry: string,
  partial: string | undefined,
  title: string,
): DailyMemoContent["instructions"] {
  /* جرّب استخراج التعليمات المرقمة (1- xxx 2- xxx أو 1) xxx 2) xxx) */
  const numbered = entry.match(/\d+[\s)\-–—]*[^\d]{8,120}(?=[.؛]?\s*\d+[\s)\-–—]|$)/g);
  if (numbered && numbered.length >= 2) {
    return numbered.slice(0, 4).map((raw, i) => {
      const clean = raw.replace(/^\d+[\s)\-–—]*/, "").trim().replace(/[.؛]\s*$/, "");
      return {
        text: clean.length > 5 ? clean : `استنادًا إلى السندات: ${clean}`,
        sources: "سندات الكتاب المدرسي + الوثائق المرافقة للوضعية",
        knowledge: `المعطيات المتعلقة بـ«${title}».`,
        concepts: [title],
        indicators: `يحقق التعليمة ${i + 1} بدقة`,
      };
    });
  }
  /* لا تعليمات مرقمة — الوضعية الجزئية ثم البنية المعيارية */
  const result: DailyMemoContent["instructions"] = [];
  if (partial && partial.length > 30) {
    result.push({
      text: partial.slice(0, 200),
      sources: "سندات الوضعية-المشكلة الجزئية",
      knowledge: `المعطيات الأساسية حول ${title}.`,
      concepts: [title],
      indicators: "يستخرج المعطيات من السند",
    });
  }
  const templates = [
    {
      text: `استنادًا إلى سندات الكتاب المدرسي الخاصة بـ«${title}»، استخرج المعلومات الأساسية.`,
      sources: "سندات الكتاب المدرسي للوضعية",
      knowledge: `المعطيات الأساسية حول ${title}.`,
      concepts: [title],
      indicators: "يستخرج المعطيات من السند",
    },
    {
      text: "حلّل المعطيات المستخرجة ونظّمها في جدول أو خطاطة.",
      sources: "الوثائق والخرائط المرافقة للوضعية",
      knowledge: "التنظيم والمقارنة والربط بين المعطيات.",
      concepts: ["التحليل", "التركيب"],
      indicators: "ينظّم المعطيات ويربط بينها",
    },
    {
      text: "استنتج الخلاصة العامة وقدمها كتابيًا.",
      sources: "مجموع السندات المدروسة",
      knowledge: "الاستخلاص والصياغة السليمة.",
      concepts: ["الاستنتاج"],
      indicators: "يصوغ استنتاجًا سليمًا",
    },
  ];
  while (result.length < 3) result.push(templates[result.length]!);
  return result.slice(0, 4);
}

/** مذكرة يومية رسمية — الأولوية للخريطة المهيكلة 144 (المفتاح الرباعي) */
/** قرار الأستاذ 2026-10-15 (بند 3): زمن لكل تعليمة — يقترحه المولّد بتوزيع
 * زمن مرحلة البناء على التعليمات بالتساوي (باقي القسمة للأخيرة). حسابٌ
 * تخطيطي لا اختلاق: الاستراتيجية تبقى لقلم الأستاذ في المحرر. */
export function distributeInstructionTimes(memo: DailyMemoContent, durationMin: number): DailyMemoContent {
  const n = memo.instructions.length;
  if (!n) return memo;
  const ratios = durationMin >= 60 ? [0.15, 0.4, 0.15, 0.1, 0.1, 0.1] : [0.15, 0.5, 0.15, 0.1, 0.1];
  const build = allocateDurations(durationMin, ratios)[1] ?? 0;
  const base = Math.floor(build / n);
  const rem = build - base * n;
  return {
    ...memo,
    instructions: memo.instructions.map((ins, i) => ({
      ...ins,
      durationMin: (ins.durationMin ?? 0) > 0 ? ins.durationMin : base + (i === n - 1 ? rem : 0),
    })),
  };
}

export function dailyMemoDemo(meta: LessonMeta, strategy: string): DailyMemoContent {
  return distributeInstructionTimes(dailyMemoDemoRaw(meta, strategy), meta.durationMin);
}

function dailyMemoDemoRaw(meta: LessonMeta, strategy: string): DailyMemoContent {
  // 1) الخريطة المهيكلة 144 — النص الرسمي مع المصدر (لا حشو)
  const cur = getCurriculumSituationForMeta(meta);
  if (cur) {
    const t = cur.situationTitle;
    return {
      competencyComponent: cur.competency,
      product: `${cur.activity} — المصدر: ${cur.sourceRef} (${cur.verifiedFrom}) — [${cur.provenance}]`,
      entrySituation: `في إطار دراسة «${t}» ضمن ${cur.unitTitle} (${cur.unitDuration})، طُلب منك إنجاز: ${cur.learningElements[0] ?? t} — بالاستناد إلى ${cur.resources.join("، ")} والمصادر ${cur.sources.join("، ")} — ${cur.relation}`,
      partialSituations: cur.learningElements.slice(1, 3),
      instructions: cur.learningElements.slice(0, 4).map((le, i) => ({
        text: le,
        sources: cur.resources[i % cur.resources.length] ?? cur.sources[0] ?? "الكتاب المدرسي",
        knowledge: le,
        concepts: [t],
        indicators: `يحقق عنصر ${i + 1}: ${le.slice(0, 40)}...`,
      })),
      integrationSituation: cur.isIntegration
        ? `إدماج كلي لمقطع «${cur.unitTitle}»: ${cur.activity} — توظيف كل موارد المقطع (${cur.resources.join("، ")})`
        : `وضعية إدماج جزئي: بعد «${t}»، ${cur.activity} — بالاستناد إلى ${cur.sources[0] ?? "السندات المدروسة"}`,
    };
  }
  /* 2) الوضعيات المرجعية لنفس الدرس تحديدًا (نفس المستوى + المادة + العنوان)
     — لا نأخذ وضعية درس آخر من نفس المقطع (منع الخلط بين الوضعيات المستقلة) */
  const topicRefs = referenceSituationsForTopic({
    subject: meta.subject,
    level: levelShortFromName(meta.level),
    topic: meta.sequence || meta.title,
    count: 4,
  });
  const launchRef = topicRefs.find((r) => r.kind === "launch");
  const partialRef = topicRefs.find((r) => r.kind === "partial");
  const example =
    launchRef && launchRef.text.length > 40
      ? launchRef.text
      : topicRefs[0] && topicRefs[0]!.text.length > 40
        ? topicRefs[0]!.text
        : undefined;
  const partial = partialRef?.text;
  const t = meta.title;
  const stratAr = strategyDisplayName(strategy) || strategy.replace(/_/g, " ");
  const noBankNote = `لا سند مكتوب في بنك نبراس لوضعية «${t}». انسخ فقرة الوثيقة من الكتاب المدرسي إلى خانة الوضعية قبل الحصة — لا تعتمد هذا القالب وحده.`;
  return {
    competencyComponent: `يتمرس على أدوات مادة ${meta.subject} من خلال وضعية «${t}» وفق استراتيجية ${stratAr}.`,
    product: "أثر كتابي: إجابة منظمة عن التعليمات في الدفتر (تعريفات، تصنيف في جدول، استنتاج).",
    /* الأولوية: الوضعية الحقيقية من مذكرات الأساتذة ← ثم المحيط ← ثم البنية العامة */
    entrySituation:
      (example && example.length > 40)
        ? example
        : noBankNote,
    partialSituations: partial ? [partial] : [],
    /* التعليمات من الوضعية الحقيقية إن وُجدت — بنك المذكرات المرجعية */
    instructions:
      example && example.length > 40
        ? extractInstructions(example, partial, t)
        : [
            {
              text: noBankNote,
              sources: "الكتاب المدرسي للوضعية",
              knowledge: t,
              concepts: [t],
              indicators: "يلصق سند الكتاب قبل الاعتماد الصفّي",
            },
          ],
    /* وضعية الإدماج: وضعية BEM حقيقية لنفس الموضوع (4AM فقط) — وإلا وضعية
       إدماج جزئي مبنية على موارد الدرس نفسه (لا تُقحم مواضيع مستوى آخر) */
    integrationSituation: (() => {
      if (levelShortFromName(meta.level) === "4AM") {
        const bems = bemExamplesForTopic(meta.subject, meta.sequence || t, 1);
        if (bems.length > 0) {
          const b = bems[0]!;
          return `وضعية إدماج (من دورة BEM ${b.year} — موضوعها «${b.topics.join("، ")}»): ${b.context.slice(0, 120)}… — ${b.instruction.slice(0, 100)}`;
        }
      }
      return example && example.length > 40
        ? `وضعية إدماج جزئي: بعد «${t}»، حرّر فقرة توظّف سند الكتاب والمصطلحات المدروسة دون اختراع وثيقة.`
        : noBankNote;
    })(),
  };
}

export function lessonPlanDemo(input: LessonPlanDemoInput): LessonPlanContent {
  const { meta, objectives, competency, strategy } = input;
  const stratLabel = strategyDisplayName(strategy) || strategyLabels.cooperative_learning!;
  const t = meta.title;

  /* قوالب خاصة بالاجتماعيات: بنية الوضعيات والسندات */
  if (isSocialStudies(meta.subject)) {
    const integration = meta.situationType === "integration";
    const segLabel = meta.unit || "المقطع";
    const cur = getCurriculumSituationForMeta(meta);
    const terms = officialTermsNear(meta, 4);
    const term0 = terms[0]?.term ?? t;
    const le0 = cur?.learningElements[0];
    const res0 = cur?.resources[0] ?? cur?.sources[0];
    const socialTitles = integration
      ? ["تقديم وضعية الإدماج والتعليمات", "تنشيط الموارد وتوظيفها", "إنجاز المهمة المركبة", "التقويم بالمعايير", "الخلاصة"]
      : ["تقديم الوضعية وإثارة المشكلة", "بناء التعلمات باستثمار السندات", "التركيب والخلاصة", "التقويم والمعالجة"];
    const socialRatios = integration ? [0.15, 0.25, 0.35, 0.15, 0.1] : [0.2, 0.45, 0.2, 0.15];
    const socialDurations = allocateDurations(meta.durationMin, socialRatios);
    const support = integration
      ? "وضعية إدماج مركبة تجمع موارد المقطع كاملة"
      : "سند مناسب للموضوع (نص/وثيقة/جدول/خريطة/مبيان) مع تعليمات دقيقة";
    const phases = socialTitles.map((title, i) => ({
      id: rid(),
      title,
      durationMin: socialDurations[i] ?? 10,
      teacherRole: integration
        ? "يقدم وضعية الإدماج وشرائحها (السياق، السند، التعليمات، أعباء العمل) ويوزع الأدوار وفق معايير التقويم المعلنة."
        : title.includes("تقديم")
          ? `يعرض السند ويطرح مشكلة دالة مرتبطة بـ«${t}» ضمن ${segLabel}، ويثير تساؤلات المتعلمين.`
          : title.includes("بناء")
            ? `يوجه استثمار السندات (قراءة، تحليل، مقارنة) ويصحح المفاهيم ويدون الخلاصات على السبورة حول «${t}».`
            : title.includes("تركيب")
              ? "يقود بناء خطاطة تركيبية جماعية تلخص المفاهيم والمصطلحات الأساسية."
              : "يتحقق من بلوغ الأهداف بأسئلة تقويمية متدرجة ويعالج التعثرات فورًا.",
      learnerRole: integration
        ? "يوظف مكتسبات المقطع كلها في حل الوضعية المركبة، فرديًا أو ضمن مجموعة، وفق التعليمات."
        : title.includes("تقديم")
          ? "يتأمل السند ويصوغ فرضيات وأسئلة حول المشكلة المطروحة."
          : title.includes("بناء")
            ? "يستخرج المعطيات من السندات، يناقش مع مجموعته، ويدون النتائج."
            : title.includes("تركيب")
              ? "يبني الخطاطة/الخلاصة بأسلوبه ويكتبها في دفتره."
              : "يجيب عن أسئلة التقويم ويشارك في التصحيح الجماعي.",
      activity: integration
        ? cur
          ? `إنجاز إدماج: ${cur.activity} — موارد: ${(cur.resources.slice(0, 3) || []).join("، ")}.`
          : `إدماج «${t}»: لا مهمة مكتوبة في البنك — صغ المهمة من الكتاب لا من هذا السطر وحده.`
        : title.includes("تقديم")
          ? cur && res0
            ? `انطلاق من السند: ${res0}${le0 ? ` — المطلوب: ${le0}` : ""}.`
            : `لا سند في بنك نبراس لـ«${t}» — افتح الكتاب على الوضعية قبل إثارة المشكلة.`
          : title.includes("بناء")
            ? cur
              ? `استثمار: ${(cur.learningElements.slice(0, 2) || [term0]).join("؛ ")}.`
              : `بناء حول «${term0}» من سند الكتاب فقط — لا تختلق وثيقة.`
            : title.includes("تركيب")
              ? terms.length
                ? `خطاطة على السبورة: ${terms.map((x) => x.term).join("، ")}.`
                : "خلاصة من مصطلحات الكتاب لا من قالب عام."
              : terms[0]
                ? `تقويم شفهي: ما المقصود بـ«${term0}»؟`
                : "تقويم من أسئلة الكتاب لا من قالب فارغ.",
      tools: ["السندات والوثائق", "السبورة", "الكتاب المدرسي", "دفتر المتعلم"],
      assessment: title.includes("التقويم")
        ? "تقويم مرحلي بأسئلة مباشرة وفهم، مع معالجة فورية."
        : "ملاحظة وتوجيه أثناء استثمار السندات.",
      /* P7 «الدرس أولًا» — عناصر التدريس الفعلي في كل مرحلة */
      promptingQuestions: title.includes("تقديم")
        ? [`ماذا تلاحظون في هذا السند المتعلق بـ«${t}»؟`, `ما المشكلة التي يطرحها؟`]
        : title.includes("بناء")
          ? [`استخرجوا المعطيات الأساسية من السند.`, `ما العلاقة بين هذه المعطيات و«${t}»؟`]
          : title.includes("تركيب")
            ? [`لخصوا خلاصة المرحلة في سطرين.`]
            : [`أجب عن الأسئلة ثم صحح مع القسم.`],
      expectedOutput: title.includes("تقديم")
        ? "فرضيات وأسئلة المتعلمين حول المشكلة المطروحة."
        : title.includes("بناء")
          ? "معطيات منظمة (جدول/خطاطة) من استثمار السندات."
          : title.includes("تركيب")
            ? "خلاصة تركيبية مكتوبة في الدفتر."
            : "أجوبة التقويم مع تصحيح جماعي.",
      remediationTips: title.includes("بناء")
        ? "تبسيط السند وإعادة صياغة السؤال، ثم عمل ثنائي قصير قبل الجماعي."
        : "توجيه فردي بملاحظة الأستاذ أثناء الإنجاز.",
    }));
    return {
      meta: { ...meta },
      competency,
      objectives,
      prerequisites: [`المكتسبات السابقة المرتبطة بـ${segLabel} في ${meta.subject}`],
      materials: ["الوثائق والسندات المرافقة للوضعية", "الكتاب المدرسي", "السبورة", "أدوات الرسم والخرائط"],
      teachingMethods: [stratLabel, "التعلم بالوضعيات المشكلات", "استثمار الوثائق والسندات", "الحوار والمناقشة"],
      /* P7: سطر الربط فقط — التفاصيل في بطاقة الاستراتيجية المستقلة */
      strategyProfile: leanStrategyProfile(
        buildStrategyProfileContent(strategy, {
          subject: meta.subject,
          level: meta.level,
          title: meta.title,
          sequence: meta.sequence,
          unit: meta.unit,
        }).name,
        "رُشِّحت من طبيعة الوضعية — التفاصيل في بطاقة الاستراتيجية.",
      ),
      dailyMemo: dailyMemoDemo(meta, stratLabel),
      bankResources: bankResourcesDemo(meta),
      phases,
      assessment: "تقويم مرحلي بكل وضعية + تقويم بخطة معايير عند الإدماج، مع معالجة فورية للأخطاء.",
      summary: `تناولت الوضعية «${t}» ضمن ${segLabel} في مادة ${meta.subject} انطلاقًا من ${support}، وبُنيت التعلمات باستثمار السندات ثم رُكبت في خلاصة قبل التقويم.`,
      keyTerms: keyTermsDemo(meta),
      meta_info: {
        provider: "demo",
        model: "template-engine-v1",
        note: DEMO_NOTE,
        generatedAt: new Date().toISOString(),
      },
      pedagogicalScore: { score: 0, strengths: [], weaknesses: [], suggestions: [] },
    };
  }

  const includesRemediation = meta.durationMin >= 60;
  const ratios = includesRemediation
    ? [0.15, 0.4, 0.15, 0.1, 0.1, 0.1]
    : [0.15, 0.5, 0.15, 0.1, 0.1];
  const durations = allocateDurations(meta.durationMin, ratios);

  const phaseTitles = includesRemediation
    ? ["وضعية الانطلاق", "بناء التعلمات", "الاستثمار والتطبيق", "التقويم", "المعالجة", "الخلاصة"]
    : ["وضعية الانطلاق", "بناء التعلمات", "الاستثمار والتطبيق", "التقويم", "الخلاصة"];

  const firstObjective = objectives.cognitive[0]?.text ?? `يتعرّف مفهوم «${t}»`;
  const skillObjective = objectives.skill[0]?.text ?? `يوظّف «${t}» في وضعيات بسيطة`;

  const phaseBodies: Record<string, { teacherRole: string; learnerRole: string; activity: string; tools: string[]; assessment: string }> = {
    "وضعية الانطلاق": {
      teacherRole: "يرحّب بالمتعلّمين ويتحقّق من الحضور، ثم يطرح وضعية انطلاق دالة مرتبطة بمحيط المتعلّمين لإثارة الفضول وربط المكتسبات القبلية بالدرس الجديد.",
      learnerRole: "يستحضر مكتسباته القبلية ويشارك في النقاش حول الوضعية المطروحة، ويصوغ توقعاته حول موضوع الدرس.",
      activity: `مناقشة تمهيدية حول السؤال: «ما علاقة «${t}» بحياتنا اليومية؟» مع تدوين الملاحظات على السبورة وتنظيم الأفكار.`,
      tools: ["السبورة", "المدونة الجدارية", "صور/وثائق من المحيط"],
      assessment: "تقويم تشخيصي شفهي سريع لتحديد المكتسبات القبلية.",
    },
    "بناء التعلمات": {
      teacherRole: `يشكّل المجموعات ويوزّع الأدوار وفق استراتيجية «${stratLabel}»، يطرح الأسئلة المحفّزة، يوجّه المتعلّمين دون تقديم الحلول الجاهزة، ويلاحظ تقدّم كل مجموعة.`,
      learnerRole: `يعمل ضمن مجموعته وفق استراتيجية «${stratLabel}»: يبحث، يناقش، يدوّن، ويبني تعلماته حول «${t}» بمساعدة أقرانه.`,
      activity: `نشاط تعلم نشط حول «${t}» يُنجَز وفق «${stratLabel}»: استثمار الوثائق والمعطيات، صياغة الاستنتاجات، وعرضها أمام القسم. الهدف المستهدف: ${firstObjective}`,
      tools: ["الكتاب المدرسي", "أوراق العمل", "السبورة", "أدوات العرض"],
      assessment: "ملاحظة أداء المتعلمين خلال العمل ومتابعة منتجات المجموعات.",
    },
    "الاستثمار والتطبيق": {
      teacherRole: "يقترح تمارين ووضعيات تطبيقية متدرّجة الصعوبة، يصحّح بحضور المتعلمين ويعالج الأخطاء الشائعة فورًا.",
      learnerRole: "ينجز التمارين فرديًا أو ثنائيًا، يوظّف ما اكتسبه، ويشارك في التصحيح الجماعي مع تعليل إجاباته.",
      activity: `إنجاز وضعية إدماجية تطبيقية حول «${t}»: ${skillObjective}`,
      tools: ["تمارين الكتاب", "أوراق العمل", "الدفاتر"],
      assessment: "تصحيح جماعي مع تعليل، وتقويم فردي لعدد من المتعلمين.",
    },
    "التقويم": {
      teacherRole: "يوزّع شبكة تقويم قصيرة (أسئلة مباشرة وفهم وتطبيق) ويمنح الوقت الكافي، ثم يصحّح مع عرض عناصر الإجابة.",
      learnerRole: "يجيب عن أسئلة التقويم التكويني فرديًا، ثم يشارك في التصحيح ويقيّم أداءه الذاتي.",
      activity: "تقويم تكويني كتابي قصير يغطي أهداف الدرس الثلاثة الأولى.",
      tools: ["ورقة التقويم", "السبورة"],
      assessment: "تقويم تكويني كتابي مع تصحيح فوري وتسجيل النتائج.",
    },
    "المعالجة": {
      teacherRole: "يحدّد المتعلمين المتعثرين ويعيد توجيههم بوسائل بديلة، ويكلف المتفوقين بمهام إثرائية.",
      learnerRole: "يعيد إنجاز المهمة بطرح مختلف مع دعم من الأستاذ أو الأقران.",
      activity: "أنشطة علاجية مكيفة حسب نتائج التقويم + أنشطة إثرائية للمتفوقين.",
      tools: ["بطاقات علاجية", "تمارين إضافية"],
      assessment: "متابعة فردية لتحقق من تجاوز التعثرات.",
    },
    "الخلاصة": {
      teacherRole: "يوجه المتعلمين لبناء خلاصة جماعية للدرس ويحرص على تدوينها في الدفاتر.",
      learnerRole: "يصوغ الخلاصة بأسلوبه ويكتبها في دفتره.",
      activity: `بناء خلاصة تركيبية لـ«${t}» بمشاركة القسم (خريطة ذهنية مبسطة على السبورة).`,
      tools: ["السبورة", "الدفاتر"],
      assessment: "تحقق سريع من ضبط عناصر الخلاصة.",
    },
  };

  const phases = phaseTitles.map((title, i) => ({
    id: rid(),
    title,
    durationMin: durations[i] ?? 10,
    ...(phaseBodies[title] ?? phaseBodies["بناء التعلمات"]!),
        /* P7 «الدرس أولًا» — عناصر التدريس الفعلي */
      promptingQuestions: title.includes("انطلاق") || title.includes("تمهيد")
        ? [`ماذا تعرفون عن «${t}»؟`, `ما المشكلة المطروحة؟`]
        : title.includes("بناء")
          ? [`استخرجوا الفكرة الأساسية.`, `عللوا ما لاحظتموه.`]
          : title.includes("تقويم")
            ? [`أجب ثم صحح مع زميلك.`]
            : [`لخص ما تعلمته في سطر.`],
      expectedOutput: title.includes("انطلاق") || title.includes("تمهيد")
        ? "مكتسبات قبلية وفرضيات."
        : title.includes("بناء")
          ? "معطيات وخلاصات مرحلية."
          : title.includes("تقويم")
            ? "أجوبة التقويم مصححة."
            : "خلاصة مكتوبة.",
      remediationTips: "إعادة صياغة الطلب ومثال موجه، ثم متابعة فردية.",
    }));

  return {
    meta: { ...meta },
    competency,
    objectives,
    prerequisites: [
      `المكتسبات القبلية المرتبطة بمقطع «${meta.unit || t}»`,
      "التمكن من القراءة والكتابة بما يناسب المستوى",
      "معرفة قواعد العمل ضمن المجموعات",
    ],
    materials: ["الكتاب المدرسي", "السبورة", "أوراق العمل", "وسائل بصرية مرتبطة بالدرس"],
    teachingMethods: [stratLabel, "الحوار والمناقشة", "العمل بالوضعيات المشكلة", "التعلم بالأنشطة"],
    /* P7: سطر الربط فقط */
    strategyProfile: leanStrategyProfile(
      buildStrategyProfileContent(strategy, {
        subject: meta.subject,
        level: meta.level,
        title: meta.title,
        sequence: meta.sequence,
        unit: meta.unit,
      }).name,
      "رُشِّحت من طبيعة الدرس — التفاصيل في بطاقة الاستراتيجية.",
    ),
    dailyMemo: dailyMemoDemo(meta, stratLabel),
    bankResources: bankResourcesDemo(meta),
    phases,
    assessment: "تقويم تشخيصي في الانطلاق + تقويم تكويني مرحلي + تقويم كتابي ختامي، مع معالجة فورية للأخطاء الشائعة.",
    summary: `تناول الدرس مفهوم «${t}» ضمن مقطع «${meta.unit || t}» في مادة ${meta.subject} لـ${meta.level}. انطلق من وضعية من محيط المتعلمين، وبُنيت التعلمات عبر ${stratLabel}، ثم استُثمرت في وضعيات تطبيقية وإدماجية قبل التقويم والمعالجة.`,
    keyTerms: keyTermsDemo(meta),
    meta_info: {
      provider: "demo",
      model: "template-engine-v1",
      note: DEMO_NOTE,
      generatedAt: new Date().toISOString(),
    },
    pedagogicalScore: { score: 0, strengths: [], weaknesses: [], suggestions: [] },
  };
}

export function keyTermsDemo(meta: LessonMeta): { term: string; definition: string }[] {
  const t = meta.title;
  const fromBank = officialTermsNear(meta, 6);
  if (fromBank.length > 0) return fromBank;
  const own = teacherGlossaryDefinition(t, meta.subject);
  return [
    {
      term: t,
      definition:
        own ??
        `لا تعريف في بنك المصطلحات لـ«${t}» — انقله من الكتاب المدرسي، لا من مصطلحات المقاربة بالكفاءات.`,
    },
  ];
}

/* ============================================================
 * بطاقة التعلم النشط
 * ============================================================ */

interface StrategyCardTemplate {
  grouping: string;
  teacherRole: string[];
  learnerRole: string[];
  steps: { title: string; description: string; durationMin: number }[];
  questions: string[];
  outcomes: string[];
  assessment: string;
}

const strategyCards: Record<string, StrategyCardTemplate> = {
  cooperative_learning: {
    grouping: "مجموعات من 4 إلى 5 متعلمين غير متجانسة المستوى، مع توزيع الأدوار (منسّق، مقرّر، حارس الوقت، عارض).",
    teacherRole: ["يشكّل المجموعات ويوزّع أوراق العمل والأدوار.", "يطرح المهمة بوضوح ويحدّد مدة كل خطوة.", "يمرّ على المجموعات موجّهًا دون تقديم الحلول."],
    learnerRole: ["يشارك بفعالية ضمن دوره في المجموعة.", "يحترم رأي الآخرين ويبني عليه.", "يدوّن نتائج المجموعة ويستعد لعرضها."],
    steps: [
      { title: "التشكيل والتوجيه", description: "تشكيل المجموعات، توزيع الأدوار، وشرح المهمة والمعايير.", durationMin: 5 },
      { title: "العمل داخل المجموعات", description: "إنجاز المهمة عبر البحث والنقاش وتدوين النتائج.", durationMin: 15 },
      { title: "العرض والمناقشة", description: "تعرض كل مجموعة نتائجها وتناقشها باقي المجموعات.", durationMin: 8 },
      { title: "التركيب والتقويم", description: "بناء الخلاصة الجماعية وتقويم الأداء.", durationMin: 5 },
    ],
    questions: ["ما العلاقة بين أفكار مجموعتكم وأفكار المجموعة الأخرى؟", "أيّ خطوة كانت الأصعب ولماذا؟", "كيف يمكن توظيف ما توصلتم إليه في حياتكم؟"],
    outcomes: ["منتج جماعي منظم حول موضوع الدرس", "تنمية مهارات التواصل والتعاون", "تحمّل المسؤولية الفردية داخل المجموعة"],
    assessment: "شبكة ملاحظة تقيّم المشاركة وجودة المنتج والالتزام بالوقت.",
  },
  problem_solving: {
    grouping: "مجموعات من 4 متعلمين، أو عمل ثنائي حسب حجم القسم.",
    teacherRole: ["يعرض وضعية مشكلة دالة من محيط المتعلمين.", "يوجّه المتعلمين عبر أسئلة تنقيطية دون الحل.", "ينظّم المقارنة بين الحلول المقترحة."],
    learnerRole: ["يقرأ الوضعية ويحدّد المعطيات والمطلوب.", "يقترح فرضيات ويختبرها.", "يصوغ الحل ويعرض تعليله."],
    steps: [
      { title: "عرض الوضعية", description: "قراءة الوضعية وفهمها وتحديد المشكل.", durationMin: 5 },
      { title: "البحث عن الحلول", description: "اقتراح فرضيات ومناقشتها داخل المجموعة.", durationMin: 12 },
      { title: "الصياغة والعرض", description: "صياغة الحل المناسب وتعليله أمام القسم.", durationMin: 10 },
      { title: "الاستثمار", description: "تعميم الحل على وضعيات مشابهة.", durationMin: 5 },
    ],
    questions: ["ما المعطيات التي تملكها؟ وما المطلوب بالضبط؟", "ما الفرضيات الممكنة؟ كيف تختبرها؟", "هل يمكن حلّ الوضعية بطريقة أخرى؟"],
    outcomes: ["قدرة على تحليل وضعية جديدة", "اكتساب منهجية حل المشكلات", "ثقة أكبر في المواجهة الذاتية للمشكلات"],
    assessment: "تقويم مسار الحل (معايير: تحديد المشكل، صحة الفرضيات، منطق الحل).",
  },
  brainstorming: {
    grouping: "عمل جماعي مع القسم ككل أو مجموعات كبيرة.",
    teacherRole: ["يعلن موضوع العصف ويشعل الأفكار الأولى.", "يدوّن كل الأفكار دون نقد أو فرز.", "يقود مرحلة الفرز والتصنيف بعد انتهاء التوليد."],
    learnerRole: ["يطرح أكبر عدد ممكن من الأفكار بحرية.", "يبني على أفكار الآخرين دون الحكم عليها.", "يشارك في فرز الأفكار وتصنيفها."],
    steps: [
      { title: "إطلاق العصف", description: "طرح السؤال المحفّز وتوليد الأفكار بحرية.", durationMin: 8 },
      { title: "التدوين", description: "تسجيل الأفكار على السبورة أو المدونة كما وردت.", durationMin: 5 },
      { title: "الفرز والتصنيف", description: "تصنيف الأفكار إلى فئات مع الاحتفاظ بالأفكار المفيدة.", durationMin: 10 },
      { title: "التركيب", description: "بناء خلاصة من الأفكار المصنّفة.", durationMin: 5 },
    ],
    questions: ["ما كل ما يخطر ببالك حول...؟", "أيّ الأفكار يمكن ربطها معًا؟", "أيّها الأكثر قابلية للتطبيق في قسمنا؟"],
    outcomes: ["كتلة أفكار غنية حول موضوع الدرس", "تنمية التفكير الإبداعي والتلقائية"],
    assessment: "عدد الأفكار المطروحة وجودة التصنيف النهائي.",
  },
  think_pair_share: {
    grouping: "تفكير فردي ← ثنائيات ← عرض أمام القسم.",
    teacherRole: ["يطرح سؤالًا محفّزًا واحدًا وواضحًا.", "يمنح وقتًا للتفكير الفردي الصامت ثم للنقاش الثنائي.", "يدير جولة المشاركة ويصحّح المفاهيم."],
    learnerRole: ["يفكر في السؤال فرديًا ويدوّن جوابه.", "يناقش جوابه مع زميله ويصوغان جوابًا مشتركًا.", "يشارك الجواب المشترك مع القسم."],
    steps: [
      { title: "فكّر", description: "تفكير فردي صامت وتدوين الجواب.", durationMin: 4 },
      { title: "زاوج", description: "مناقشة ثنائية والاتفاق على جواب مشترك.", durationMin: 8 },
      { title: "شارك", description: "مشاركة الثنائيات جوابها ومناقشته جماعيًا.", durationMin: 10 },
    ],
    questions: ["ما جوابك الأول؟ ولماذا؟", "هل اقتنعت بجواب زميلك؟ ما الذي غيّر رأيك؟", "ما الجواب الذي نصوغه معًا؟"],
    outcomes: ["مشاركة واسعة لكل المتعلمين", "تنمية الحجة والإقناع", "جواب جماعي متفق عليه"],
    assessment: "جودة الحجج المقدمة في مرحلة المشاركة.",
  },
  jigsaw: {
    grouping: "مجموعات «أساسية» ثم «مجموعات الخبراء» بنفس عدد الأعضاء.",
    teacherRole: ["يقسّم المحتوى إلى أجزاء متكاملة.", "يشكّل مجموعات الخبراء ويوزّع المصادر.", "يتحقّق من إعادة بناء المعرفة كاملة في المجموعات الأساسية."],
    learnerRole: ["يتعمق في جزئه ضمن مجموعة الخبراء.", "يعود لمجموعته الأساسية ويعلّم زملاءه ما تعلمه.", "يركّب المعرفة من كل الأجزاء."],
    steps: [
      { title: "التوزيع", description: "توزيع الأجزاء على أعضاء المجموعات الأساسية.", durationMin: 4 },
      { title: "مجموعات الخبراء", description: "دراسة متعمقة لكل جزء مع أقران الخبراء نفسهم.", durationMin: 12 },
      { title: "العودة والتعليم", description: "عودة الخبراء لمجموعاتهم وتعليم زملائهم.", durationMin: 12 },
      { title: "التركيب والتقويم", description: "بناء الصورة الكاملة وتقويمها.", durationMin: 6 },
    ],
    questions: ["ما جوهر الجزء الذي درسته؟", "كيف يرتبط جزؤك بأجزاء الزملاء؟", "ما الصورة الكاملة التي تلتقطونها؟"],
    outcomes: ["إتقان كل متعلم لجزء وتعليمه", "اعتماد متبادل إيجابي", "معرفة كاملة بكل أجزاء الدرس"],
    assessment: "اختبار قصير يغطي كل الأجزاء بعد التركيب.",
  },
  case_study: {
    grouping: "مجموعات من 4 متعلمين.",
    teacherRole: ["يوزّع نص الحالة/الوثيقة ويحدّد أسئلة التحليل.", "يوجّه قراءة الوثيقة وربطها بمفاهيم الدرس.", "يقود استخلاص القواعد العامة من الحالة."],
    learnerRole: ["يقرأ الحالة بتمعّن ويستخرج المعطيات.", "يحلّل ويقارن ويربط بالدرس.", "يصوغ استنتاجات عامة."],
    steps: [
      { title: "قراءة الحالة", description: "قراءة فردية ثم جماعية للوثيقة.", durationMin: 6 },
      { title: "التحليل", description: "الإجابة عن أسئلة التحليل باستخراج المعطيات والعلاقات.", durationMin: 12 },
      { title: "الاستنتاج", description: "صياغة الدروس المستفادة من الحالة.", durationMin: 8 },
    ],
    questions: ["ما أهم المعطيات في هذه الحالة؟", "ما العلاقة بين الحالة ومفاهيم الدرس؟", "ما القاعدة العامة التي تستخلصها؟"],
    outcomes: ["مهارة تحليل الوثائق", "قدرة على التمثيل والتنظير من حالة جزئية"],
    assessment: "شبكة تقييم تحليلية (استخراج المعطيات، التحليل، الاستنتاج).",
  },
  role_play: {
    grouping: "مجموعات صغيرة مع أدوار موزّعة سلفًا.",
    teacherRole: ["يحدّد الوضعية والأدوار والقواعد.", "يلاحظ الأداء ويدوّن الملاحظات.", "يقود نقاش ما بعد التمثيل."],
    learnerRole: ["يستوعب دوره ويؤديه بصدق.", "يتفاعل مع أدوار الزملاء.", "يحلل ما بعد التمثيل ويستخلص المفاهيم."],
    steps: [
      { title: "التحضير", description: "شرح الوضعية وتوزيع الأدوار والتدريب.", durationMin: 8 },
      { title: "التمثيل", description: "أداء الأدوار أمام القسم.", durationMin: 12 },
      { title: "النقاش والتحليل", description: "مناقشة الأداء واستخلاص المفاهيم.", durationMin: 8 },
    ],
    questions: ["كيف شعرت وأنت تؤدي الدور؟", "هل كان ممكنًا التصرف بطريقة أخرى؟", "ما المفهوم الذي جسّده هذا الأداء؟"],
    outcomes: ["تجسيد عملي للمفاهيم", "تنمية التعاطف وفهم وجهات النظر"],
    assessment: "ملاحظة الأداء وفق معايير محددة سلفًا.",
  },
  project_based: {
    grouping: "فرق مشروع من 3 إلى 5 متعلمين.",
    teacherRole: ["يساعد في صياغة سؤال المشروع ومعاييره.", "يرافق مراحل الإنجاز ويقدّم التغذية الراجعة.", "ينظّم عرض المنتجات النهائية."],
    learnerRole: ["يشارك في التخطيط وتوزيع المهام.", "ينجز بحثه وينتجه.", "يعرض منتجه ويتقبل نقد الزملاء."],
    steps: [
      { title: "الإطلاق", description: "صياغة سؤال المشروع والمخرجات والمدة.", durationMin: 10 },
      { title: "الإنجاز", description: "بحث وإنتاج ومراجعات دورية.", durationMin: 15 },
      { title: "العرض", description: "عرض المنتجات أمام القسم وتقييمها.", durationMin: 10 },
    ],
    questions: ["ما منتجكم النهائي؟ وما معايير جودته؟", "ما الصعوبات التي واجهتم وكيف تجاوزتموها؟", "ماذا تعلم كل واحد منكم تحديدًا؟"],
    outcomes: ["منتج ملموس ذو قيمة", "مهارات التخطيط والإدارة الذاتية للتعلم"],
    assessment: "شبكة تقييم المنتج والعرض + تقييم ذاتي.",
  },
  inquiry_based: {
    grouping: "مجموعات تجريبية من 4 متعلمين.",
    teacherRole: ["يطرح إشكالية ويقدّم وسائل الاستقصاء.", "يوجّه صياغة الفرضيات واختبارها.", "يقود نحو الاستنتاج العلمي السليم."],
    learnerRole: ["يصوغ تساؤلاته وفرضياته.", "يجري الملاحظة/التجريب ويدوّن النتائج.", "يستنتج ويقارن مع فرضياته الأولى."],
    steps: [
      { title: "طرح الإشكالية", description: "صياغة السؤال العلمي والفرضيات.", durationMin: 6 },
      { title: "الاستقصاء", description: "ملاحظة/تجريب/بحث وتدوين المعطيات.", durationMin: 14 },
      { title: "الاستنتاج", description: "مقارنة النتائج بالفرضيات وصياغة الاستنتاج.", durationMin: 8 },
    ],
    questions: ["ما الذي تلاحظه؟", "لماذا حدث ذلك برأيك؟ كيف نتحقق؟", "ما الاستنتاج الذي تسمح به معطياتكم؟"],
    outcomes: ["منهجية علمية في التساؤل والتحقق", "استنتاج مبني على معطيات لا على تخمين"],
    assessment: "دفتر الملاحظات وجودة الاستنتاج.",
  },
  learning_stations: {
    grouping: "مجموعات صغيرة تتنقل بين محطات (4-5 محطات).",
    teacherRole: ["يجهّز المحطات بتعليمات وأدوات واضحة.", "يدير التنقل ويضبط الوقت.", "يقود تجميع تعلمات المحطات في النهاية."],
    learnerRole: ["يعمل في كل محطة وفق تعليماتها.", "يدوّن نتائجه في بطاقة التنقل.", "يشارك في تركيب تعلمات كل المحطات."],
    steps: [
      { title: "التنظيم", description: "شرح المحطات وقاعدة التنقل والوقت.", durationMin: 5 },
      { title: "التنقل بين المحطات", description: "إنجاز مهام كل محطة بالتتابع.", durationMin: 20 },
      { title: "التركيب", description: "تجميع تعلمات المحطات في خلاصة واحدة.", durationMin: 8 },
    ],
    questions: ["ماذا أنجزتم في كل محطة؟", "ما الرابط بين المحطات؟", "أيّ محطة كانت أغنى بالنسبة لكم؟"],
    outcomes: ["تنويع مسارات التعلم", "استقلالية أكبر في العمل"],
    assessment: "بطاقات المحطات المعبأة + خلاصة التركيب.",
  },
  flipped_classroom: {
    grouping: "عمل فردي قبل الحصة + مجموعات أثناءها.",
    teacherRole: ["يوجه لمصادر ما قبل الحصة ويحدّد مهمة الاستعداد.", "يخصص وقت الحصة للتطبيق والمعالجة.", "يدعم المتعثرين فرديًا."],
    learnerRole: ["يستعد قبل الحصة بمشاهدة/قراءة المصدر.", "يطرح أسئلته ويطبق أثناء الحصة.", "يساعد زملاءه ويتلقى المساعدة."],
    steps: [
      { title: "ما قبل الحصة", description: "استعداد ذاتي عبر المصدر المعين (فيديو/نص).", durationMin: 5 },
      { title: "تقويم الفهم", description: "أسئلة سريعة للتأكد من الاستعداد.", durationMin: 8 },
      { title: "التطبيق العميق", description: "إنجاز مهام تطبيقية وإدماجية مع دعم الأستاذ.", durationMin: 15 },
    ],
    questions: ["ما الذي فهمته من المصدر؟ وما الذي غامض؟", "كيف نطبق ذلك في هذه الوضعية؟", "ما الذي تحتاج مساعدة فيه الآن؟"],
    outcomes: ["وقت صفّي أطول للتطبيق", "مسؤولية ذاتية أكبر في التعلم"],
    assessment: "نتائج تقويم الفهم + جودة المهام المنجزة.",
  },
  storytelling: {
    grouping: "سرد جماعي، ثم استثمار في ثنائيات/مجموعات صغيرة.",
    teacherRole: ["يحضّر حكاية دقيقة البنية التاريخية/الواقعية بعقدة وحل.", "يحكي بحيوية ويوقف السرد عند نقاط التشويق لسؤال القسم.", "يقود استثمار الحكاية بأسئلة متدرجة نحو المفهوم."],
    learnerRole: ["يستمع بانتباه ويتخيل المشاهد ويسأل.", "يعيد سرد مفاصل الحكاية بكلماته.", "يستخرج المعطيات والقيم المدفونة في القصة."],
    steps: [
      { title: "التهيئة والتشويق", description: "مدخل مثير يثير التساؤل قبل الحكاية.", durationMin: 3 },
      { title: "الحكاية", description: "سرد محبوك بتفاصيل حسية وعقدة وحل.", durationMin: 10 },
      { title: "إعادة السرد", description: "المتعلمون يعيدون بناء مفاصل الحكاية.", durationMin: 5 },
      { title: "الاستثمار والاستخلاص", description: "استخراج المعطيات والمفاهيم والقيم من القصة.", durationMin: 8 },
    ],
    questions: ["ما أجمل موقف في الحكاية؟ لماذا؟", "ماذا تخبرنا الحكاية عن تلك الفترة؟", "ما القيمة التي نتعلمها منها اليوم؟"],
    outcomes: ["معارف مثبتة في ذاكرة سياقية حية", "تعلق وجداني بالمادة والهوية"],
    assessment: "إعادة السرد + استخراج المعطيات والقيم من الحكاية.",
  },
  debate: {
    grouping: "فريقان (4-5 لكل فريق) + لجنة تقييم من القسم.",
    teacherRole: ["يختار قضية جدلية متوازنة الأطراف ويشرح قواعد المناظرة.", "يتوسط دون ميل لفريق ويدير دورة الكلام والأزمنة.", "يقود تقييم الحجج وبناء الخلاصة المركبة."],
    learnerRole: ["يحضّر حجج فريقه ويسندها بمعطيات من السندات.", "يتحدث في دوره بجمل معللة دون مقاطعة.", "يستمع لخصمه ويبني ردًّا على حجته نفسها."],
    steps: [
      { title: "طرح القضية", description: "إعلان القضية وتوزيع المواقف والأدوار.", durationMin: 6 },
      { title: "تحضير الحجج", description: "جمع الحجج والمعطيات وصياغة العرض الافتتاحي.", durationMin: 8 },
      { title: "المناظرة", description: "عروض افتتاحية ← ردود ← خلاصات بأدوار وأزمنة متساوية.", durationMin: 15 },
      { title: "التقييم والتركيب", description: "تقييم الحجج وبناء الموقف المركب من القضية.", durationMin: 8 },
    ],
    questions: ["ما أقوى حجة سمعتها اليوم؟ ولماذا؟", "هل غيّرت المناظرة رأيك؟ في أي نقطة؟", "ما الفرق بين الحجة والرأي؟"],
    outcomes: ["طلاقة في التعليل والتعبير", "احترام الرأي المخالف — قيمة مدنية عليا"],
    assessment: "شبكة تقييم الحجج (دقة المعلومة، قوة التعليل، احترام الخصم، الالتزام بالزمن).",
  },
};

export function activeCardDemo(input: {
  meta: LessonMeta;
  strategy: string;
  objective: string;
  /** جملة الوضعية المقتبسة من وثيقة الدرس (تصميم 2026-10-10) */
  situationRef?: string;
}): ActiveCardContent {
  const stratKey =
    input.strategy in strategyCards
      ? input.strategy
      : input.strategy === "document_analysis"
        ? "case_study"
        : "cooperative_learning";
  const strat = stratKey;
  const card = strategyCards[strat]!;
  const label = strategyDisplayName(input.strategy) || strategyDisplayName(strat) || strat;
  const durationMin = Math.min(45, Math.max(15, Math.round(input.meta.durationMin * 0.4 / 5) * 5));
  /* الخطوات تُقاس على المدة المعلنة حتميًا — البطاقة النموذجية تحترم
     القاعدة التي نطلبها من النماذج: مجموع أزمنة الخطوات = زمن النشاط */
  const rawSum = card.steps.reduce((n, st) => n + (st.durationMin || 5), 0) || durationMin;
  let allocated = 0;
  const steps = card.steps.map((st, i) => {
    if (i === card.steps.length - 1) {
      /* الأخيرة تأخذ الباقي — لا كسور دقائق */
      return { ...st, durationMin: Math.max(3, durationMin - allocated) };
    }
    const share = Math.max(3, Math.round((st.durationMin || 5) * durationMin / rawSum));
    allocated += share;
    return { ...st, durationMin: share };
  });
  const lessonTitle = input.meta.sequence || input.meta.title;
  return {
    strategy: label,
    /* P7 «الدرس أولًا» — البطاقة مرجع مستقل خاص بهذا الدرس */
    whyThisLesson: `تناسب استراتيجية «${label}» درس «${lessonTitle}» في ${input.meta.subject} لـ${input.meta.level} لأنها تشرك المتعلم في معالجة سند الدرس بأنفسهم بدل تلقي شرحه جاهزًا.`,
    lessonApplication: `تُطبَّق على «${lessonTitle}» بتوزيع سند الدرس على المجموعات وتوجيهها بالأسئلة المحفزة أسفل، ثم عرض النواتج ومناقشتها جماعيًا.`,
    watchouts: [
      "احتفظ بزمن كافٍ للعرض الختامي — لا تبتلعه الأنشطة.",
      "مرّ على المجموعات مبكرًا لاكتشاف سوء الفهم قبل أن يترسخ.",
    ],
    objective: input.objective || `تفعيل هدف الدرس عبر استراتيجية «${label}».`,
    durationMin,
    learnerCount: input.meta.learnerCount ?? 30,
    grouping: card.grouping,
    tools: ["أوراق العمل", "السبورة", "أدوات العرض", "الكتاب المدرسي"],
    teacherInstructions: card.teacherRole,
    learnerInstructions: card.learnerRole,
    steps,
    promptingQuestions: card.questions,
    outcomes: card.outcomes,
    assessment: card.assessment,
    situationRef: input.situationRef ?? "",
    meta_info: {
      provider: "demo",
      model: "template-engine-v1",
      note: DEMO_NOTE,
      generatedAt: new Date().toISOString(),
    },
  };
}

/* ============================================================
 * الخريطة الذهنية
 * ============================================================ */

/** عقدة الخريطة الذهنية قصيرة ≤ 6 كلمات (قاعدة المواصفة: عقد قصيرة لا فقرات). */
function node6(s: string): string {
  const words = s.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (words.length <= 6) return words.join(" ");
  return `${words.slice(0, 6).join(" ")}…`;
}

export function mindMapDemo(input: { meta: LessonMeta; objectives?: ObjectivesSet }): MindMapContent {
  const t = input.meta.title;
  const terms = officialTermsNear(input.meta, 8);
  const termNames = terms.map((x) => node6(x.term));
  const defs = terms.map((x) => node6(`${x.term}: ${x.definition.slice(0, 80)}`));
  const gap = ["لا فرع معلّب", "أتمّ من الكتاب"];
  const branches = [
    { title: "مصطلحات المادة", children: termNames.length ? termNames.slice(0, 4) : gap },
    { title: "تعريفات موجزة", children: defs.length ? defs.slice(0, 4) : gap },
    { title: "من السند", children: termNames.slice(4, 8).length ? termNames.slice(4, 8) : gap },
    { title: "للتثبيت", children: gap },
  ];
  return {
    title: `خريطة ذهنية: ${t}`,
    root: t,
    branches,
    meta_info: {
      provider: "demo",
      model: "template-engine-v1",
      note: DEMO_NOTE,
      generatedAt: new Date().toISOString(),
    },
  };
}

/* ============================================================
 * الأنشطة
 * ============================================================ */

export function activitiesDemo(input: {
  meta: LessonMeta;
  objectives?: ObjectivesSet;
  options?: ActivitiesInput;
}): ActivitiesContent {
  const t = input.meta.title;
  const count = Math.min(6, Math.max(2, input.options?.count ?? 4));
  const difficulty = input.options?.difficulty ?? "medium";
  const terms = officialTermsNear(input.meta, 4);
  const cur = getCurriculumSituationForMeta(input.meta);
  const term0 = terms[0]?.term ?? t;
  const def0 = terms[0]?.definition ?? "";
  const le0 = cur?.learningElements[0];
  const base: Activity[] = [
    {
      id: rid(),
      type: "individual",
      title: terms[0] ? `عرّف «${term0}» من سند الكتاب` : `تمرين من الكتاب — «${t}»`,
      objective: input.objectives?.cognitive[0]?.text ?? (def0 ? `ضبط مفهوم «${term0}»` : `لا هدف معلّب — خذه من الكتاب لـ«${t}»`),
      difficulty,
      durationMin: 10,
      grouping: "فردي",
      materials: ["الكتاب المدرسي", "الدفتر"],
      instructions: le0
        ? `فرديًا: ${le0}`
        : def0
          ? `اقرأ سند الكتاب ثم اكتب تعريف «${term0}» دون حفظ القالب.`
          : `لا تمرين مرقّم في البنك لـ«${t}» — استخدم تمرين الصفحة في الكتاب.`,
      answerKey: def0 || "الإجابة من تعريف الكتاب لا من جملة عامة.",
    },
    {
      id: rid(),
      type: "pair",
      title: "مناقشة ثنائية (فكّر–زاوج–شارك)",
      objective: input.objectives?.skill[0]?.text ?? "التعبير الشفهي عن الفهم",
      difficulty,
      durationMin: 8,
      grouping: "ثنائي",
      materials: ["بطاقة السؤال"],
      instructions: `يجيب كل متعلم فرديًا عن السؤال: «كيف تشرح «${t}» لزميلك بجملة واحدة؟» ثم يتناقشان ويصوغان جوابًا مشتركًا يُعرض على القسم.`,
      answerKey: "",
    },
    {
      id: rid(),
      type: "group",
      title: `نشاط جماعي: بحث وتنظيم حول «${t}»`,
      objective: input.objectives?.skill[1]?.text ?? "تنظيم المعطيات وتصنيفها",
      difficulty,
      durationMin: 15,
      grouping: "مجموعات من 4",
      materials: ["أوراق كبيرة", "أقلام ملونة", "وثائق الدرس"],
      instructions: `تستخرج كل مجموعة الأفكار الأساسية حول «${t}» من الوثائق المعطاة وتنظمها في جدول أو خريطة، ثم تعرضها أمام القسم.`,
      answerKey: "",
    },
    {
      id: rid(),
      type: "oral",
      title: "عرض شفهي قصير",
      objective: "تنمية التواصل الشفهي",
      difficulty,
      durationMin: 7,
      grouping: "عارض من كل مجموعة",
      materials: ["منتجات المجموعات"],
      instructions: "يعرض مقرر كل مجموعة النتائج في دقيقة واحدة، ويجيب عن سؤالين من الزملاء.",
      answerKey: "",
    },
    {
      id: rid(),
      type: "research",
      title: `بحث قصير: «${t}» في محيطي`,
      objective: "ربط الدرس بالمحيط",
      difficulty: "medium",
      durationMin: 20,
      grouping: "فردي خارج القسم",
      materials: ["مصادر المنزل/المكتبة"],
      instructions: `يبحث المتعلم عن مثال واقعي واحد لتطبيق «${t}» في محيطه ويعرضه في ثلاث جمل.`,
      answerKey: "",
    },
    {
      id: rid(),
      type: "problem_situation",
      title: "وضعية مشكلة للتفكير الناقد",
      objective: input.objectives?.cognitive[2]?.text ?? "حل وضعية مشكلة",
      difficulty: "hard",
      durationMin: 12,
      grouping: "ثنائي",
      materials: ["بطاقة الوضعية"],
      instructions: `تواجه المتعلمين وضعية من محيطهم تتطلب توظيف «${t}» لحلها، ويقترحون حلًا معلّلًا ثم يقارن مع الحلول الأخرى.`,
      answerKey: "تقبل كل الحلول المعلّلة المنطقية مع تعليل.",
    },
  ];
  const items = base.slice(0, count).map((a) => ({
    ...a,
    type: (input.options?.types?.length && input.options.types.includes(a.type as ActivityType)
      ? a.type
      : a.type) as ActivityType,
  }));
  return {
    items,
    meta_info: {
      provider: "demo",
      model: "template-engine-v1",
      note: DEMO_NOTE,
      generatedAt: new Date().toISOString(),
    },
  };
}

/* ============================================================
 * التقويم / الاختبار
 * ============================================================ */

function pedagogicalTopicTitle(meta: LessonMeta): string {
  const t = (meta.title ?? "").trim();
  if (/تقويم تحصيلي|اختبار في مادة|امتحان/.test(t)) {
    const seq = (meta.sequence ?? "").trim();
    if (seq && !/تقويم تحصيلي|اختبار في مادة|امتحان/.test(seq)) return seq;
    return (meta.unit ?? "").replace(/^مقطع\s*/, "").trim() || t;
  }
  return t;
}

export function assessmentDemo(input: {
  meta: LessonMeta;
  objectives?: ObjectivesSet;
  options: AssessmentInput;
}): AssessmentContent {
  const { meta, options } = input;
  const t = pedagogicalTopicTitle(meta);
  const isExam = options.kind === "exam";
  const count = Math.max(3, Math.min(12, options.questionCount));
  const per = Math.round((options.totalPoints / count) * 2) / 2;

  /* الاختبار: البنية الرسمية وحدها تحدد الأسئلة والنقاط (لا القوالب العامة) */
  const questions: Question[] = isExam
    ? examQuestions(meta, options)
    : formativeQuestions(meta, count, per);

  /* ═══ شبكة التصحيح في الورقة الرسمية (tgm155) ═══
     كانت أوراق الاختبار تُطبع بمفتاح إجابة بلا سلم رقمي، فيصحح الأستاذ
     بالحدس ويُسجّل التدقيق VE-05 «بلا سلم تنقيط» بلا علاج. التوزيع يُحسب
     مرة واحدة في `exam-rubric` ويُكتب في `answer` — المدقّق نفسه يقرأه
     ويتحقق أن مجموعه = علامة السؤال. الاختبار وحده: التقويم التكويني
     يبقى بلا سلم (لا يُرصد). */
  if (isExam) {
    for (const q of questions) {
      q.answer = withScoringGrid(q.answer, q);
    }
  }

  // تصحيح مجموع النقاط ليساوي المجموع المطلوب تمامًا (للتقويم التكويني فقط — الاختبار رسمي البنية)
  const sum = questions.reduce((a, q) => a + q.points, 0);
  if (!isExam) {
    const diff = Math.round((options.totalPoints - sum) * 2) / 2;
    if (questions.length > 0 && diff !== 0) {
      const last = questions[questions.length - 1]!;
      last.points = Math.max(0.5, Math.round((last.points + diff) * 2) / 2);
    }
  }

  const combined = isExam ? getCombinedExamStructure(meta.level, meta.subject) : null;
  const officialHeader = (meta.title ?? "").trim();
  const examTitle = /تقويم تحصيلي في مادة/.test(officialHeader)
    ? officialHeader.replace(/^.*?(التقويم التحصيلي)/, "التقويم التحصيلي")
    : combined?.isCombined
      ? "التقويم التحصيلي في مادة: التاريخ والجغرافيا"
      : /مدني/.test(meta.subject)
        ? "التقويم التحصيلي في مادة: التربية المدنية"
        : `التقويم التحصيلي في مادة: ${meta.subject}`;

  return {
    kind: options.kind,
    title: isExam ? examTitle : `تقويم تكويني — «${t}»`,
    instructions: isExam
      ? "أجب عن جميع الوضعيات على ورقة الاختبار نفسها، مع مراعاة التدرج: الوضعيات البسيطة أولًا ثم الوضعية الإدماجية لكل مادة. الدقة والتعليل والتنظيم معايير معتمدة في التصحيح."
      : "أجب عن الأسئلة في دفترك ثم شارك في التصحيح الجماعي.",
    questions,
    totalPoints: Math.round(questions.reduce((a, q) => a + q.points, 0) * 2) / 2,
    /* الزمن الرسمي حتمي للامتحان: 90د للورقة المشتركة و60د للمدنية
       (المصادر الرسمية: زمن الاختبار الكلي فقط) — لا يُترك للخيار. */
    durationMin: isExam
      ? combined?.isCombined
        ? 90
        : /مدني/.test(meta.subject)
          ? 60
          : options.durationMin
      : options.durationMin,
    meta_info: {
      provider: "demo",
      model: "template-engine-v1",
      note: DEMO_NOTE,
      generatedAt: new Date().toISOString(),
    },
  };
}

function formativeQuestions(meta: LessonMeta, count: number, per: number): Question[] {
  const t = meta.title;
  const isBemLevel = levelShortFromName(meta.level) === "4AM";
  /* ═══ 4AM فقط: الأسئلة من وضعيات BEM الحقيقية لنفس الموضوع تحديدًا ═══ */
  if (isBemLevel) {
    const bems = bemExamplesForTopic(meta.subject, meta.sequence || t, Math.max(2, count - 1));
    if (bems.length > 0) {
    const bemQuestions: Question[] = bems.map((b, i) => ({
      id: rid(),
      type: i === bems.length - 1 ? ("integration" as const) : ("short" as const),
      options: [], pairs: [], orderItems: [], correctOrder: [],
      text:
        i === bems.length - 1
          ? `اعتمادًا على السندات ومكتسباتك، ${b.instruction}`
          : `استنادًا إلى مكتسباتك حول «${t}»: ${b.context.slice(0, 120)}… — ${b.instruction.slice(0, 100)}`,
      document: b.sources.slice(0, 200),
      answer: `عناصر الإجابة من وضعية BEM دورة ${b.year} (${b.subject}).`,
      points: per,
      /* وسم بلوم من تعليمة BEM الفعلية: إنتاج نص = تركيب، وما عداه
         في سياق مواقف = تحليل (لا وسم جامعًا لكل شيء) */
      bloom: i === bems.length - 1
        ? ("synthesize" as const)
        : (/اكتب|حرر|أنجز موضوع/.test(b.instruction)
            ? ("synthesize" as const)
            : ("analyze" as const)),
      difficulty: i === bems.length - 1 ? ("hard" as const) : ("medium" as const),
    }));
    /* أضف سؤالًا مباشرًا أولًا (تدرج الصعوبة) */
    const direct: Question = {
      id: rid(),
      type: "short",
      options: [], pairs: [], orderItems: [], correctOrder: [],
      /* «بأسلوبك الخاص» = إعادة صياغة (فهم) لا استرجاع حرفيًا */
      text: `عرّف «${t}» بأسلوبك الخاص مع ذكر أهميته في ${meta.subject}.`,
      answer: "تعريف دقيق + إبراز الأهمية.",
      points: per,
      bloom: "understand",
      difficulty: "easy",
    };
    return [direct, ...bemQuestions].slice(0, count);
  }
  }
  /* ═══ وضعيات مرجعية من نفس الدرس تحديدًا (مذكرات الأساتذة الحقيقية) ═══ */
  const refs = referenceSituationsForTopic({
    subject: meta.subject,
    level: levelShortFromName(meta.level),
    topic: meta.sequence || t,
    count: Math.max(1, count - 1),
  });
  const directQuestion: Question = {
    id: rid(),
    type: "short",
    options: [], pairs: [], orderItems: [], correctOrder: [],
    text: `عرّف «${t}» بأسلوبك الخاص مع ذكر أهميته في ${meta.subject}.`,
    answer: "تعريف دقيق + إبراز الأهمية.",
    points: per,
    bloom: "understand",
    difficulty: "easy",
  };
  const refQuestions: Question[] = refs.map((r) => ({
    id: rid(),
    type: "short" as const,
    options: [], pairs: [], orderItems: [], correctOrder: [],
    text: `${r.text.slice(0, 170).trim()}${r.text.length > 170 ? "…" : ""} — استعن بالسندات ومكتسباتك القبلية.`,
    document: "سندات الوضعية من الكتاب المدرسي (الصور، النصوص، الخرائط).",
    answer: "عناصر الإجابة من سندات الوضعية ومكتسبات الدرس.",
    points: per,
    bloom: "analyze" as const,
    difficulty: "medium" as const,
  }));
  /* لا وضعيات كافية — البنية المعيارية المتدرجة */
  const templates: Question[] = [
    {
      id: rid(),
      type: "short",
      options: [], pairs: [], orderItems: [], correctOrder: [],
      /* «بأسلوبك الخاص» = إعادة صياغة (فهم) لا استرجاع حرفيًا */
      text: `عرّف «${t}» بأسلوبك الخاص.`,
      answer: "تعريف المتعلم الخاص المعبر عن الفهم.",
      points: per,
      bloom: "understand",
      difficulty: "easy",
    },
    {
      id: rid(),
      type: "short",
      options: [], pairs: [], orderItems: [], correctOrder: [],
      text: `اشرح بأمثلة من محيطك كيف يظهر «${t}» في الحياة اليومية.`,
      answer: "مثال صحيح مرتبط بالمفهوم مع شرح.",
      points: per,
      bloom: "understand",
      difficulty: "easy",
    },
    {
      id: rid(),
      type: "analytical",
      options: [], pairs: [], orderItems: [], correctOrder: [],
      text: `قارن بين وضعيتين تختلف فيهما نتائج «${t}»، واستنتج العامل المفسِّر.`,
      answer: "مقارنة منظمة + استنتاج مبرر.",
      points: per,
      bloom: "analyze",
      difficulty: "medium",
    },
    {
      id: rid(),
      type: "integration",
      options: [], pairs: [], orderItems: [], correctOrder: [],
      text: `وضعية إدماجية: وظّف موارد «${t}» وموارد أخرى من المقطع لحل وضعية مركبة من محيطك.`,
      answer: "معايير التقويم: الملاءمة، الاستعمال السليم، الانسجام، الإتقان.",
      points: per,
      bloom: "synthesize",
      difficulty: "hard",
    },
  ];
  /* نحذف سؤال التعريف المكرر (القالب الأول) لأن السؤال المباشر عرّف الوضعية
     ونرتب البقية بحيث تصمد وضعية الإدماج ضمن العدد المطلوب:
     فهم ← إدماج ← مقارنة */
  const ordered = [templates[1]!, templates[3]!, templates[2]!].filter(Boolean);
  return [directQuestion, ...refQuestions, ...ordered].slice(0, count);
}

/** اختيار ثابت من متغيرات — يتغير بالعنوان لا بالزمن (تكرارية الاختبارات مضمونة). */

function examQuestions(meta: LessonMeta, options: AssessmentInput): Question[] {
  const t = pedagogicalTopicTitle(meta);
  const rule = getAssessmentRule(meta.level, meta.subject);
  const combined = getCombinedExamStructure(meta.level, meta.subject);
  const levelId = levelShortFromName(meta.level);
  const isCombinedBoth = /تاريخ/.test(meta.subject) && /جغراف/.test(meta.subject);
  const subjectKey = isCombinedBoth
    ? "sub-hist"
    : /جغراف/i.test(meta.subject)
      ? "sub-geo"
      : /مدني/i.test(meta.subject)
        ? "sub-civ"
        : "sub-hist";
  /* ═══ مطابقة عنوان المقطع (إصلاح 2026-11-30) ═══
     عنوان المقطع كما يصل من التطبيق قد يخالف مفتاح الخريطة الرسمية
     («السكان والتنمية» مقابل «الواقع الديمغرافي»)، وgetSituations تطابق
     تطابقًا تامًا فتعود فارغة ⇒ كانت الورقة تسقط إلى المقطع الأول ويسأل
     جزء التاريخ عن درس آخر (مرصود في عيّنة جغرافيا 4م). هنا تُحلّ
     المطابقة معياريًا (بلا تشكيل ولا همزات) قبل الاستدعاء. */
  const resolveSegmentKey = (subjKey: string, hint: string | undefined): string | undefined => {
    const segs = Object.keys((SITUATIONS as Record<string, Record<string, Record<string, unknown>>>)[levelId]?.[subjKey] ?? {});
    const clean = (hint ?? "").replace(/المقطع\s*(?:التعلمي\s*)?(?:الأول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|\d+)\s*[:：\-]?\s*/, "").trim();
    const u = normalizeAr(clean);
    if (!u) return undefined;
    return segs.find((seg) => normalizeAr(seg) === u)
      ?? segs.find((seg) => u.includes(normalizeAr(seg)) || normalizeAr(seg).includes(u))
      ?? segs.find((seg) => normalizeAr(t).includes(normalizeAr(seg)) || normalizeAr(seg).includes(normalizeAr(t)));
  };
  const mySegmentKey = resolveSegmentKey(subjectKey, meta.unit);
  /* ═══ مرشِّح الوضعيات الشقيقة (إصلاح 2026-10-17) ═══
     كان يستثني كل وضعية يساوي عنوانها `t`، و`t` قد يكون **عنوان الورقة**
     («التقويم التحصيلي في مادة: …») لا اسم الوضعية ⇒ لا يُستثنى شيء، فظهرت
     في عيّنة المدنية ثلاث خانات والجدول يحمل العنصر نفسه مرتين:
     «عرّف «دور النقابات…» و«دور النقابات…»» (وضعية واحدة باسمين).
     الآن: الاستثناء يقع على عنوان الوضعية ووحدها. */
  const topicTitle = pedagogicalTopicTitle(meta);
  const isPaperTitleOf = (x: string) => !x || /تقويم تحصيلي|اختبار في مادة|امتحان|فرض/.test(x);
  const lessonTitle = isPaperTitleOf(topicTitle) ? "" : topicTitle.trim();
  const segmentSituations = getSituations(levelId, subjectKey, mySegmentKey ?? meta.unit ?? "")
    .filter((s) => !s.integration);
  const siblings = segmentSituations
    .filter((s) => s.title !== lessonTitle && s.title !== (meta.sequence ?? "").trim());
  /* ═══ عنوان المقطع (إصلاح 2026-10-17، عيّنة المدنية) ═══
     القيمة المرشِّحة الأولى هي مفتاح المقطع الرسمي المطابَق معياريًا؛
     ولا تُترك فارغة أبدًا: كان `meta.unit` الفارغ يُنتج «المقطع»، فظهرت
     في عيّنة المدنية عبارة «مقطع «»» وتعليمة «يوظّف مضمون «»، مع تعليلين»
     بمصطلح فارغ — ورقة تُطبع بفراغ في وسط السؤال. */
  const segLabel = (
    (mySegmentKey ?? (meta.unit ?? ""))
      .replace(/المقطع\s+\S+:\s*/, "")
      .replace(/\s*\(\d+\s*سا\)\s*/, "")
      .trim() || "المقطع"
  );
  /* وسم الإدماج من القاعدة الرسمية: الجغرافيا 4م تقويم (`evaluate`)،
     وغيرها تركيب — كان مكتوبًا `synthesize` ثابتًا في ورقة المدنية أيضًا. */
  const intBloom = integrationBloom(meta.level, "التربية المدنية");
  /* ═══ موضوع الورقة (إصلاح 2026-10-17) ═══
     `pedagogicalTopicTitle` يعيد عنوان الورقة نفسه حين تكون `unit` فارغة،
     فيصير «الموضوع» هو «التقويم التحصيلي في مادة: …» — وهذا ما جعل عيّنة
     المدنية تقول «عرّف «التقويم التحصيلي…»». الموضوع الآن:
       عنوان الوضعية إن كان خاصًّا (لا عنوان ورقة) ⇒ وإلا أول وضعية في
       المقطع المطابَق ⇒ وإلا صياغة صريحة لا تدّعي موضوعًا. */
  const topic = lessonTitle || (segmentSituations[0]?.title ?? `موضوع المقطع «${segLabel}»`);
  const rubricText = INTEGRATION_RUBRIC.map((r) => `${r.name} (${r.indicators})`).join(" • ");
  /* المصطلح الثاني: وضعية شقيقة من نفس المقطع (لا الوضعية الحالية نفسها) */
  /* كل مصطلح يحمل عنوانًا مختلفًا: لا «عرّف X وX». */
  const secondTerm =
    siblings.find((s) => s.title !== topic)?.title ?? `مصطلح أساسي آخر من مقطع «${segLabel}»`;
  /* ثالث وضعية في المقطع (لجدول التصنيف في التربية المدنية) */
  const civThird =
    siblings.find((s) => s.title !== topic && s.title !== secondTerm)?.title
    ?? `وضعية ثالثة من مقطع «${segLabel}»`;

  /* ═══ المادة الموازية في الاختبار المشترك (تاريخ ↔ جغرافيا):
     جزء المادة الأخرى يسأل عن وضعيات مقطعها الموازي — لا عن درس المادة الحالية ═══ */
  const isGeoLesson = /جغراف/i.test(meta.subject) && !/تاريخ/i.test(meta.subject);
  const otherKey = isGeoLesson ? "sub-hist" : "sub-geo";
  const mySegments = Object.keys(SITUATIONS[levelId]?.[subjectKey] ?? {});
  const otherSegments = Object.keys(SITUATIONS[levelId]?.[otherKey] ?? {});
  /* ═══ موازاة المقطع بين المادتين بالمعنى لا بالرقم (إصلاح 2026-11-30) ═══
     مقاطع التاريخ (الوثائق · الوطني · العام) ومقاطع الجغرافيا (المجال ·
     السكان والتنمية · السكان والبيئة) متوازية في الدليل، لكن الترتيب
     الرقمي وحده كان يجعل درس الجغرافيا في المقطع الثالث يوازي «التاريخ
     العام» فيُسأل التلميذ عن مقطع آخر. الجدول هنا يصرّح الموازاة. */
  const PARALLEL_SEGMENT: Record<string, Record<string, string>> = {
    "sub-hist": { "الوثائق التاريخية": "المجال الجغرافي", "التاريخ الوطني": "السكان والتنمية", "التاريخ العام": "السكان والبيئة" },
    "sub-geo": { "المجال الجغرافي": "الوثائق التاريخية", "السكان والتنمية": "التاريخ الوطني", "السكان والبيئة": "التاريخ العام" },
  };
  const segIndex = mySegments.findIndex(
    (name) => (meta.unit ?? "").includes(name) || name.includes(segLabel),
  );
  const ownSegKey = mySegments[segIndex >= 0 ? segIndex : 0];
  const namedParallel = ownSegKey ? PARALLEL_SEGMENT[subjectKey]?.[ownSegKey] : undefined;
  const otherSegName = (namedParallel && otherSegments.includes(namedParallel) ? namedParallel : undefined)
    ?? otherSegments[segIndex >= 0 ? segIndex : 0] ?? "";
  const otherSituations = otherSegName
    ? (SITUATIONS[levelId]?.[otherKey]?.[otherSegName] ?? []).filter((s) => !s.integration)
    : [];
  const otherSeg = otherSegName || "مقطع المادة الموازية";
  const otherT = otherSituations[0]?.title ?? "الوضعية المدروسة في المقطع";
  /* معطيات جزء التاريخ وجزء الجغرافيا حسب مادة الدرس الحالي */
  let histT = isGeoLesson ? otherT : t;
  let histSeg = isGeoLesson ? otherSeg : segLabel;
  let geoT = isGeoLesson ? t : otherT;
  let geoSeg = isGeoLesson ? segLabel : otherSeg;
  if (isCombinedBoth) {
    const histSegs = Object.keys(SITUATIONS[levelId]?.["sub-hist"] ?? {});
    const geoSegs = Object.keys(SITUATIONS[levelId]?.["sub-geo"] ?? {});
    const hi = histSegs.findIndex((name) => (meta.unit ?? "").includes(name) || name.includes(segLabel));
    const idx = hi >= 0 ? hi : 0;
    const histSegName = histSegs[idx] ?? "";
    const geoSegName = geoSegs[idx] ?? geoSegs[0] ?? "";
    const histSits = (SITUATIONS[levelId]?.["sub-hist"]?.[histSegName] ?? []).filter((s) => !s.integration);
    const geoSits = (SITUATIONS[levelId]?.["sub-geo"]?.[geoSegName] ?? []).filter((s) => !s.integration);
    histT = histSits.find((s) => s.title === t)?.title ?? histSits[0]?.title ?? t;
    histSeg = histSegName || segLabel;
    geoT = geoSits[0]?.title ?? geoT;
    geoSeg = geoSegName || geoSeg;
  }

  const q = (over: { type: Question["type"] } & Partial<Question>): Question =>
    ({
      id: rid(),
      options: [],
      pairs: [],
      orderItems: [],
      correctOrder: [],
      answer: "",
      points: 2,
      bloom: "understand",
      difficulty: "medium",
      part: 1,
      ...over,
    }) as Question;

  /* ═══ مواد غير اجتماعيات (خارج نطاق المنتوج): بنية عامة بسيطة ═══ */
  if (!isSocialStudies(meta.subject)) {
    const count = Math.max(3, Math.min(12, options.questionCount));
    const per = Math.max(0.5, Math.round((options.totalPoints / (count + 1)) * 2) / 2);
    const generic = formativeQuestions(meta, count, per);
    const used = generic.reduce((a, x) => a + x.points, 0);
    generic.push(
      q({
        type: "integration",
        part: 2,
        text: `وضعية إدماجية: وظّف ما تعلمته في «${t}» ومكتسباتك السابقة لحل الوضعية المركّبة الآتية: صِف المشكلة ثم اقترح حلًا معللًا في خمس إلى ثماني أسطر.`,
        answer: `عناصر الإجابة النموذجية + شبكة التقويم: ${INTEGRATION_RUBRIC.map((r) => r.name).join("، ")}`,
        points: Math.max(0.5, Math.round((options.totalPoints - used) * 2) / 2),
        bloom: "synthesize",
        difficulty: "hard",
      }),
    );
    return generic;
  }

  /* ═══ التربية المدنية: ورقة مستقلة 20ن — جزء أول 12ن + وضعية إدماجية 8ن ═══ */
  if (!combined.isCombined) {
    const p1 = rule.blueprint.part1Points;
    const p2 = rule.blueprint.part2Points;
    /* 60/40 بقيد المواصفة: الإدماج ثابت 8 نقاط وهو الوضعية العليا الوحيدة،
       فيجب أن يكون الجزء الأول (12ن) دنيا كلّه: تعريف (تذكر) 3 + صح/خطأ
       (فهم) 3 + تصنيف في جدول (فهم) 3 + تطبيق قصير بتعليل 3 ⇒ 12 دنيا.
       وهذا نفس أنماط المدنية الرسمية في SIMPLE_QUESTION_PATTERNS.
       النقاط تُحسب من p1 مباشرة (p1/4 لكل وضعية) فلا متغيّر وسيط. */
    const civicsQs: Question[] = [
      q({
        type: "short",
        subject: "التربية المدنية",
        text: `المصطلحان: «${topic}» و«${secondTerm}».`,
        instruction: "عرّف المصطلحين المذكورين بدقة كما درستهما في القسم.",
        answer: "التعريفان الدقيقان كما درستهما في القسم (نقطة لكل عنصر صحيح من التعريف).",
        points: p1 / 4,
        bloom: "remember",
        difficulty: "easy",
      }),
      q({
        type: "true_false",
        subject: "التربية المدنية",
        text: `العبارة: «دراسة «${topic}» ضمن مقطع «${segLabel}» تساعد المتعلم على بناء موقف إيجابي من قضايا محيطه».`,
        instruction: "ضع علامة (صح) أو (خطأ) في خانة العبارة، ثم علّل اختيارك بمورد واحد من الدرس.",
        answer: "صح — مع التعليل بمورد واحد على الأقل من موارد الوضعية.",
        points: p1 / 4,
        bloom: "understand",
        difficulty: "easy",
      }),
      q({
        type: "matching",
        subject: "التربية المدنية",
        /* عناصر حقيقية من المقطع: وضعياته الشقيقة — لا نقاط فارغة.
           الفئات الثلاث هي الحق/الواجب/القيمة كما في شبكة الميدان. */
        text: `ثلاث وضعيات من مقطع «${segLabel}»: «${topic}» — «${secondTerm}» — «${civThird}».`,
        instruction: "رتب كل وضعية في الخانة المناسبة من الجدول (حق / واجب / قيمة)، ثم بيّن معيار تصنيفك.",
        pairs: [
          { left: `«${topic}»`, right: "حق" },
          { left: `«${secondTerm}»`, right: "واجب" },
          { left: `«${civThird}»`, right: "قيمة" },
        ],
        answer: `تصنيف سليم مع تبرير المعيار: «${topic}» يُدرَس بوصفه حقًا، و«${secondTerm}» بوصفه واجبًا، و«${civThird}» بوصفها قيمة — والمهم أن يعلّل التلميذ اختياره من مضمون الوضعية.`,
        points: p1 / 4,
        bloom: "understand",
        difficulty: "medium",
      }),
      q({
        type: "short",
        subject: "التربية المدنية",
        /* ═══ سؤال «التعليمة + المسطرة» (إصلاح 2026-10-17) ═══
           كان: نص السؤال = «الوضعية الرابعة: طبّق ما درسته… بذكر تعليلين»
           وتعليمة = «اذكر الموقف ثم بيّن كيف يوظّف مضمون «»، مع تعليلين».
           عيبان: (أ) المصطلح يخرج فارغًا حين لا يأتي عنوان الوضعية، فتُطبع
           علامتا تنصيص متلاصقتان «»؛ (ب) النص يسبق التعليمة بطلبها نفسه
           فيقرأ التلميذ مطلبين بدل مطلب واحد. الآن: المعطى في `text`
           والتعليمة في `instruction` وحدهما. */
        text: `وضعية «${topic}» من مقطع «${segLabel}».`,
        instruction: "وظّف مضمون الوضعية المذكورة في موقف من محيطك (المدرسة أو الحي)، مع تعليلين.",
        answer: "موقف من محيط المتعلم مطبَّق على مضمون الوضعية + تعليلان صحيحان.",
        points: p1 / 4,
        bloom: "apply",
        difficulty: "medium",
      }),
      q({
        type: "integration",
        subject: "التربية المدنية",
        part: 2,
        /* الوضعية الإدماجية كانت **بلا `instruction`**: التعليمة مدسوسة في
           `text` مع السياق، فوسم المطلب غائب عن الحقل المنظم. الآن:
           السياق في `context`، والتعليمة وحدها في `instruction`. */
        context: `شاهدتَ في نشرة إخبارية موقفًا من محيطك له صلة بموضوع «${topic}»، ضمن مقطع «${segLabel}».`,
        text: "اعتمادًا على السياق ومكتسباتك القبلية، أجب عن التعليمة.",
        instruction: `حرّر فقرة من ستة إلى ثمانية أسطر تبدي فيها موقفك معلَّلًا بموردين من مكتسبات مقطع «${segLabel}».`,
        answer: `عناصر الإجابة النموذجية + شبكة التقويم: ${rubricText}`,
        points: p2,
        bloom: intBloom as Question["bloom"],
        difficulty: "hard",
      }),
    ];
    fillQuestionsFromPacks(
      civicsQs,
      [
        {
          subject: "التربية المدنية",
          pack: buildExamSourcePack({
            level: meta.level,
            subject: "التربية المدنية",
            unit: meta.unit,
            title: t,
            sequence: t,
          }),
        },
      ],
      { level: meta.level },
    );
    return civicsQs;
  }

    /* ═══ ورقة مشتركة: التاريخ + الجغرافيا (بنية دليل 2018 ومواضيع BEM) ═══ */
  const hist = combined.subjects[0]!;
  const geo = combined.subjects[1]!;
  const histBp = hist.rule.blueprint;
  const geoBp = geo.rule.blueprint;
  const isBem = histBp.part1Points === 9;

  /* ═══ الجزء الأول: أسئلة موجَّهة بحقائق محدَّدة ═══
     كل سؤال هدفه حدث وتاريخه أو رقم موثّق أو مصطلح وتعريفه —
     ممّا في VERIFIED_FACTS وPOPULATION_SERIES_TABLE وBEM_SITUATIONS
     (بنوك المنصة نفسها). لا قوالب مفتوحة («ثلاثة أحداث مهمة») ولا
     أجوبة عامة: كل إجابة محدَّدة قابلة للتصحيح. */
  const fact = (needle: string): { value: string; event: string } => {
    const f = VERIFIED_FACTS.find((x) => x.event.includes(needle));
    return f ?? { value: "—", event: needle };
  };
  /* اسم الحدث بلا تاريخه: «مجازر 8 ماي 1945 (سطيف…)» ← «مجازر سطيف وقالمة وخراطة» */
  const targetName = (event: string): string => {
    const paren = (event.match(/[（(]([^)）]*)[)）]/) ?? [])[1]?.trim() ?? "";
    let name = event
      .replace(/[（(][^)）]*[)）]/g, "")
      .replace(/—.*$/, "")
      .replace(/\b(1[5-9]|20)\d{2}\b/g, "")
      .replace(/\b\d{1,2}\s+(?:جانفي|فيفري|مارس|أفريل|ماي|جوان|جويلية|أوت|سبتمبر|أكتوبر|نوفمبر|ديسمبر)(?![ء-ي])/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (name.split(" ").length < 2 && paren) {
      name = `${name} ${paren.replace(/[،,]\s*/g, " و")}`.trim();
    }
    return name;
  };

  const fRev = fact("اندلاع الثورة التحريرية");
  const fSomam = fact("مؤتمر الصومام");
  const fOccup = fact("الاحتلال الفرنسي");
  const fMass = fact("مجازر");
  const fIndep = fact("استرجاع الاستقلال");
  const fEvian = fact("اتفاقيات إيفيان");
  const fArea = fact("مساحة الجزائر");
  const fWilayas = fact("عدد ولايات");

  /* ═══ الجزء الأول — التاريخ: ثلاثة أدوار صريحة ═══
     كان: ثلاثة أسئلة «تذكر» (2+4+3 وكلها remember) = 11 دنيا في التاريخ،
     فاختلّت 12/8 وخرجت الورقة بلا جدول تصنيف ولا موقف قيمي. الآن:
     معرفي (تُذكر) + تصنيف في جدول بأزواج (فهم) + موقف معلَّل (تقويم 1ن).
     قيد الأستاذ: 60/40 ونقاط الإدماج ثابتة ⇒ البسيط 13ن = 12 دنيا + 1 عليا. */
  /* ═══ الجزء الأول — التاريخ: أدوار صريحة ═══
     كان: ثلاثة أسئلة كلها «تذكر» (2+4+3 = 11 دنيا في التاريخ وحده)،
     فلا جدول تصنيف ولا موقف قيمي، واختلّت 12/8.
     الآن 4م: معرفي 4 + تصنيف في جدول 4 + موقف معلَّل 1 = 9.
     و1–3م: معرفي 2 + تصنيف 2 + تطبيق 2 = 6 (نصيب التاريخ من 20).
     قيد الأستاذ: نقاط الإدماج ثابتة والنسبة 12/8 لا تُمسّ. */
  const histPart1: Question[] = [
    q({
      type: "short",
      subject: "التاريخ",
      part: 1,
      text: `وقائع من تاريخ الجزائر المعاصر: أ) «${targetName(fOccup.event)}» ب) «${targetName(fRev.event)}» ج) «${targetName(fIndep.event)}».`,
      instruction: `أرّخ الوقائع المذكورة بتحديد سنة كلٍّ منها.`,
      answer: `${fOccup.value} — ${fRev.value} — ${fIndep.value}.`,
      points: 2,
      bloom: "remember",
      difficulty: "easy",
    }),
    ...(isBem
      ? [
          q({
            type: "short",
            subject: "التاريخ",
            part: 1,
            text: `محطتان من التاريخ الوطني: أ) «${targetName(fSomam.event)}» ب) «${targetName(fEvian.event)}».`,
            instruction: `اذكر نتيجتين مباشرتين ترتبتا عن كل محطة من المحطتين.`,
            answer: `مؤتمر الصومام (${fSomam.value}): تنظيم الثورة مؤسساتيًا (ولايات، رتب، مؤسسات موازية) · اتفاقيات إيفيان (${fEvian.value}): وقف إطلاق النار والاعتراف بحق تقرير المصير ثم الاستقلال.`,
            points: 2,
            bloom: "remember",
            difficulty: "easy",
          }),
        ]
      : []),
    q({
      type: "matching",
      subject: "التاريخ",
      part: 1,
      /* تصنيف حقيقي: فئتان من الدرس + عنصر دخيل لا ينتمي لأيّهما،
         وهو موضع التمييز الذي يقيسه السؤال. */
      text: `رتب حسب الفئة الوقائع الآتية: ${targetName(fRev.event)} — ${targetName(fMass.event)} — ${targetName(fSomam.event)} — ${targetName(fEvian.event)}.`,
      instruction: `رتب كل واقعة في خانتها من الجدول: واقعة وطنية / محطة مفصلية في الثورة / خارج الفئتين.`,
      pairs: [
        { left: `${targetName(fRev.event)} (${fRev.value})`, right: "واقعة وطنية" },
        { left: `${targetName(fMass.event)} (${fMass.value})`, right: "واقعة وطنية" },
        { left: `${targetName(fSomam.event)} (${fSomam.value})`, right: "محطة مفصلية في الثورة" },
        { left: `${targetName(fEvian.event)} (${fEvian.value})`, right: "محطة مفصلية في الثورة" },
        { left: "الحرب العالمية الثانية (1939-1945)", right: "حدث تاريخي عام — خارج الفئتين" },
      ],
      answerTable: {
        headers: ["الفئة", "الوقائع"],
        rows: [
          ["واقعة وطنية", `${targetName(fRev.event)} (${fRev.value}) — ${targetName(fMass.event)} (${fMass.value})`],
          ["محطة مفصلية في الثورة", `${targetName(fSomam.event)} (${fSomam.value}) — ${targetName(fEvian.event)} (${fEvian.value})`],
          ["حدث تاريخي عام", "الحرب العالمية الثانية (1939-1945) — لا ينتمي إلى الفئتين"],
        ],
      },
      answer: `الفئة الأولى — واقعة وطنية: ${targetName(fRev.event)} و${targetName(fMass.event)} · الفئة الثانية — محطة مفصلية في الثورة: ${targetName(fSomam.event)} و${targetName(fEvian.event)} · الفئة الثالثة — حدث تاريخي عام: الحرب العالمية الثانية، وهي الدخيل.`,
      points: isBem ? 4 : 3,
      bloom: "understand",
      difficulty: "medium",
    }),
  ];
  /* 4م: الدور القيمي — النقطة العليا الوحيدة في الجزء الأول.
     في 1–3م الإدماجان يستهلكان 8ن عليا كاملة، فأي تقويم يكسر 60/40. */
  if (isBem) {
    histPart1.push(
      q({
        type: "analytical",
        subject: "التاريخ",
        part: 1,
        text: `قضية للنقاش: هل يكفي حفظ تواريخ الثورة التحريرية لفهمها؟`,
        instruction: `أبدِ رأيك في العبارة في سطرين، مع تبرير موقفك بمورد واحد من «${histT}».`,
        answerTable: {
          headers: ["عنصر الإجابة", "النقطة"],
          rows: [["موقف صريح + تعليل بمورد واحد من الدرس", "1"]],
        },
        answer: `موقف صريح + تعليل بمورد واحد من الدرس (1ن): يُقبل كل موقف واضح معلَّل بمورد من الدرس — مثال: «الحفظ وحده لا يكفي لأن فهم الثورة يقتضي قراءة وثائقها وتحليل أسبابها ونتائجها».`,
        points: 1,
        bloom: "evaluate",
        difficulty: "medium",
      }),
    );
  } else {
    histPart1.push(
      q({
        type: "short",
        subject: "التاريخ",
        part: 1,
        text: `حدثان من «${histT}»: «${targetName(fSomam.event)}» و«${targetName(fEvian.event)}».`,
        instruction: `وظّف أحد الحدثين في مثال من محيطك يُبيّن أثر التنظيم في تحقيق هدف جماعي، مع تعليل.`,
        answer: `مثال معلَّل يربط التنظيم بتحقيق الهدف: أوضح مثال هو مؤتمر الصومام (${fSomam.value}) الذي نظّم الثورة وأحكم مؤسساتها، واتفاقيات إيفيان (${fEvian.value}) التي أنهت القتال بعد تنظيم التفاوض.`,
        points: 1,
        bloom: "apply",
        difficulty: "medium",
      }),
    );
  }

  const histIntegration = q({
    type: "integration",
    subject: "التاريخ",
    part: 2,
    text: `الوضعية الإدماجية — ${histT}: ${targetName(fRev.event)}`,
    context: `في نقاش صفّي حول «${targetName(fRev.event)}» ونتائجها، اطلعتم على المعطيات الواردة في السندين، وطلب منكم أستاذ التاريخ استثمارهما فيما درستموه في القسم.`,
    sources: [
      { label: "السند 1", text: `${targetName(fRev.event)}: ${fRev.value} (كما ورد في معطيات الدرس).`, origin: "بنك الحقائق الموثقة — الكتاب المدرسي والمخطط الرسمي" },
      { label: "السند 2", text: `${targetName(fEvian.event)}: ${fEvian.value} (كما ورد في معطيات الدرس).`, origin: "بنك الحقائق الموثقة — الكتاب المدرسي والمخطط الرسمي" },
    ],
    instruction: "اعتمادًا على السندين وما درسته في القسم، حرّر فقرة من 8 أسطر.",
    answer: `عناصر الإجابة المتوقعة: ربط الأحداث بتواريخها (${fRev.value}، ${fEvian.value}) كما درستها في القسم، وتحرير فقرة مترابطة تستثمر السندين — التصحيح وفق شبكة التقويم الرسمية.`,
    points: histBp.part2Points,
    bloom: "synthesize",
    difficulty: "hard",
  });

  /* — الجزء الأول: الجغرافيا (معطيات موثقة) — */
  const popYears = [...POPULATION_SERIES_TABLE.years];
  const popValues = [...POPULATION_SERIES_TABLE.values];
  /* ═══ الجزء الأول — الجغرافيا: معطى معرفي + تصنيف في جدول ═══
     كان: «حدّد قيمة معطيين» (remember) + «استنتج من الجدول وعلّل» (analyze)
     ⇒ لا تصنيف. الآن: معرفي 3 + تصنيف في جدول 1 (دور فهم = دنيا)
     ⇒ يبقى 12 دنيا / 8 عليا كما هو مقرَّر. */
  /* ═══ الجزء الأول — الجغرافيا ═══
     4م: قراءة اتجاه سكاني من جدول حقيقي (فهم) 3 + تصنيف في جدول 1 = 4.
     1–3م: معطى معرفي 2 + قراءة الجدول 2 + تصنيف 2 = 6.
     كلها مستويات دنيا ⇒ 12/8 محفوظ، والبلوم العالي في الإدماجين وحده. */
  /* ═══ الجزء الأول — الجغرافيا ═══
     4م (4ن): معرفي 2 + تصنيف في جدول 2 — نمط الأستاذ: «الثانية يصنف في جدول».
     1–3م (6ن): معرفي 2 + قراءة اتجاه من جدول سكاني 2 + تصنيف 2.
     كلها دنيا (تذكر/فهم) ⇒ 12 دنيا / 8 عليا محفوظ، والعالي في الإدماجين. */
  const geoPart1: Question[] = [
    ...(isBem
      ? []
      : [
          q({
            type: "short",
            subject: "الجغرافيا",
            part: 1,
            text: `معطيان جغرافيان: «${targetName(fArea.event)}» و«${targetName(fWilayas.event)}».`,
            instruction: `حدّد قيمة كل من المعطيين المذكورين في السؤال.`,
            answer: `${fArea.value} — ${fWilayas.value}.`,
            points: 2,
            bloom: "remember",
            difficulty: "easy",
          }),
        ]),
    ...([
          q({
            type: "short",
            subject: "الجغرافيا",
            part: 1,
            text: `إليك جدولًا بمعطيات حقيقية لتطور عدد السكان في الجزائر:`,
            answerTable: {
              headers: ["السنة", "عدد السكان (مليون نسمة)"],
              rows: popYears.map((y, i) => [y, popValues[i]!]),
            },
                        instruction: "استنتج من الجدول اتجاه تطور عدد السكان، ثم اذكر عاملين من الدرس يفسّران هذا الاتجاه.",
            answer: `اتجاه عام: ارتفاع عدد السكان من ${popValues[0]} مليون نسمة (${popYears[0]}) إلى ${popValues[popValues.length - 1]} مليونًا (${popYears[popYears.length - 1]}). التعليل المنتظر: تحسّن ظروف الحياة والصحة، وارتفاع نسبة الولادات مع تراجع الوفيات، والهجرة الداخلية نحو المدن.`,
            points: 2,
            bloom: "understand",
            difficulty: "medium",
          }),
        ]),
    q({
      type: "matching",
      subject: "الجغرافيا",
      part: 1,
      text: `في الجزائر: «مساحة البلاد» و«عدد السكان» معطيان موثقان، بينما «التل» و«الهضاب العليا» و«الصحراء» أقاليم تضاريسية.`,
      instruction: `رتب كل عنصر في فئته المناسبة (إقليم تضاريسي / معطى مساحي / معطى سكاني).`,
      pairs: [
        { left: "التل", right: "إقليم تضاريسي" },
        { left: "الهضاب العليا", right: "إقليم تضاريسي" },
        { left: "الصحراء", right: "إقليم تضاريسي" },
        { left: `${targetName(fArea.event)}: ${fArea.value}`, right: "معطى مساحي" },
        { left: `عدد السكان سنة ${popYears[popYears.length - 1]}: ${popValues[popValues.length - 1]} مليون`, right: "معطى سكاني" },
      ],
      answerTable: {
        headers: ["الفئة", "العناصر"],
        rows: [
          ["إقليم تضاريسي", "التل — الهضاب العليا — الصحراء"],
          ["معطى مساحي", `${targetName(fArea.event)}: ${fArea.value}`],
          ["معطى سكاني", `عدد السكان سنة ${popYears[popYears.length - 1]}: ${popValues[popValues.length - 1]} مليون نسمة`],
        ],
      },
      answer: `الفئة الأولى — إقليم تضاريسي: التل والهضاب العليا والصحراء · الفئة الثانية — معطى مساحي: ${targetName(fArea.event)} (${fArea.value}) · الفئة الثالثة — معطى سكاني: عدد السكان سنة ${popYears[popYears.length - 1]}.`,
      points: isBem ? 2 : 2,
      bloom: "understand",
      difficulty: "medium",
    }),
  ];

  const geoIntegration = q({
    type: "integration",
    subject: "الجغرافيا",
    part: 2,
    text: `الوضعية الإدماجية — ${geoT}: الجزائر بين تضاريس السطح وتوزع السكان`,
    context: `اندهش قريبك المقيم في الجزائر العاصمة أثناء زيارته لك في عطلة الربيع لتباين ملامح السطح بين الشمال والجنوب، فطلب منك تزويده بمعلومات عن بلدنا، فأعددت له المعطيات الواردة في السندين:`,
    sources: [
      { label: "السند 1", text: `${targetName(fArea.event)}: ${fArea.value} (كما وردت في معطيات الدرس).`, origin: "بنك الحقائق الموثقة — الكتاب المدرسي والمخطط الرسمي" },
      { label: "السند 2", text: `عدد سكان الجزائر سنة ${popYears[popYears.length - 1]}: ${popValues[popValues.length - 1]} مليون نسمة (ارتفع من ${popValues[0]} مليون سنة ${popYears[0]}).`, origin: `بنك الحقائق الموثقة — ${POPULATION_SERIES_TABLE.origin}` },
    ],
    instruction: "اعتمادًا على السندين وما درسته في القسم، اكتب فقرة من 6 أسطر.",
    answer: `عناصر الإجابة المتوقعة: استعمال المعطيات (${fArea.value}؛ ${popValues[popValues.length - 1]} مليون نسمة سنة ${popYears[popYears.length - 1]}) في فقرة مترابطة عن الجزائر — التصحيح وفق شبكة التقويم الرسمية.`,
    points: geoBp.part2Points,
    bloom: "synthesize",
    difficulty: "hard",
  });

  const paper = [...histPart1, histIntegration, ...geoPart1, geoIntegration];
  fillQuestionsFromPacks(
    paper,
    [
      {
        subject: "التاريخ",
        pack: buildExamSourcePack({
          level: meta.level,
          subject: "التاريخ",
          unit: histSeg,
          title: histT,
          sequence: histT,
        }),
      },
      {
        subject: "الجغرافيا",
        pack: buildExamSourcePack({
          level: meta.level,
          subject: "الجغرافيا",
          unit: geoSeg,
          title: geoT,
          sequence: geoT,
        }),
      },
    ],
    { level: meta.level },
  );

  /* — وسوم العرض الوصفية: البيئة/السند/فعل التعليمات (لا تغيّر التقويم) — */
  const tagged = paper.map((qq) => {
    const isGeo = qq.subject === "الجغرافيا";
    const vv = evalVerb(qq.instruction || qq.text || "");
    const prev = (qq.meta ?? {}) as Record<string, unknown>;
    const firstSource = (qq.sources ?? [])[0]?.text;
    return {
      ...qq,
      meta: {
        ...prev,
        envTag: (isGeo ? geoT : histT).slice(0, 90),
        sourcePackId:
          (prev.sourcePackId as string | undefined) ?? firstSource?.slice(0, 90) ?? (isGeo ? geoT : histT),
        verbBloom: vv.family ? VERB_FAMILY_LABEL[vv.family] : undefined,
        instructionVerbs: vv.verbs,
        timeEffect: "الفترة المعاصرة",
        fieldsAdded: ["بيئة", "السند", "الأثر الزمني", "فعل التعليمات"],
      },
    };
  });
  return tagged;
}


/* ============================================================
 * شبكة التقييم
 * ============================================================ */

export function rubricDemo(input: RubricInput): RubricContent {
  const task = input.task;
  const n = Math.max(2, Math.min(6, input.criteriaCount));
  /* المعايير الرسمية الأربعة أولًا (شبكة تقويم الوضعية الإدماجية) ثم معايير تكميلية */
  const official = [
    {
      name: "الملاءمة مع الوضعية",
      weight: 4,
      levels: {
        excellent: "يوظّف المعرفة الملائمة للوضعية توظيفًا صحيحًا كاملًا ويحترم الشكل المطلوب.",
        very_good: "يوظّف المعرفة الملائمة مع سهو بسيط لا يمسّ جوهر المطلوب.",
        good: "يوظّف معرفة ملائمة جزئيًا ويبتعد قليلًا عن المطلوب.",
        needs_improvement: "لا يوظّف المعرفة الملائمة أو يخرج عن مطلوب الوضعية.",
      },
    },
    {
      name: "الاستعمال السليم لأدوات المادة",
      weight: 3,
      levels: {
        excellent: "يستعمل أدوات المادة ومصطلحاتها استعمالًا سليمًا ومنهجيًا دقيقًا.",
        very_good: "يستعمل الأدوات والمصطلحات مع أخطاء طفيفة.",
        good: "يستعمل بعض الأدوات بصفة غير دقيقة.",
        needs_improvement: "لا يستعمل أدوات المادة أو يستعملها خطأً.",
      },
    },
    {
      name: "الانسجام",
      weight: 2,
      levels: {
        excellent: "إنتاج منسجم كليًا: مقدمة، عرض مرتّب، خاتمة، وتسلسل منطقي للأفكار.",
        very_good: "إنتاج منظم مع بعض الانقطاعات الطفيفة.",
        good: "إنتاج متقطع يحتاج تدخلًا لتحسين البنية.",
        needs_improvement: "إنتاج غير منظم أو مبعثر.",
      },
    },
    {
      name: "الإتقان",
      weight: 1,
      levels: {
        excellent: "لغة سليمة، عرض نظيف، خط مقروء، واحترام للزمن المحدد.",
        very_good: "لغة سليمة مع أخطاء قليلة لا تعيق الفهم.",
        good: "أخطاء لغوية أو عرضية تؤثر على الوضوح.",
        needs_improvement: "أخطاء كثيرة تعيق الفهم وعرض غير مرتب.",
      },
    },
  ];
  const extra = [
    {
      name: "توظيف السندات والوثائق",
      weight: 2,
      levels: {
        excellent: "يستثمر كل السندات المعطاة استثمارًا دقيقًا وموجّهًا.",
        very_good: "يستثمر معظم السندات مع إغفال جزئي.",
        good: "يستثمر سندًا واحدًا أو يستشهد دون دقة.",
        needs_improvement: "لا يستثمر السندات.",
      },
    },
    {
      name: "التعاون والمشاركة",
      weight: 1,
      levels: {
        excellent: "مشاركة فاعلة ومبادرة ومسؤولية كاملة داخل المجموعة.",
        very_good: "مشاركة منتظمة مع مبادرة محدودة.",
        good: "مشاركة عند الطلب فقط.",
        needs_improvement: "مشاركة ضعيفة أو سلبية.",
      },
    },
  ];
  const pool = [...official, ...extra];
  return {
    task,
    level: input.level,
    competency: input.competency,
    criteria: pool.slice(0, n).map((c) => ({ id: rid(), name: c.name, weight: c.weight, levels: { ...c.levels } })),
    meta_info: {
      provider: "demo",
      model: "template-engine-v1",
      note: DEMO_NOTE,
      generatedAt: new Date().toISOString(),
    },
  };
}

/* ============================================================
 * نقطة الدخول
 * ============================================================ */

export function generateDemoData(task: AITask, input: unknown): unknown {
  switch (task) {
    case "suggest":
      return suggestDemo(input as QuickSuggestInput);
    case "objectives":
      return objectivesDemo((input as { meta: LessonMeta }).meta, (input as { competency?: { target?: string } }).competency?.target);
    case "strategy": {
      const { meta } = input as { meta: LessonMeta };
      const top = topStrategyForMeta({
        subject: meta.subject,
        level: meta.level,
        title: meta.title,
        sequence: meta.sequence,
        unit: meta.unit,
        situationType: meta.situationType,
        situationKind: meta.situationKind,
      });
      return {
        strategy: top.strategy,
        rationale:
          top.rationale ||
          `اقتراح تلقائي مناسب لطبيعة مادة «${meta.subject}» ومستوى «${meta.level}».`,
      };
    }
    case "lesson_plan": {
      const { meta, objectives, competency, strategy } = input as LessonPlanDemoInput;
      return lessonPlanDemo({ meta, objectives, competency, strategy });
    }
    case "active_card": {
      const { meta, strategy, objective, situationRef } = input as {
        meta: LessonMeta;
        strategy: string;
        objective: string;
        situationRef?: string;
      };
      return activeCardDemo({ meta, strategy, objective, situationRef });
    }
    case "mind_map": {
      const { meta, objectives } = input as { meta: LessonMeta; objectives?: ObjectivesSet };
      return mindMapDemo({ meta, objectives });
    }
    case "activities": {
      const { meta, objectives, options } = input as {
        meta: LessonMeta;
        objectives?: ObjectivesSet;
        options?: ActivitiesInput;
      };
      return activitiesDemo({ meta, objectives, options });
    }
    case "assessment": {
      const { meta, objectives } = input as {
        meta: LessonMeta;
        objectives?: ObjectivesSet;
        options?: AssessmentInput;
      };
      /* مولّد اختبار الفصل يرسل {meta, situations} بلا options — نشتقها */
      const options: AssessmentInput =
        (input as { options?: AssessmentInput }).options ?? {
          kind: /اختبار|exam|تقويم تحصيلي/.test(meta.title ?? "") ? "exam" : "formative",
          questionCount: 6,
          totalPoints: 20,
          difficulty: "medium",
          durationMin: 90,
          bloom: "understand",
          types: [],
        };
      return assessmentDemo({ meta, objectives, options });
    }
    case "rubric":
      return rubricDemo(input as RubricInput);
    default:
      throw new Error(`مهمة غير مدعومة في المحرك التجريبي: ${task}`);
  }
}

/** اسم بديل للاستعمال في خدمة التوليد */
export const dailyMemoFallback = dailyMemoDemo;

/**
 * مدخل العيّنة المسطّح — ورقة التقويم الكاملة كما يراها التلميذ.
 * يُستعمل من سكربتات العيّنة ومسار العرض التجريبي.
 */
export function generateDemoEvaluation(input: {
  subject?: string;
  level?: string;
  theme?: string;
  branch?: string;
  period?: string;
  questionCount?: number;
  durationMinutes?: number;
  sourceDocument?: string;
  seed?: string;
}): AssessmentContent {
  const subject = input.subject ?? "التاريخ والجغرافيا";
  const theme = input.theme ?? "التقويم التحصيلي الثاني";
  const meta: LessonMeta = {
    country: "الجزائر",
    subject,
    level: input.level ?? "السنة الرابعة متوسط",
    unit: theme,
    sequence: input.period ?? theme,
    title: input.sourceDocument ?? `التقويم التحصيلي الثاني في مادة: ${subject}`,
  } as LessonMeta;
  return assessmentDemo({
    meta,
    options: {
      kind: "exam",
      questionCount: input.questionCount ?? 6,
      totalPoints: 20,
      difficulty: "medium",
      durationMin: input.durationMinutes ?? 90,
      bloom: "understand",
      types: [],
    },
  });
}
