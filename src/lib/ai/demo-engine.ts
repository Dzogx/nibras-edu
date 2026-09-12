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
import type { QuickSuggestInput, QuickSuggestion } from "@/schemas/lesson";
import type { ActiveCardContent } from "@/schemas/active-learning";
import type { MindMapContent } from "@/schemas/mind-map";
import type { ActivitiesContent, Activity, ActivitiesInput, ActivityType } from "@/schemas/activities";
import type { AssessmentContent, AssessmentInput, Question } from "@/schemas/assessment";
import type { RubricContent, RubricInput } from "@/schemas/rubric";
import { strategyLabels, type TeachingStrategy } from "@/data/strategies";
import { isSocialStudies } from "@/data/subject-families";
import {
  topStrategyForMeta,
  buildStrategyProfileContent,
} from "@/lib/strategies/recommend";
import { referenceSituationExamples } from "@/data/reference-situations";
import { suggestedBankResources, bankCategoryLabels } from "@/data/resource-bank";
import { getRegion } from "@/data/regions";
import { levelShortFromName } from "@/lib/strategies/recommend";

export const DEMO_NOTE =
  "هذا المحتوى مولَّد في الوضع التجريبي (محرك القوالب المحلي بدون مزود ذكاء اصطناعي) — راجعه وعدّله قبل الاستعمال الصفّي.";

const rid = () => Math.random().toString(36).slice(2, 10);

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

function suggestDemo(input: QuickSuggestInput): QuickSuggestion {
  const duration = isPrimary(input.level) ? 45 : input.cycle.includes("متوسط") ? 55 : 60;
  const top = topStrategyForMeta({ subject: input.subject, level: input.level, title: input.title });
  const strategy = top.strategy;
  const meta: LessonMeta = {
    country: input.country,
    systemId: undefined,
    cycle: input.cycle,
    level: input.level,
    subject: input.subject,
    unit: "",
    sequence: "",
    domain: "",
    title: input.title,
    durationMin: duration,
    learnerCount: 32,
  };
  return {
    unit: `الوحدة المتضمّنة لدرس «${input.title}»`,
    domain: `مجال ${input.subject}`,
    durationMin: duration,
    learnerCount: 32,
    objectives: objectivesDemo(meta, (input as { competency?: { target?: string } }).competency?.target),
    competency: competencyDemo(meta),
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
  // إن وُجدت كفاءة رسمية — صُغ الأهداف لخدمتها تحديدًا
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

/** مذكرة يومية رسمية للوضع التجريبي — بوضعيات حقيقية من مذكرات الأساتذة */
export function dailyMemoDemo(meta: LessonMeta, strategy: string): DailyMemoContent {
  const [example, partial] = referenceSituationExamples({
    subject: meta.subject,
    level: levelShortFromName(meta.level),
    count: 2,
  });
  const t = meta.title;
  return {
    competencyComponent: `يتمرس على أدوات مادة ${meta.subject} من خلال وضعية «${t}» وفق استراتيجية ${strategy}.`,
    product: "أثر كتابي: إجابة منظمة عن التعليمات في الدفتر (تعريفات، تصنيف في جدول، استنتاج).",
    entrySituation:
      meta.region
        ? `بمناسبة دراسة «${t}»، لاحظتم في محيطكم بولاية ${meta.region}${meta.regionNotes ? ` (${meta.regionNotes.slice(0, 110)})` : ` (${getRegion(meta.region)?.context.slice(0, 90) ?? ""}…)`} ظاهرةً لها صلة بالموضوع، فطلب منكم الأستاذ دراستها من واقع محيطكم للتوصل إلى تفسير علمي مقنع.`
        : meta.regionNotes
          ? `في محيط مؤسستكم (${meta.regionNotes.slice(0, 120)}…) ظهرت مناقشات حول «${t}» أثارت فضولكم، فطلب منكم الأستاذ دراسة الموضوع من واقع محيطكم للتوصل إلى تفسير علمي.`
          : (example ||
            `في نقاش حول «${t}» مع زملائك ظهر اختلاف في الآراء حول أهم جوانبه، فطلب منكم الأستاذ دراسة الموضوع من خلال سندات الكتاب لإيجاد تفسير مقنع.`),
    partialSituations: partial ? [partial] : [],
    instructions: [
      {
        text: `استنادًا إلى سندات الكتاب المدرسي الخاصة بـ«${t}»، استخرج المعلومات الأساسية.`,
        sources: "سندات الكتاب المدرسي للوضعية (راجع صفحاتها في الكتاب)",
        knowledge: `المعطيات الأساسية حول ${t}.`,
        concepts: [t],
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
    ],
    integrationSituation: `وضعية إدماج جزئي: وظّف ما تعلمته في «${t}» لحل وضعية بسيطة من محيطك الجزائري.`,
  };
}

export function lessonPlanDemo(input: LessonPlanDemoInput): LessonPlanContent {
  const { meta, objectives, competency, strategy } = input;
  const stratLabel = strategyLabels[(strategy as TeachingStrategy) in strategyLabels ? (strategy as TeachingStrategy) : "cooperative_learning"];
  const t = meta.title;

  /* قوالب خاصة بالاجتماعيات: بنية الوضعيات والسندات */
  if (isSocialStudies(meta.subject)) {
    const integration = meta.situationType === "integration";
    const segLabel = meta.unit || "المقطع";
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
        ? `إنجاز مهمة إدماجية حول «${t}»: توظيف موارد ${segLabel} في وضعية ذات دلالة مع تقويم محكي بالمعايير.`
        : title.includes("تقديم")
          ? `وضعية انطلاق من ${support} حول «${t}».`
          : title.includes("بناء")
            ? `استثمار السندات: قراءة وتحليل وتنظيم المعطيات في جدول أو خطاطة حول «${t}».`
            : title.includes("تركيب")
              ? "بناء خلاصة تركيبية (خطاطة ذهنية مبسطة على السبورة)."
              : "تمارين تقويمية شفهية وكتابية قصيرة.",
      tools: ["السندات والوثائق", "السبورة", "الكتاب المدرسي", "دفتر المتعلم"],
      assessment: title.includes("التقويم")
        ? "تقويم مرحلي بأسئلة مباشرة وفهم، مع معالجة فورية."
        : "ملاحظة وتوجيه أثناء استثمار السندات.",
    }));
    return {
      meta: { ...meta },
      competency,
      objectives,
      prerequisites: [`المكتسبات السابقة المرتبطة بـ${segLabel} في ${meta.subject}`],
      materials: ["الوثائق والسندات المرافقة للوضعية", "الكتاب المدرسي", "السبورة", "أدوات الرسم والخرائط"],
      teachingMethods: [stratLabel, "التعلم بالوضعيات المشكلات", "استثمار الوثائق والسندات", "الحوار والمناقشة"],
      strategyProfile: buildStrategyProfileContent(strategy, {
        subject: meta.subject,
        level: meta.level,
        title: meta.title,
        sequence: meta.sequence,
        unit: meta.unit,
      }),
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
  }));

  return {
    meta: { ...meta },
    competency,
    objectives,
    prerequisites: [
      `المكتسبات القبلية المرتبطة بوحدة «${meta.unit || t}»`,
      "التمكن من القراءة والكتابة بما يناسب المستوى",
      "معرفة قواعد العمل ضمن المجموعات",
    ],
    materials: ["الكتاب المدرسي", "السبورة", "أوراق العمل", "وسائل بصرية مرتبطة بالدرس"],
    teachingMethods: [stratLabel, "الحوار والمناقشة", "العمل بالوضعيات المشكلة", "التعلم بالأنشطة"],
    strategyProfile: buildStrategyProfileContent(strategy, {
      subject: meta.subject,
      level: meta.level,
      title: meta.title,
      sequence: meta.sequence,
      unit: meta.unit,
    }),
    dailyMemo: dailyMemoDemo(meta, stratLabel),
    bankResources: bankResourcesDemo(meta),
    phases,
    assessment: "تقويم تشخيصي في الانطلاق + تقويم تكويني مرحلي + تقويم كتابي ختامي، مع معالجة فورية للأخطاء الشائعة.",
    summary: `تناول الدرس مفهوم «${t}» ضمن وحدة «${meta.unit || t}» في مادة ${meta.subject} لـ${meta.level}. انطلق من وضعية من محيط المتعلمين، وبُنيت التعلمات عبر ${stratLabel}، ثم استُثمرت في وضعيات تطبيقية وإدماجية قبل التقويم والمعالجة.`,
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
  return [
    { term: t, definition: `المفهوم المحوري في هذا الدرس، ويُدرس ضمن وحدة «${meta.unit || t}».` },
    { term: "الكفاءة المستهدفة", definition: "قدرة المتعلم على توظيف موارده المعرفية والمنهجية في وضعيات دالة." },
    { term: "وضعية إدماجية", definition: "وضعية مركّبة تُوظَّف فيها عدة موارد لحل مشكلة ذات دلالة." },
    { term: "التقويم التكويني", definition: "تقويم مرحلي يرافق التعلم بهدف التعديل والمعالجة الفورية." },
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
}): ActiveCardContent {
  const strat = input.strategy in strategyCards ? input.strategy : "cooperative_learning";
  const card = strategyCards[strat]!;
  const label = strategyLabels[strat as TeachingStrategy] ?? strat;
  return {
    strategy: label,
    objective: input.objective || `تفعيل هدف الدرس عبر استراتيجية «${label}».`,
    durationMin: Math.min(45, Math.max(15, Math.round(input.meta.durationMin * 0.4 / 5) * 5)),
    learnerCount: input.meta.learnerCount ?? 30,
    grouping: card.grouping,
    tools: ["أوراق العمل", "السبورة", "أدوات العرض", "الكتاب المدرسي"],
    teacherInstructions: card.teacherRole,
    learnerInstructions: card.learnerRole,
    steps: card.steps.map((s) => ({ ...s })),
    promptingQuestions: card.questions,
    outcomes: card.outcomes,
    assessment: card.assessment,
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

export function mindMapDemo(input: { meta: LessonMeta; objectives?: ObjectivesSet }): MindMapContent {
  const t = input.meta.title;
  return {
    title: `خريطة ذهنية: ${t}`,
    root: t,
    branches: [
      {
        title: "التعريف",
        children: [`المفهوم كما يُقدَّم في ${input.meta.subject}`, "العناصر المكونة له", "المصطلحات المرادفة"],
      },
      {
        title: "الخصائص",
        children: ["الخصائص الأساسية", "ما يميزه عن غيره", "شروط توظيفه"],
      },
      {
        title: "الأهمية",
        children: ["في حياة المتعلم", `في مادة ${input.meta.subject}`, "في الوحدة الدراسية"],
      },
      {
        title: "أمثلة وتطبيقات",
        children: ["مثال من المحيط", "وضعية تطبيقية", "تمرين إدماجي"],
      },
    ],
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
  const base: Activity[] = [
    {
      id: rid(),
      type: "individual",
      title: `تمرين تطبيقي فردي حول «${t}»`,
      objective: input.objectives?.cognitive[0]?.text ?? `توظيف «${t}» في وضعية بسيطة`,
      difficulty,
      durationMin: 10,
      grouping: "فردي",
      materials: ["الكتاب المدرسي", "الدفتر"],
      instructions: `ينجز المتعلم التمرين رقم 1 المتعلق بـ«${t}» فرديًا، مع تعليل كل خطوة من خطوات الحل. يصحّح الأستاذ عينة من الأجوبة علنًا.`,
      answerKey: "عناصر الإجابة: تحديد المطلوب، توظيف المفهوم، صياغة الجواب المعلّل.",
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

export function assessmentDemo(input: {
  meta: LessonMeta;
  objectives?: ObjectivesSet;
  options: AssessmentInput;
}): AssessmentContent {
  const { meta, options } = input;
  const t = meta.title;
  const isExam = options.kind === "exam";
  const count = Math.max(3, Math.min(12, options.questionCount));
  const per = Math.round((options.totalPoints / count) * 2) / 2;

  const questions: Question[] = isExam
    ? examQuestions(meta, options, count, per)
    : formativeQuestions(meta, count, per);

  // تصحيح مجموع النقاط ليساوي المجموع المطلوب تمامًا
  const sum = questions.reduce((a, q) => a + q.points, 0);
  const diff = Math.round((options.totalPoints - sum) * 2) / 2;
  if (questions.length > 0 && diff !== 0) {
    const last = questions[questions.length - 1]!;
    last.points = Math.max(0.5, Math.round((last.points + diff) * 2) / 2);
  }

  return {
    kind: options.kind,
    title: isExam ? `اختبار في مادة ${meta.subject} — «${t}»` : `تقويم تكويني — «${t}»`,
    instructions: isExam
      ? "أجب عن جميع الأسئلة. الإجابة على ورقة الاختبار نفسها. الدقة والتعليل مطلوبان."
      : "أجب عن الأسئلة في دفترك ثم شارك في التصحيح الجماعي.",
    questions,
    totalPoints: Math.round(questions.reduce((a, q) => a + q.points, 0) * 2) / 2,
    durationMin: options.durationMin,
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
  const templates: Question[] = [
    {
      id: rid(),
      type: "short",
      options: [], pairs: [], orderItems: [], correctOrder: [],
      text: `سؤال مباشر: عرّف «${t}» بأسلوبك الخاص.`,
      answer: "تعريف المتعلم الخاص المعبر عن الفهم.",
      points: per,
      bloom: "remember",
      difficulty: "easy",
    },
    {
      id: rid(),
      type: "short",
      options: [], pairs: [], orderItems: [], correctOrder: [],
      text: `سؤال فهم: اشرح بأمثلة من محيطك كيف يظهر «${t}» في الحياة اليومية.`,
      answer: "مثال صحيح مرتبط بالمفهوم مع شرح.",
      points: per,
      bloom: "understand",
      difficulty: "easy",
    },
    {
      id: rid(),
      type: "short",
      options: [], pairs: [], orderItems: [], correctOrder: [],
      text: `سؤال تطبيقي: وظّف ما تعلمته في «${t}» لحلّ الوضعية التالية: ${meta.unit ? `وضعية من وحدة «${meta.unit}»` : "وضعية من محيطك"} تتطلب هذا المفهوم.`,
      answer: "تطبيق سليم للمفهوم على الوضعية.",
      points: per,
      bloom: "apply",
      difficulty: "medium",
    },
    {
      id: rid(),
      type: "analytical",
      options: [], pairs: [], orderItems: [], correctOrder: [],
      text: `سؤال تحليلي: قارن بين وضعيتين تختلف فيهما نتائج توظيف «${t}»، واستنتج العامل المفسِّر.`,
      answer: "مقارنة منظمة + استنتاج مبرر.",
      points: per,
      bloom: "analyze",
      difficulty: "medium",
    },
    {
      id: rid(),
      type: "short",
      options: [], pairs: [], orderItems: [], correctOrder: [],
      text: `سؤال استنتاج: ما القاعدة العامة التي تستخلصها بعد دراسة «${t}»؟`,
      answer: "صياغة قاعدة عامة سليمة.",
      points: per,
      bloom: "synthesize",
      difficulty: "medium",
    },
  ];
  return templates.slice(0, count);
}

function examQuestions(meta: LessonMeta, options: AssessmentInput, count: number, per: number): Question[] {
  const t = meta.title;
  const social = isSocialStudies(meta.subject);
  const pool: Question[] = [
    ...(social
      ? [
          {
            id: rid(),
            type: "analytical" as const,
            text: `اعتمادًا على الوثيقة أعلاه، حلّل الظاهرة المدروسة في «${t}» وبيّن العوامل المفسرة لها ثم استخلص نتيجة عامة.`,
            document: `سند (وثيقة/نص): مقتطف ذو صلة بموضوع «${t}» من ${meta.subject} — ${meta.level}. يتضمن معطيات وأرقامًا تستدعي القراءة والتحليل والتفسير.`,
            options: [], pairs: [], orderItems: [], correctOrder: [],
            answer: "استخراج المعطيات + تحليلها + تفسيرها + استخلاص نتيجة عامة مرتبطة بالوثيقة.",
            points: per,
            bloom: "analyze" as const,
            difficulty: "medium" as const,
            part: 1,
          },
          {
            id: rid(),
            type: "integration" as const,
            text: `وضعية إدماجية: بالاعتماد على مكتسباتك حول «${t}» وعلى السند المرفق، أنجز المهمة المطلوبة في فقرة من خمسة أسطر على الأقل.`,
            document: `سند: جدول/مبيان/نص مرتبط بـ«${t}» (يُرفق عند الطباعة أو يُختار من الكتاب المدرسي).`,
            options: [], pairs: [], orderItems: [], correctOrder: [],
            answer: "معايير التقويم: فهم الوضعية، توظيف السند والمكتسبات، انسجام الإجابة، سلامة اللغة.",
            points: per + 2,
            bloom: "synthesize" as const,
            difficulty: "hard" as const,
            part: 2,
          },
        ]
      : []),
    {
      id: rid(),
      type: "mcq",
      pairs: [], orderItems: [], correctOrder: [],
      text: `أيُّ العبارات الآتية صحيحة فيما يخصّ درس «${t}»؟`,
      options: [
        { text: `يُدرَس «${t}» في مادة ${meta.subject} ضمن ${meta.level}.`, isCorrect: true },
        { text: `«${t}» خارج نطاق برنامج ${meta.level}.`, isCorrect: false },
        { text: `لا علاقة لـ«${t}» بوحدة «${meta.unit || t}».`, isCorrect: false },
        { text: `«${t}» مفهوم يخص الموظفين فقط.`, isCorrect: false },
      ],
      answer: "العبارة الأولى.",
      points: per,
      bloom: "remember",
      difficulty: "easy",
      part: 1,
    },
    {
      id: rid(),
      type: "mcq",
      pairs: [], orderItems: [], correctOrder: [],
      text: `ما الهدف الأساسي من دراسة «${t}» في هذه الوحدة؟`,
      options: [
        { text: "بناء موارد معرفية ومنهجية قابلة للتوظيف في وضعيات دالة.", isCorrect: true },
        { text: "حفظ المعلومات فقط دون توظيفها.", isCorrect: false },
        { text: "ملء أوراق إدارية.", isCorrect: false },
        { text: "لا هدف واضح للدراسة.", isCorrect: false },
      ],
      answer: "الخيار الأول.",
      points: per,
      bloom: "understand",
      difficulty: "easy",
    },
    {
      id: rid(),
      type: "true_false",
      options: [], pairs: [], orderItems: [], correctOrder: [],
      text: `صح أم خطأ مع التعليل: «${t}» من المفاهيم الأساسية في وحدة «${meta.unit || t}».`,
      answer: "صح — مع تعليل من مضمون الدرس.",
      points: per,
      bloom: "understand",
      difficulty: "easy",
    },
    {
      id: rid(),
      type: "true_false",
      options: [], pairs: [], orderItems: [], correctOrder: [],
      text: "صح أم خطأ مع التعليل: التقويم التكويني يكون في نهاية السنة فقط.",
      answer: "خطأ — التقويم التكويني مرحلي يرافق التعلم.",
      points: per,
      bloom: "understand",
      difficulty: "easy",
    },
    {
      id: rid(),
      type: "matching",
      options: [], orderItems: [], correctOrder: [],
      text: "طابق بين كل مرحلة من مراحل الحصة ووظيفتها:",
      pairs: [
        { left: "وضعية الانطلاق", right: "إثارة الفضول واستحضار المكتسبات" },
        { left: "بناء التعلمات", right: "إنجاز الأنشطة وبناء المعرفة" },
        { left: "الاستثمار", right: "توظيف المكتسبات في وضعيات جديدة" },
        { left: "التقويم", right: "قياس مدى تحقق الأهداف" },
      ],
      answer: "1-ب، 2-ج، 3-د، 4-أ (حسب الترتيب المعطى).",
      points: per,
      bloom: "understand",
      difficulty: "medium",
    },
    {
      id: rid(),
      type: "fill_blank",
      options: [], pairs: [], orderItems: [], correctOrder: [],
      text: `أكمل: يُدرَس «${t}» ضمن ______ في مادة ______، ويُقوَّم المتعلم بواسطة ______ و________.`,
      answer: `الوحدة «${meta.unit || "..."}» / ${meta.subject} / التقويم التكويني / الاختبار.`,
      points: per,
      bloom: "remember",
      difficulty: "easy",
    },
    {
      id: rid(),
      type: "integration",
      options: [], pairs: [], orderItems: [], correctOrder: [],
      text: `وضعية إدماجية: تواجه زميلك في ${meta.level} مشكلة حقيقية من محيطكم تتطلب توظيف موارده حول «${t}» مع موارد أخرى من الوحدة. صِف المشكلة ثم اقترح حلًا معلّلًا في خمس إلى ثماني أسطر.`,
      answer: "معايير التقويم: فهم الوضعية، توظيف الموارد الملائمة، انسجام الحل، سلامة اللغة.",
      points: per + 2,
      bloom: "synthesize",
      difficulty: "hard",
    },
    {
      id: rid(),
      type: "ordering",
      options: [], pairs: [],
      text: "رتّب مراحل الحصة الصفية الترتيب الصحيح: (التقويم، وضعية الانطلاق، الاستثمار، بناء التعلمات)",
      orderItems: ["التقويم", "وضعية الانطلاق", "الاستثمار", "بناء التعلمات"],
      correctOrder: ["وضعية الانطلاق", "بناء التعلمات", "الاستثمار", "التقويم"],
      answer: "وضعية الانطلاق ← بناء التعلمات ← الاستثمار ← التقويم.",
      points: per,
      bloom: "understand",
      difficulty: "medium",
    },
    {
      id: rid(),
      type: "short",
      options: [], pairs: [], orderItems: [], correctOrder: [],
      text: `سؤال قصير: اذكر عنصرين فقط من عناصر «${t}» الأساسية.`,
      answer: "أي عنصرين صحيحين من عناصر الدرس.",
      points: per,
      bloom: "remember",
      difficulty: "easy",
    },
    {
      id: rid(),
      type: "analytical",
      options: [], pairs: [], orderItems: [], correctOrder: [],
      text: `سؤال تحليلي: حلّل العلاقة بين «${t}» والمفاهيم السابقة في الوحدة، وبيّن أثر الفهم الجيد له في نتائج المتعلم.`,
      answer: "تحليل يبرز الترابط بين المفاهيم وأثره على التعلمات اللاحقة.",
      points: per,
      bloom: "analyze",
      difficulty: "hard",
    },
  ];
  return pool.slice(0, count);
}

/* ============================================================
 * شبكة التقييم
 * ============================================================ */

export function rubricDemo(input: RubricInput): RubricContent {
  const task = input.task;
  const n = Math.max(2, Math.min(6, input.criteriaCount));
  const pool = [
    {
      name: "دقة المحتوى العلمي",
      levels: {
        excellent: "المعلومات كلها صحيحة ومستوفاة، والمفاهيم موظَّفة بدقة كاملة.",
        very_good: "المعلومات صحيحة مع نقص طفيف في الاستيفاء.",
        good: "المعلومات صحيحة في مجملها مع أخطاء جزئية غير جوهرية.",
        needs_improvement: "أخطاء جوهرية في المفاهيم أو نقص كبير في المعلومات.",
      },
    },
    {
      name: "تنظيم الإجابة ومنهجية العمل",
      levels: {
        excellent: "إجابة منظمة تمامًا: مقدمة، عرض مراحل، خلاصة، بلغة سليمة.",
        very_good: "تنظيم واضح مع بعض الارتباك في العرض.",
        good: "تنظيم مقبول لكن يتطلب تدخلًا لتحسين البنية.",
        needs_improvement: "إجابة مبعثرة بلا بنية واضحة.",
      },
    },
    {
      name: "توظيف المفاهيم والمصطلحات",
      levels: {
        excellent: "توظيف سليم ودال للمصطلحات في سياقات مناسبة كليًا.",
        very_good: "توظيف جيد مع أخطاء لغوية/مصطلحية قليلة.",
        good: "توظيف متوسط، بعض المصطلحات مستعملة في غير معناها.",
        needs_improvement: "مصطلحات غير موظفة أو مستعملة عشوائيًا.",
      },
    },
    {
      name: "المشاركة والتعاون",
      levels: {
        excellent: "مشاركة فاعلة ومبادرة ومسؤولية كاملة داخل المجموعة.",
        very_good: "مشاركة منتظمة مع مبادرة محدودة.",
        good: "مشاركة عند الطلب فقط.",
        needs_improvement: "مشاركة ضعيفة أو سلبية.",
      },
    },
    {
      name: "الإبداع والأصالة",
      levels: {
        excellent: "أفكار أصيلة وطرق عرض مبتكرة تمامًا.",
        very_good: "لمسات إبداعية واضحة في المنتج.",
        good: "التزام بالحد الأدنى دون إضافة إبداعية.",
        needs_improvement: "عمل منسوخ أو خالٍ من أي لمسة شخصية.",
      },
    },
    {
      name: "احترام الزمن والتسليم",
      levels: {
        excellent: "العمل مسلَّم في الوقت المحدد ومكتمل.",
        very_good: "تأخير أو نقص طفيف جدًا.",
        good: "تأخير ملحوظ أو نقص في عنصر واحد.",
        needs_improvement: "عمل غير مكتمل أو تأخير كبير.",
      },
    },
  ];
  return {
    task,
    level: input.level,
    competency: input.competency,
    criteria: pool.slice(0, n).map((c) => ({ id: rid(), name: c.name, weight: 1, levels: { ...c.levels } })),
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
      const { meta, strategy, objective } = input as {
        meta: LessonMeta;
        strategy: string;
        objective: string;
      };
      return activeCardDemo({ meta, strategy, objective });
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
          kind: /اختبار|exam/.test(meta.title ?? "") ? "exam" : "formative",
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
