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
import { strategyDisplayName } from "@/data/strategy-labels";
import { isSocialStudies } from "@/data/subject-families";
import {
  topStrategyForMeta,
  buildStrategyProfileContent,
} from "@/lib/strategies/recommend";
import { referenceSituationsForTopic } from "@/data/reference-situations";
import { bemExamplesForTopic } from "@/data/bem-exams";
import { suggestedBankResources, bankCategoryLabels } from "@/data/resource-bank";
import { getRegion } from "@/data/regions";
import { SITUATIONS, getSituations } from "@/data/situations";
import { getCompetencyData } from "@/data/competencies";
import {
  getAssessmentRule,
  getCombinedExamStructure,
  INTEGRATION_RUBRIC,
} from "@/data/assessment-rules";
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

/** مطابقة عنوان درس مع بنك الوضعيات الرسمي — لاستنتاج المقطع تلقائيًا */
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
      if (s.title === title || s.title.includes(title) || title.includes(s.title)) {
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
  // حالة حرجة: 4AM وطني الاحتلال — أهداف محددة من صورتك (لا حشو)
  if (meta.level === "السنة الرابعة متوسط" && meta.subject === "التاريخ" && meta.unit === "التاريخ الوطني" && /الاحتلال الفرنسي للجزائر ومقاومته/.test(t)) {
    return {
      cognitive: [
        { text: "يحدد مراحل الاحتلال الفرنسي للجزائر (1830-1834) وتواريخها الرئيسة (إنزال سيدي فرج 14 جوان 1830، سقوط العاصمة 5 جويلية 1830، معاهدة الاستسلام).", bloom: "remember" },
        { text: "يشرح السياسة الاستعمارية الفرنسية في الجزائر (مصادرة الأراضي 1830-1870، الاستيطان الرسمي، قانون الأهالي 1881) وأهدافها.", bloom: "understand" },
        { text: "يصنف المقاومة الوطنية إلى منظمة (الأمير عبد القادر 1832-1847، أحمد باي 1830-1848) وغير منظمة (مقاومات شعبية كالزعاطشة) ويقارن بينهما.", bloom: "analyze" },
      ],
      skill: [
        { text: "يقرأ خريطة مراحل الاحتلال وجدول المقاومات الشعبية ويستخرج منها المعطيات بدقة.", bloom: "apply" },
        { text: "ينجز خطًا زمنيًا يرتب مراحل الاحتلال والمقاومات مع تحديد فتراتها وزعمائها.", bloom: "synthesize" },
      ],
      affective: [
        { text: "يقدّر تضحيات المقاومين الجزائريين في سبيل الحرية والسيادة.", bloom: "evaluate" },
        { text: "يعتز بالهوية الوطنية ويرفض كل أشكال الاستعمار.", bloom: "evaluate" },
      ],
    };
  }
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
  if (meta.level === "السنة الرابعة متوسط" && meta.subject === "التاريخ" && meta.unit === "التاريخ الوطني" && /الاحتلال الفرنسي للجزائر ومقاومته/.test(t)) {
    return {
      target: "يقدم عرضا حول سير الاحتلال الفرنسي وأساليب المقاومة الوطنية له — مستخلصًا مراحل الاحتلال، والمقاومة المنظمة وغير المنظمة، والسياسة الاستعمارية، والمقاومة السياسية.",
      finals: ["يقدم عرضا حول سير الاحتلال الفرنسي وأساليب المقاومة الوطنية له"],
      components: ["تحليل مراحل الاحتلال الفرنسي 1830-1834", "تصنيف المقاومة إلى منظمة وغير منظمة", "تحليل السياسة الاستعمارية (مصادرة الأراضي، الاستيطان، قانون الأهالي)", "تحليل المقاومة السياسية (جمعية العلماء، نجم شمال إفريقيا)"],
      knowledgeResources: ["مراحل الاحتلال الفرنسي", "المقاومة المنظمة: الأمير عبد القادر، أحمد باي", "المقاومة غير المنظمة: الزعاطشة وغيرها", "السياسة الاستعمارية", "المقاومة السياسية"],
      methodologicalResources: ["قراءة الخرائط التاريخية", "تحليل الجداول الزمنية", "مقارنة الوثائق"],
    };
  }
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

/** مذكرة يومية رسمية للوضع التجريبي — بوضعيات حقيقية من مذكرات الأساتذة */
export function dailyMemoDemo(meta: LessonMeta, strategy: string): DailyMemoContent {
  /* الوضعيات المرجعية لنفس الدرس تحديدًا (نفس المستوى + المادة + العنوان)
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
  return {
    competencyComponent: `يتمرس على أدوات مادة ${meta.subject} من خلال وضعية «${t}» وفق استراتيجية ${strategy}.`,
    product: "أثر كتابي: إجابة منظمة عن التعليمات في الدفتر (تعريفات، تصنيف في جدول، استنتاج).",
    /* الأولوية: الوضعية الحقيقية من مذكرات الأساتذة ← ثم المحيط ← ثم البنية العامة */
    entrySituation:
      (example && example.length > 40)
        ? example
        : meta.region
          ? `بمناسبة دراسة «${t}»، لاحظتم في محيطكم بولاية ${meta.region}${meta.regionNotes ? ` (${meta.regionNotes.slice(0, 110)})` : ` (${getRegion(meta.region)?.context.slice(0, 90) ?? ""}…)`} ظاهرةً لها صلة بالموضوع، فطلب منكم الأستاذ دراستها من واقع محيطكم للتوصل إلى تفسير علمي مقنع.`
          : meta.regionNotes
            ? `في محيط مؤسستكم (${meta.regionNotes.slice(0, 120)}…) ظهرت مناقشات حول «${t}» أثارت فضولكم، فطلب منكم الأستاذ دراسة الموضوع من واقع محيطكم للتوصل إلى تفسير علمي.`
            : `في نقاش حول «${t}» مع زملائك ظهر اختلاف في الآراء حول أهم جوانبه، فطلب منكم الأستاذ دراسة الموضوع من خلال سندات الكتاب لإيجاد تفسير مقنع.`,
    partialSituations: partial ? [partial] : [],
    /* التعليمات من الوضعية الحقيقية إن وُجدت — بنك المذكرات المرجعية */
    instructions: extractInstructions(example ?? "", partial, t),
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
      return `وضعية إدماج جزئي: بعد معالجة وضعية «${t}»، غاب أحد زملائك عن الحصة فطلب منك الأستاذ مساعدته — أعدّ منتوجًا مركبًا (فقرة موجزة أو خطاطة أو جدول) تلخص فيه أهم المفاهيم والمعطيات المستخلصة من «${t}» موظفًا السندات المدروسة، ليكون مرجعًا لزميلك عند عودته.`;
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
      dailyMemo: (() => {
      if (meta.level === "السنة الرابعة متوسط" && meta.subject === "التاريخ" && meta.unit === "التاريخ الوطني" && /الاحتلال الفرنسي للجزائر ومقاومته/.test(t)) {
        return {
          competencyComponent: "تحليل سير الاحتلال الفرنسي وأساليب المقاومة الوطنية (مراحل الاحتلال، المقاومة المنظمة وغير المنظمة، السياسة الاستعمارية، المقاومة السياسية) وفق استراتيجية التعلم التعاوني.",
          product: "أثر كتابي منظم: عرض يوضح سير الاحتلال (مراحل 1830-1834) وأساليب المقاومة (المنظمة: الأمير عبد القادر وأحمد باي، غير المنظمة: ثورات شعبية) ومظاهر السياسة الاستعمارية (مصادرة الأراضي، الاستيطان، قانون الأهالي) والمقاومة السياسية (جمعية العلماء، نجم شمال إفريقيا) — في جدول أو خطاطة مع خريطة.",
          entrySituation: "في إطار تحضيرك لمعرض تاريخي حول الاحتلال الفرنسي للجزائر، جمعت صورًا وخرائط ووثائق عن مراحل الاحتلال (1830-1834)، والمقاومة المنظمة (الأمير عبد القادر، أحمد باي) وغير المنظمة (مقاومات شعبية)، والسياسة الاستعمارية (مصادرة الأراضي، الاستيطان، قانون الأهالي)، والمقاومة السياسية (جمعية العلماء، نجم شمال إفريقيا). طُلب منك تقديم عرض يوضح سير الاحتلال وأساليب المقاومة الوطنية له — اعتمادًا على السندات (خرائط الاحتلال، جدول المقاومات الشعبية، نص السياسة الاستعمارية) ومكتسباتك القبلية، قدّم عرضًا يبرز المراحل والأبطال والسياسات",
          partialSituations: ["اعتمادًا على خريطة مراحل الاحتلال الفرنسي للجزائر (1830-1847) وجدول المقاومات الشعبية والمنظمة (الأمير عبد القادر 1832-1847، أحمد باي 1830-1848) ونص حول السياسة الاستعمارية (مصادرة الأراضي 1830-1870، الاستيطان الرسمي، قانون الأهالي 1881) ومقتطف عن المقاومة السياسية (بيان جمعية العلماء 1931، نجم شمال إفريقيا 1926): حلّل المراحل وصنّف المقاومة إلى منظمة وغير منظمة، وبيّن مظاهر السياسة الاستعمارية ورد الفعل السياسي."],
          instructions: [
            { text: "اعتمادًا على خريطة مراحل الاحتلال الفرنسي للجزائر (1830-1847) وجدول المقاومات الشعبية والمنظمة (الأمير عبد القادر 1832-1847، أحمد باي 1830-1848) ونص حول السياسة الاستعمارية (مصادرة الأراضي 1830-1870، الاستيطان الرسمي، قانون الأهالي 1881) ومقتطف عن المقاومة السياسية (بيان جمعية العلماء 1931، نجم شمال إفريقيا 1926): حلّل المراحل وصنّف المقاومة إلى منظمة وغير منظمة، وبيّن مظاهر السياسة الاستعمارية ورد الفعل السياسي.", sources: "خرائط الاحتلال، جدول المقاومات الشعبية، نص السياسة الاستعمارية، صور المقاومات", knowledge: "مراحل الاحتلال، المقاومة المنظمة وغير المنظمة، السياسة الاستعمارية، المقاومة السياسية", concepts: ["مراحل الاحتلال", "المقاومة المنظمة", "المقاومة غير المنظمة", "السياسة الاستعمارية", "المقاومة السياسية"], indicators: "يحلل المراحل ويصنف المقاومة ويبين السياسة" },
            { text: "حلّل المعطيات المستخرجة ونظّمها في جدول أو خطاطة: مراحل الاحتلال، المقاومة المنظمة/غير المنظمة، السياسة الاستعمارية، المقاومة السياسية.", sources: "الوثائق والخرائط المرافقة للوضعية", knowledge: "التنظيم والمقارنة والربط بين المعطيات.", concepts: ["التحليل", "التركيب"], indicators: "ينظّم المعطيات ويربط بينها" },
            { text: "استنتج الخلاصة العامة وقدمها كتابيًا: ما هي أساليب المقاومة الوطنية للاحتلال الفرنسي؟", sources: "مجموع السندات المدروسة", knowledge: "الاستخلاص والصياغة السليمة.", concepts: ["الاستنتاج"], indicators: "يصوغ استنتاجًا سليمًا" },
          ],
          integrationSituation: "وضعية إدماج: بعد معالجة وضعية الاحتلال الفرنسي ومقاومته، غاب أحد زملائك فطلب منك الأستاذ تلخيص مراحل الاحتلال والمقاومة بأنواعها والسياسة الاستعمارية في خطاطة يرجع إليها عند عودته."
        };
      }
      return dailyMemoDemo(meta, stratLabel);
    })(),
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
    dailyMemo: (() => {
      if (meta.level === "السنة الرابعة متوسط" && meta.subject === "التاريخ" && meta.unit === "التاريخ الوطني" && /الاحتلال الفرنسي للجزائر ومقاومته/.test(t)) {
        return {
          competencyComponent: "تحليل سير الاحتلال الفرنسي وأساليب المقاومة الوطنية (مراحل الاحتلال، المقاومة المنظمة وغير المنظمة، السياسة الاستعمارية، المقاومة السياسية) وفق استراتيجية التعلم التعاوني.",
          product: "أثر كتابي منظم: عرض يوضح سير الاحتلال (مراحل 1830-1834) وأساليب المقاومة (المنظمة: الأمير عبد القادر وأحمد باي، غير المنظمة: ثورات شعبية) ومظاهر السياسة الاستعمارية (مصادرة الأراضي، الاستيطان، قانون الأهالي) والمقاومة السياسية (جمعية العلماء، نجم شمال إفريقيا) — في جدول أو خطاطة مع خريطة.",
          entrySituation: "في إطار تحضيرك لمعرض تاريخي حول الاحتلال الفرنسي للجزائر، جمعت صورًا وخرائط ووثائق عن مراحل الاحتلال (1830-1834)، والمقاومة المنظمة (الأمير عبد القادر، أحمد باي) وغير المنظمة (مقاومات شعبية)، والسياسة الاستعمارية (مصادرة الأراضي، الاستيطان، قانون الأهالي)، والمقاومة السياسية (جمعية العلماء، نجم شمال إفريقيا). طُلب منك تقديم عرض يوضح سير الاحتلال وأساليب المقاومة الوطنية له — اعتمادًا على السندات (خرائط الاحتلال، جدول المقاومات الشعبية، نص السياسة الاستعمارية) ومكتسباتك القبلية، قدّم عرضًا يبرز المراحل والأبطال والسياسات",
          partialSituations: ["اعتمادًا على خريطة مراحل الاحتلال الفرنسي للجزائر (1830-1847) وجدول المقاومات الشعبية والمنظمة (الأمير عبد القادر 1832-1847، أحمد باي 1830-1848) ونص حول السياسة الاستعمارية (مصادرة الأراضي 1830-1870، الاستيطان الرسمي، قانون الأهالي 1881) ومقتطف عن المقاومة السياسية (بيان جمعية العلماء 1931، نجم شمال إفريقيا 1926): حلّل المراحل وصنّف المقاومة إلى منظمة وغير منظمة، وبيّن مظاهر السياسة الاستعمارية ورد الفعل السياسي."],
          instructions: [
            { text: "اعتمادًا على خريطة مراحل الاحتلال الفرنسي للجزائر (1830-1847) وجدول المقاومات الشعبية والمنظمة (الأمير عبد القادر 1832-1847، أحمد باي 1830-1848) ونص حول السياسة الاستعمارية (مصادرة الأراضي 1830-1870، الاستيطان الرسمي، قانون الأهالي 1881) ومقتطف عن المقاومة السياسية (بيان جمعية العلماء 1931، نجم شمال إفريقيا 1926): حلّل المراحل وصنّف المقاومة إلى منظمة وغير منظمة، وبيّن مظاهر السياسة الاستعمارية ورد الفعل السياسي.", sources: "خرائط الاحتلال، جدول المقاومات الشعبية، نص السياسة الاستعمارية، صور المقاومات", knowledge: "مراحل الاحتلال، المقاومة المنظمة وغير المنظمة، السياسة الاستعمارية، المقاومة السياسية", concepts: ["مراحل الاحتلال", "المقاومة المنظمة", "المقاومة غير المنظمة", "السياسة الاستعمارية", "المقاومة السياسية"], indicators: "يحلل المراحل ويصنف المقاومة ويبين السياسة" },
            { text: "حلّل المعطيات المستخرجة ونظّمها في جدول أو خطاطة: مراحل الاحتلال، المقاومة المنظمة/غير المنظمة، السياسة الاستعمارية، المقاومة السياسية.", sources: "الوثائق والخرائط المرافقة للوضعية", knowledge: "التنظيم والمقارنة والربط بين المعطيات.", concepts: ["التحليل", "التركيب"], indicators: "ينظّم المعطيات ويربط بينها" },
            { text: "استنتج الخلاصة العامة وقدمها كتابيًا: ما هي أساليب المقاومة الوطنية للاحتلال الفرنسي؟", sources: "مجموع السندات المدروسة", knowledge: "الاستخلاص والصياغة السليمة.", concepts: ["الاستنتاج"], indicators: "يصوغ استنتاجًا سليمًا" },
          ],
          integrationSituation: "وضعية إدماج: بعد معالجة وضعية الاحتلال الفرنسي ومقاومته، غاب أحد زملائك فطلب منك الأستاذ تلخيص مراحل الاحتلال والمقاومة بأنواعها والسياسة الاستعمارية في خطاطة يرجع إليها عند عودته."
        };
      }
      return dailyMemoDemo(meta, stratLabel);
    })(),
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
  /* مصطلحات الوضعية نفسها فقط — عنوانها + المصطلحات المنهجية للمقاربة
     (لا تُدرج عناوين الوضعيات الشقيقة: كل وضعية درس مستقل بمصطلحاته) */
  return [
    {
      term: t,
      definition: `المفهوم المحوري في وضعية «${t}» — راجع تعريفه الدقيق في الكتاب المدرسي وأتمِله بأمثلة من سندات الوضعية.`,
    },
    {
      term: "الوضعية-المشكلة",
      definition: "موقف دال من محيط المتعلم يُثير مشكلة تدفعه للبحث عن الحل باستثمار سنداته ومكتسباته القبلية.",
    },
    {
      term: "السند",
      definition: "كل وثيقة تخدم التعلم (نص، صورة، خريطة، جدول، مبيان، أثر مادي) ترافق الوضعية وتسند تعليماتها.",
    },
    {
      term: "وضعية الإدماج",
      definition: "وضعية مركّبة تُوظَّف فيها موارد متعددة لحل مشكلة ذات دلالة، وتُقوَّم بالمعايير الأربعة الرسمية.",
    },
    {
      term: "الكفاءة الختامية للمقطع",
      definition: "القدرة المستهدفة في نهاية المقطع، تُبنى تدريجيًا عبر وضعياته التعليمية المتكاملة.",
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
}): ActiveCardContent {
  const strat = input.strategy in strategyCards ? input.strategy : "cooperative_learning";
  const card = strategyCards[strat]!;
  const label = strategyDisplayName(strat) || strat;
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
        children: ["في حياة المتعلم", `في مادة ${input.meta.subject}`, "في المقطع الدراسي"],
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

  /* الاختبار: البنية الرسمية وحدها تحدد الأسئلة والنقاط (لا القوالب العامة) */
  const questions: Question[] = isExam
    ? examQuestions(meta, options)
    : formativeQuestions(meta, count, per);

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
  const examTitle = combined
    ? combined.isCombined
      ? `اختبار في مادة التاريخ والجغرافيا — «${t}»`
      : `اختبار في مادة التربية المدنية — «${t}»`
    : `اختبار في مادة ${meta.subject} — «${t}»`;

  return {
    kind: options.kind,
    title: isExam ? examTitle : `تقويم تكويني — «${t}»`,
    instructions: isExam
      ? "أجب عن جميع الوضعيات على ورقة الاختبار نفسها، مع مراعاة التدرج: الوضعيات البسيطة أولًا ثم الوضعية الإدماجية لكل مادة. الدقة والتعليل والتنظيم معايير معتمدة في التصحيح."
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

function examQuestions(meta: LessonMeta, options: AssessmentInput): Question[] {
  const t = meta.title;
  const rule = getAssessmentRule(meta.level, meta.subject);
  const combined = getCombinedExamStructure(meta.level, meta.subject);
  const levelId = levelShortFromName(meta.level);
  const subjectKey = /جغراف/i.test(meta.subject) ? "sub-geo" : /مدني/i.test(meta.subject) ? "sub-civ" : "sub-hist";
  const siblings = getSituations(levelId, subjectKey, meta.unit ?? "")
    .filter((s) => !s.integration && s.title !== t && s.title !== (meta.sequence ?? ""));
  const segLabel = (meta.unit ?? "المقطع")
    .replace(/المقطع\s+\S+:\s*/, "")
    .replace(/\s*\(\d+\s*سا\)\s*/, "")
    .trim() || "المقطع";
  const rubricText = INTEGRATION_RUBRIC.map((r) => `${r.name} (${r.indicators})`).join(" • ");
  /* المصطلح الثاني: وضعية شقيقة من نفس المقطع (لا الوضعية الحالية نفسها) */
  const secondTerm = siblings[0]?.title ?? `مصطلح أساسي من وضعية «${t}»`;

  /* ═══ المادة الموازية في الاختبار المشترك (تاريخ ↔ جغرافيا):
     جزء المادة الأخرى يسأل عن وضعيات مقطعها الموازي — لا عن درس المادة الحالية ═══ */
  const isGeoLesson = /جغراف/i.test(meta.subject);
  const otherKey = isGeoLesson ? "sub-hist" : "sub-geo";
  const mySegments = Object.keys(SITUATIONS[levelId]?.[subjectKey] ?? {});
  const otherSegments = Object.keys(SITUATIONS[levelId]?.[otherKey] ?? {});
  const segIndex = mySegments.findIndex(
    (name) => (meta.unit ?? "").includes(name) || name.includes(segLabel),
  );
  const otherSegName = otherSegments[segIndex >= 0 ? segIndex : 0] ?? "";
  const otherSituations = otherSegName
    ? (SITUATIONS[levelId]?.[otherKey]?.[otherSegName] ?? []).filter((s) => !s.integration)
    : [];
  const otherSeg = otherSegName || "مقطع المادة الموازية";
  const otherT = otherSituations[0]?.title ?? "الوضعية المدروسة في المقطع";
  const otherSecond = otherSituations[1]?.title ?? otherT;
  /* معطيات جزء التاريخ وجزء الجغرافيا حسب مادة الدرس الحالي */
  const histT = isGeoLesson ? otherT : t;
  const histSecond = isGeoLesson ? otherSecond : secondTerm;
  const histSeg = isGeoLesson ? otherSeg : segLabel;
  const geoT = isGeoLesson ? t : otherT;
  const geoSeg = isGeoLesson ? segLabel : otherSeg;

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
    const per1 = p1 / 4;
    return [
      q({
        type: "short",
        subject: "التربية المدنية",
        text: `الوضعية الأولى: عرّف المصطلحين الآتيين: «${t}»، «${secondTerm}».`,
        answer: "التعريفان الدقيقان كما وردا في الكتاب المدرسي (نقطة لكل عنصر صحيح من التعريف).",
        points: per1,
        bloom: "remember",
        difficulty: "easy",
      }),
      q({
        type: "true_false",
        subject: "التربية المدنية",
        text: `الوضعية الثانية: ضع علامة (صح) أو (خطأ) مع التعليل: «تمكّن وضعية «${t}» المتعلم من بناء موقف إيجابي من قضايا محيطه ضمن مقطع «${segLabel}».»`,
        answer: "صح — مع التعليل بمورد واحد على الأقل من موارد الوضعية.",
        points: per1,
        bloom: "understand",
        difficulty: "easy",
      }),
      q({
        type: "matching",
        subject: "التربية المدنية",
        text: `الوضعية الثالثة: صنّف العناصر الآتية في الخانة المناسبة من الجدول (حق / واجب / قيمة): «………»، «………»، «………» (عناصر من وضعية «${t}»).`,
        pairs: [
          { left: "……… (عنصر من الوضعية)", right: "حق" },
          { left: "……… (عنصر من الوضعية)", right: "واجب" },
          { left: "……… (عنصر من الوضعية)", right: "قيمة" },
        ],
        answer: "التصنيف السليم وفق مضمون الوضعية في الكتاب المدرسي.",
        points: per1,
        bloom: "analyze",
        difficulty: "medium",
      }),
      q({
        type: "short",
        subject: "التربية المدنية",
        text: `الوضعية الرابعة: علّل في سطرين أهمية ما تدرسه في وضعية «${t}» لممارستك اليومية في محيطك.`,
        answer: "تعليل يربط مضمون الوضعية بممارسة واقعية من محيط المتعلم.",
        points: per1,
        bloom: "analyze",
        difficulty: "medium",
      }),
      q({
        type: "integration",
        subject: "التربية المدنية",
        part: 2,
        text: `الوضعية الإدماجية: شاهدتَ في نشرة إخبارية موقفًا من محيطك له صلة بموضوع «${t}»، فطلب منك أستاذك تحرير فقرة من ثمانية أسطر تبين فيها موقفك معللًا بما درسته في مقطع «${segLabel}».`,
        document: "السند: مادة من الدستور أو نص قانوني له صلة بـ«t» (أرفق نصّه عند الطباعة من الكتاب المدرسي).",
        answer: `عناصر الإجابة النموذجية + شبكة التقويم: ${rubricText}`,
        points: p2,
        bloom: "synthesize",
        difficulty: "hard",
      }),
    ];
  }

    /* ═══ ورقة مشتركة: التاريخ + الجغرافيا (بنية دليل 2018 ومواضيع BEM) ═══ */
  const hist = combined.subjects[0]!;
  const geo = combined.subjects[1]!;
  const histBp = hist.rule.blueprint;
  const geoBp = geo.rule.blueprint;
  const isBem = histBp.part1Points === 9;

  /* — الجزء الأول: التاريخ (وضعيات بسيطة متدرجة) — */
  const histPart1: Question[] = [
    q({
      type: "short",
      subject: "التاريخ",
      text: `الوضعية الأولى: عرّف المصطلحين الآتيين: «${histT}»، «${histSecond}».`,
      answer: "التعريفان الدقيقان كما وردا في الكتاب المدرسي.",
      points: 2,
      bloom: "remember",
      difficulty: "easy",
    }),
    q({
      type: "true_false",
      subject: "التاريخ",
      text: `الوضعية الثانية: ضع علامة (صح) أو (خطأ) مع التعليل: «شكّلت وضعية «${histT}» موردًا أساسيًا لبلوغ الكفاءة الختامية لمقطع «${histSeg}».»`,
      answer: "صح — مع الاستدلال بمورد واحد على الأقل من موارد الوضعية.",
      points: isBem ? 2 : 3,
      bloom: "understand",
      difficulty: "easy",
    }),
    q({
      type: "analytical",
      subject: "التاريخ",
      text: `الوضعية الثالثة: اعتمادًا على الوثيقة، أجب: استخرج معلومتين صريحتين، ثم بيّن العلاقة بينهما وبين موضوع «${histT}».`,
      document: `السند: وثيقة تاريخية لها صلة بوضعية «${histT}» (نص/خريطة/مبيان من الكتاب المدرسي — أرفقها عند الطباعة مع الإشارة إلى المصدر والتاريخ).`,
      answer: "استخراج المعطيات الصريحة + الربط بموضوع الوضعية (قراءة، تحليل، تفسير).",
      points: isBem ? 2 : 3,
      bloom: "analyze",
      difficulty: "medium",
    }),
  ];
  if (isBem) {
    histPart1.push(
      q({
        type: "short",
        subject: "التاريخ",
        text: `الوضعية الرابعة: صنّف الأحداث الآتية من «${histT}» في الجدول حسب الميدان (السياسي، الاقتصادي، الاجتماعي، الثقافي): «………»، «………»، «………» (من مقطع «${histSeg}»).`,
        answer: `تصنيف سليم وفق ميادين مقطع «${histSeg}» كما في الكتاب المدرسي.`,
        points: 3,
        bloom: "analyze",
        difficulty: "medium",
      }),
    );
  }

  /* — الجزء الثاني: وضعية الإدماج في التاريخ — */
  const histIntegration = q({
    type: "integration",
    subject: "التاريخ",
    part: 2,
    text: `الوضعية الإدماجية: خلال مناقشة مع زملائك حول «${histT}» ظهر اختلاف في المواقف، فاحتكما إليك. اعتمادًا على السندات وعلى مكتسباتك القبلية، حرّر موضوعًا من ثمانية أسطر تُبيّن فيه رأيك معللًا بما درسته في مقطع «${histSeg}».`,
    document: `السند 1: مقتطف ذو صلة بـ«${histT}» (نص تاريخي من الكتاب المدرسي مع إشارة مصدرية). السند 2: خريطة أو مبيان مرتبط بالمقطع (أرفقهما عند الطباعة).`,
    answer: `عناصر الإجابة النموذجية + شبكة التقويم: ${rubricText}`,
    points: histBp.part2Points,
    bloom: "synthesize",
    difficulty: "hard",
  });

  /* — الجغرافيا: وضعيات بسيطة + وضعية إدماجية — */
  const geoPart1: Question[] = [
    q({
      type: "short",
      subject: "الجغرافيا",
      text: `الوضعية الأولى: اشرح بمفرداتك الظاهرة المدروسة في «${geoT}» موضحًا العامل الأساسي المفسِّر لها.`,
      answer: "شرح سليم يوظف مفردات جغرافية دقيقة والعامل المفسّر من الكتاب المدرسي.",
      points: geoBp.part1Points / 2,
      bloom: "understand",
      difficulty: "easy",
    }),
    q({
      type: "analytical",
      subject: "الجغرافيا",
      text: `الوضعية الثانية: اعتمادًا على المعطيات (الجدول/المبيان/الخريطة)، استخرج الخصائص الأساسية ثم استنتج العلاقة بينها وبين موضوع «${geoT}».`,
      document: "السند: جدول إحصائي أو مبيان أو خريطة ذات صلة بالوضعية (من الكتاب المدرسي — أرفقها عند الطباعة مع العنوان والمفتاح).",
      answer: "قراءة السند (العنوان، الوحدة، الاتجاه العام) + استخراج الخصائص + الاستنتاج.",
      points: geoBp.part1Points / 2,
      bloom: "analyze",
      difficulty: "medium",
    }),
  ];
  const geoIntegration = q({
    type: "integration",
    subject: "الجغرافيا",
    part: 2,
    text: `الوضعية الإدماجية: استغرب أحد أفراد أسرتك ظاهرة لها صلة بـ«${geoT}» أثناء مشاهدة تقرير، فطلب منك توضيحًا. اعتمادًا على السندات وعلى مكتسباتك، حرّر فقرة من ستة أسطر تشرح فيها الظاهرة والعلاقة بمقطع «${geoSeg}».`,
    document: `السند 1: جدول إحصائي أو معطيات خريطة من الواقع الجزائري ذات صلة بالمقطع. السند 2: نص قصير من الكتاب المدرسي (أرفقهما عند الطباعة).`,
    answer: `عناصر الإجابة النموذجية + شبكة التقويم: ${rubricText}`,
    points: geoBp.part2Points,
    bloom: "synthesize",
    difficulty: "hard",
  });

  return [...histPart1, histIntegration, ...geoPart1, geoIntegration];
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
