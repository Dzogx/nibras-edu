/**
 * شبكة تصحيح الوضعية — توزيع العلامة على معايير الإجابة.
 *
 * ═══ لماذا وحدة مستقلة (tgm155) ═══
 * كانت أوراق المنصة تُطبع بمفتاح إجابة **بلا سلم رقمي**: «عناصر الإجابة
 * النموذجية + شبكة التقويم: الملاءمة… الانسجام…» بلا نقطة واحدة أمام
 * أي معيار. فكان الأستاذ يصحح بالحدس، وكان تدقيق الجودة (VE-05) يسجّل
 * «5 أسئلة بلا سلم تنقيط» بلا أن يملك أحدٌ ما يفعله.
 *
 * الآن التوزيع يُحسب في مكان واحد ويُستعمل من جهتين:
 *   1) المولّد (`demo-engine`) يكتب الشبكة في `answer` فتُطبع في مفتاح التصحيح.
 *   2) المدقّق (`exam-paper-quality` → VE-05) يقرأ الأرقام ويتحقق أن مجموعها
 *      يساوي علامة السؤال — حتميًّا.
 *
 * ═══ القيود (تجعل الحساب قابلًا للتصحيح لا تقريبيًا) ═══
 *   • المعيار لا ينزل تحت 0.5 ن (أدنى وحدة في الشبكة الرسمية).
 *   • المجموع = علامة السؤال بالضبط، وإلا صار العيب الحتمي VE-05 قائمًا.
 *   • الصيغة تقرأها `rubricPoints` في المدقّق: رقم ثم «ن».
 */
import { INTEGRATION_RUBRIC } from "@/data/assessment-rules";

export interface CriterionWeight {
  name: string;
  weight: number;
}

/** معايير الوضعية البسيطة — المعرفة ثم اللغة */
export const SIMPLE_CRITERIA: CriterionWeight[] = [
  { name: "صحة المضمون من المكتسبات", weight: 2 },
  { name: "سلامة اللغة والتعبير", weight: 1 },
];

/** معايير سؤال التعليل/التصنيف — المعرفة ثم التعليل ثم اللغة */
export const REASONING_CRITERIA: CriterionWeight[] = [
  { name: "صحة الإجابة في مضمون المكتسبات", weight: 2 },
  { name: "سلامة التعليل", weight: 1 },
  { name: "سلامة اللغة والتعبير", weight: 1 },
];

/** معايير الوضعية الإدماجية — معايير الشبكة الرسمية الأربعة (دليل 2018) */
export const INTEGRATION_CRITERIA: CriterionWeight[] = INTEGRATION_RUBRIC.map((r, i) => ({
  name: r.name,
  /* الملاءمة والاستعمال أثقل من الانسجام والإتقان — كما في الشبكة الرسمية */
  weight: i < 2 ? 2 : 1,
}));

/**
 * توزيع علامة على أوزان، بأدنى 0.5 ن لكل معيار وبلا أي خلاف بين المجموع
 * والعلامة. الفائض يُطرح من أكبر معيار، والعجز يُضاف للأخير.
 */
export function allocateRubric(points: number, weights: number[]): number[] {
  const total = Math.max(0.5, Math.round(points * 2) / 2);
  /* علامة صغيرة لا تتجاوز 0.5 ن × عدد المعايير (سؤال بنصف نقطة وشبكة من
     ثلاثة): الأولوية للمجموع الصحيح — يُبقى من المعايير ما تسعه العلامة
     بالأثقل أولًا — لأن مجموع السلم يجب أن يساوي العلامة حتميًّا. */
  let weights2 = weights.length ? weights : [1];
  const fits = Math.max(1, Math.floor(total / 0.5));
  if (weights2.length > fits) {
    weights2 = [...weights2].sort((a, b) => b - a).slice(0, fits);
  }
  const w = weights2;
  const wsum = w.reduce((a, b) => a + b, 0) || 1;
  const out = w.map((x) => Math.max(0.5, Math.round((x / wsum) * total * 2) / 2));
  const sum = out.reduce((a, b) => a + b, 0);
  let diff = Math.round((total - sum) * 2) / 2;
  let guard = 0;
  while (diff !== 0 && guard++ < 60) {
    if (diff < 0) {
      const maxIdx = out.indexOf(Math.max(...out));
      if (out[maxIdx]! - 0.5 < 0.5) break;
      out[maxIdx] = out[maxIdx]! - 0.5;
      diff = Math.round((diff + 0.5) * 2) / 2;
    } else {
      out[out.length - 1] = out[out.length - 1]! + 0.5;
      diff = Math.round((diff - 0.5) * 2) / 2;
    }
  }
  return out;
}

/** المعايير المناسبة لنوع الوضعية */
export function criteriaFor(question: { type?: string; instruction?: string; part?: number }): CriterionWeight[] {
  if (question.type === "integration" || question.part === 2) return INTEGRATION_CRITERIA;
  if (question.type === "matching" || /علّل|برّر|فسّر|استنتج|قيّم|موقف/.test(question.instruction ?? "")) {
    return REASONING_CRITERIA;
  }
  return SIMPLE_CRITERIA;
}

/** سطر شبكة التصحيح كما يُطبع — بلا سطر «المجموع» (يُحسب من المعايير) */
export function scoringGridLines(
  question: { type?: string; instruction?: string; part?: number; points?: number },
): string[] {
  const points = Number(question.points) || 0;
  if (points <= 0) return [];
  const criteria = criteriaFor(question);
  const alloc = allocateRubric(points, criteria.map((c) => c.weight));
  return criteria.map((c, i) => `• ${c.name}: ${alloc[i]} ن`);
}

/**
 * يعيد `answer` ومعه شبكة التصحيح — ولا يضيفها مرتين إن كانت مكتوبة.
 * الشرط: وجود رقم قبل «ن» في الجواب الأصلي يعني أن الأستاذ/المزوّد كتب
 * شبكة بنفسه، فلا نُثقلها بثانية.
 */
export function withScoringGrid(
  answer: string,
  question: { type?: string; instruction?: string; part?: number; points?: number },
): string {
  const text = (answer ?? "").trim();
  if (/(\d+(?:[.,]\d+)?)\s*(?:نقطة|نقطه|ن)(?![\u0621-\u064A])/.test(text)) return text;
  const lines = scoringGridLines(question);
  if (!lines.length) return text;
  const head = text ? `${text}\n` : "";
  /* التوزيع افتراضي لا مُلهَم: يُصرَّح بذلك حتى لا يُقرأ كأن الوزن مُستخرج
     من مضمون السؤال. الأستاذ يعدّله، والمدقّق يتحقق من مجموعه فقط. */
  return `${head}توزيع العلامة (افتراضي وفق شبكة المنصة — عدّله إن اختلف وزنك):\n${lines.join("\n")}`;
}
