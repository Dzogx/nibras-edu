/**
 * EXECUTION 06 — بناء الوضعية الإدماجية: سياق ذو معنى، سندات مشروحة،
 * إجابة نموذجية فعلية، وسلم تنقيط مفصّل بمعايير الشبكة الرسمية الأربعة.
 *
 * ═══ المبدأ ═══
 *   • **لا اختلاق**: كل جملة في السياق والإجابة تُشتقّ من عناصر حزمة
 *     المصدر أو من الوضعية المشكلة المقررة (`problemSituation`) — لا محتوى
 *     من مقطع آخر، ولا جملة عامة تُوضع مكان التصحيح.
 *   • **لا نقاط من هذا الملف**: العلامة تأتي من `points` التي يمرّرها
 *     المولّد (وهي من `assessment-rules` المحمي) — والبناء يوزّع **نفس**
 *     العلامة على مؤشراتها، ولا يغيّر مجموعها ولا توزيع الورقة.
 *   • **لا شبكة ثانية للتوزيع**: التوزيع على المعايير الأربعة يبقى في
 *     `exam-rubric` (`allocateRubric`)، وهنا يُفصَّل المؤشر داخل المعيار.
 *   • **إذا نقصت المادة** تُعاد `complete: false` مع السبب — ولا تُبنى
 *     وضعية تلفيقية؛ المولّد يصوغ عندها طلبًا من مكتسبات القسم ويُعلن النقص.
 *
 * ═══ لماذا وحدة مستقلة ═══
 * هذه مسؤولية محتوى (سياق/سندات/إجابة/سلم) لا مسؤولية عرض؛ تُستدعى من
 * `demo-engine` في موضع واحد، وتُختبر وحدها بمادة حقيقية من الخريطة.
 */
import { INTEGRATION_RUBRIC } from "@/data/assessment-rules";
import { allocateRubric, INTEGRATION_CRITERIA } from "@/services/exam-rubric";
import type { ExamSourcePack } from "@/services/exam-source-pack";

export interface IntegrationSource {
  label: string;
  text: string;
  /** بيان علاقة السند بالمهمة — يُطبع مع السند تحت عنوان صريح */
  relevance?: string;
  /** EXECUTION 06.1: الدور المحدَّد للسند في حلّ المشكلة (يُطبع معه) */
  role?: "problem" | "resource" | "method";
  /** EXECUTION 06.3: مصدر السند المعلن (المقطع/المذكرة) — يُطبع مع السند */
  provenance?: string;
  origin?: string;
}

/** درجة أداء داخل مؤشر — تُطبع في السلم ليقيس جودة المعالجة لا حضورها */
export interface RubricLevel {
  label: string;
  criterion: string;
  points: number;
}

export interface RubricIndicator {
  /** اسم المعيار الرسمي من الشبكة الأربعة */
  rubric: string;
  /** المؤشر القابل للتصحيح داخل المعيار */
  indicator: string;
  points: number;
  /** EXECUTION 06.1: درجات الأداء (كاملة/جزئية/غائبة) بمجموع = points */
  levels?: RubricLevel[];
}

export interface IntegrationSituation {
  complete: boolean;
  /** EXECUTION 06.1: طبيعة المهمة — إدماج حقيقي أو بديل تقويمي معلَن */
  mode?: "integration" | "alternative";
  /** سبب عدم الاكتمال — يُعلن ولا يُخفى */
  gaps: string[];
  text: string;
  context: string;
  instruction: string;
  sources: IntegrationSource[];
  answer: string;
  altAnswers: string[];
  rubric: RubricIndicator[];
  /** نصّ السلم كما يُطبع في مفتاح التصحيح — تقرأه VE-05 */
  rubricText: string;
  /** درجات الأداء لكل مؤشر (كاملة/جزئية) — تُطبع تحت الجدول */
  rubricLevelsText?: string;
}

/* ═══════════════ أدوات نصية ═══════════════ */

/** تنظيف سطري: المسافات، وعلامات نهاية مكرّرة */
const norm = (text: string): string =>
  (text ?? "").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, " ").trim();

/** شظية OCR أو نصّ غير مقروء — لا تُستعمل سندًا ولا مضمونًا */
const isGarble = (text: string): boolean => {
  const t = norm(text);
  if (!t) return true;
  if (/^[\d٠-٩]/.test(t)) return true;
  if (/[(\-–—:،]$/.test(t)) return true;
  const opens = (t.match(/[(]/g) ?? []).length;
  const closes = (t.match(/[)]/g) ?? []).length;
  if (opens !== closes) return true;
  const words = t.split(" ");
  return words.length >= 4 && words.filter((w) => w.length >= 3).length / words.length < 0.5;
};

/** قطع عند حدود الجملة — لا في منتصفها */
function clipSentence(text: string, maxWords = 16): string {
  const t = norm(text);
  const words = t.split(" ");
  if (words.length <= maxWords) return t;
  const sentences = t.split(/(?<=[.؟!؛:])\s+/);
  let out = "";
  for (const s of sentences) {
    const candidate = out ? `${out} ${s}` : s;
    if (candidate.split(" ").length > maxWords) break;
    out = candidate;
  }
  if (out) return out;
  /* لا جملة كاملة تسع الكلمات: يُقطع عند فاصلة (حدّ دلاليّ) قبل الحذف */
  const commas = t.split(/،\s*/).filter(Boolean);
  let byComma = "";
  for (const c of commas) {
    const candidate = byComma ? `${byComma}، ${c}` : c;
    if (candidate.split(" ").length > maxWords) break;
    byComma = candidate;
  }
  if (byComma) return byComma.replace(/[.،:]\s*$/, "");
  return `${words.slice(0, maxWords).join(" ")}…`;
}

/** «الاسم: المضمون» ← { name, payload } */
export function splitElement(element: string): { name: string; payload: string } {
  const t = norm(element);
  const i = t.indexOf(":");
  if (i <= 0 || i >= t.length - 1) return { name: t.replace(/^تعريف\s+/, "").trim(), payload: "" };
  return {
    name: t.slice(0, i).trim().replace(/^تعريف\s+/, "").trim(),
    payload: t.slice(i + 1).trim(),
  };
}

/** كلمات وظيفية لا تُحتسب في قياس الصلة */
const STOP = new Set(
  "من في على الى عن مع هذا هذه ذلك التي الذي هو هي ثم قد كما بين كل بعض غير عند لدى".split(" "),
);

const finalPunct = /[.،:؛]\s*$/;

/**
 * كلمات دلالية مطبَّعة: تُجرَّد «ال» وسوابق الواو/الباء/اللام/الكاف/الفاء
 * حتى تتقابل «والسندات» مع «السندات» و«لدراسة» مع «دراسة» — بلا هذا
 * التطبيع تُسند الخطوة إلى معطى خاطئ لمجرد اختلاف السابقة.
 */
const keyOf = (word: string): string => {
  let w = bare(word);
  if (w.startsWith("و")) w = w.slice(1);
  if (w.startsWith("ف") || w.startsWith("ب") || w.startsWith("ك")) w = w.slice(1);
  if (w.startsWith("ال") && w.length > 4) w = w.slice(2);
  else if (w.startsWith("ل") && w.length > 4) w = w.slice(1);
  return w;
};

const wordsOf = (text: string): string[] =>
  (text ?? "")
    .replace(/[^\u0600-\u06FF\s]/g, " ")
    .split(/\s+/)
    .map((w) => keyOf(w))
    .filter((w) => w.length >= 3 && !STOP.has(w));

/** صلة العنصر بالوضعية المشكلة: تقاطع كلمات الاسم والمضمون مع نصّها */
function relevanceTo(scopeText: string, name: string, payload: string): number {
  if (!scopeText) return 0;
  const scope = new Set(wordsOf(scopeText));
  const words = [...wordsOf(name), ...wordsOf(payload)];
  return words.reduce((n, w) => (scope.has(w) ? n + 1 : n), 0);
}

/** الصلة عند 06.1: الوضعية المشكلة **وتعليمات المقطع** — فالعنصر الذي يخدم
 *  تعليمةً في المقطع أصلح سندًا من عنصر يخدم الموقف وحده. */
export function scopeTextOf(pack: ExamSourcePack): string {
  return [problemSituationOf(pack), ...(pack.instructions ?? []).map((i) => i.text ?? "")].join(" ");
}

/** العنصر الأقرب إلى نصّ تعليمة معيّنة (لربط كل سند بدور في تنفيذ طلب) */
function elementForInstruction(
  text: string,
  pool: { name: string; payload: string }[],
): { name: string; payload: string } | undefined {
  const scoped = wordsOf(text);
  if (scoped.length === 0) return undefined;
  const set = new Set(scoped);
  let best: { name: string; payload: string } | undefined;
  let bestScore = 0;
  for (const el of pool) {
    const score = wordsOf(el.name).reduce((n, w) => (set.has(w) ? n + 1 : n), 0) * 2 +
      wordsOf(el.payload).reduce((n, w) => (set.has(w) ? n + 1 : n), 0);
    if (score > bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return bestScore > 0 ? best : undefined;
}

/** عناصر صالحة للسند/الإجابة: مضمون مقروء، مرتّبة بصلتها بالوضعية المشكلة */
function usableElements(pack: ExamSourcePack, problemSituation = ""): { name: string; payload: string }[] {
  const raw = [
    ...(pack.learningElements ?? []),
    ...(pack.instructions ?? []).map((i) => i.knowledge ?? ""),
  ];
  const seen = new Set<string>();
  const out: { name: string; payload: string }[] = [];
  for (const el of raw) {
    const { name, payload } = splitElement(el);
    if (!name || name.length < 3 || !payload) continue;
    if (isGarble(payload) || payload.length < 8) continue;
    /* قائمة أسماء («مادية، عمرانية») مضمونها أسماء لا جملة — تُستعمل
       كتعداد في الإجابة لا كسند وثائقي */
    const listy = payload.includes("،") && !/[.؟!؛]/.test(payload);
    if (listy && payload.split("،").every((p) => p.trim().split(/\s+/).length <= 3)) {
      out.push({ name, payload });
      continue;
    }
    const key = name.replace(/\s+/g, "");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name, payload });
  }
  /* ★ الصلة قبل الترتيب: العنصر الذي تسمّيه الوضعية المشكلة أولًا — فلا
     يُسأل التلميذ عن عنصر صحيح لكنه خارج الموقف الذي عُرض عليه. */
  return out
    .map((el, i) => ({ el, i, score: relevanceTo(problemSituation, el.name, el.payload) }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((x) => x.el);
}

/** الوضعية المشكلة المقررة: الجزئية (الفعلية) ثم الأم */
export function problemSituationOf(pack: ExamSourcePack): string {
  const ps = pack.problemSituation as { partial?: string; global?: string } | string | undefined;
  if (!ps) return "";
  if (typeof ps === "string") return norm(ps);
  return norm(ps.partial || ps.global || "");
}


/* ═══════════════ المهمة: من المادة إلى فعل ═══════════════ */

/**
 * EXECUTION 06.1 — المهمة لا تُختلق وصفًا عامًّا:
 *   • إن كانت الحزمة تحمل «فعلًا إجرائيًا» في تعليماتها (صنّف/استنتج/استخرج…)
 *     فالمهمة هي ذلك الفعل نفسه، والسندات أدوات تنفيذه ⇒ إدماج حقيقي.
 *   • وإن كانت تعليمات الحزمة كلها استرجاعًا وتعدادًا (عرّف/اذكر/عدّد) فلا
 *     مشكلة تتطلّب معالجة ⇒ لا تُفرض مشكلة مصطنعة، وتُعلن المهمة **بديلة**
 *     (مهمة تقويمية صريحة من المادة نفسها).
 */
interface TaskTemplate {
  /** تنفيذ المهمة: يعيد وصف المشكلة التي يحلّها التلميذ */
  problem: (ctx: TaskCtx) => string;
  /** الفعل المطلوب في التعليمة — يذكر العنصرين المطلوب توظيفهما */
  command: (names: string, ctx: TaskCtx) => string;
  /** صياغة «كيف يُعالج» في الخاتمة */
  resolution: string;
}

interface TaskCtx {
  subject: "history" | "geography" | "civics";
  lesson: string;
  segment: string;
}

const TASKS: TaskTemplate[] = [
  {
    problem: ({ lesson, segment }) =>
      `المطلب ليس سردًا لما درسته، بل بيان كيف يُعالَج موضوع «${lesson}» عمليًّا في مقطع «${segment}»`,
    command: (names, { lesson }) =>
      `حرّر فقرة مترابطة: اشرح الموضوع بلغتك، ثم استثمر ${names} للبرهنة على شرحك، ثم استنتج ما يترتب على ذلك في «${lesson}»`,
    resolution: "البرهنة على الشرح بالمعطيات الواردة في السندين",
  },
  {
    problem: ({ lesson }) =>
      `موقف شائع: «حفظ «${lesson}» يكفي»، والمطلوب أن تُبيّن أن الفهم غير الحفظ`,
    command: (names, { lesson }) =>
      `حرّر فقرة مترابطة: اشرح موضوع «${lesson}» بلغتك، ثم وظّف ${names} لتوضيح الشرح، وانتهِ باستنتاج موقفك`,
    resolution: "توضيح الشرح بالمعطيات الواردة في السندين",
  },
  {
    problem: ({ lesson, segment }) =>
      `المطلوب تركيب مكتسبات «${lesson}» في مقطع «${segment}» في نصّ منظّم يبيّن صلتها بالموضوع`,
    command: (names, { lesson }) =>
      `حرّر فقرة مترابطة: بيّن كيف تُوظَّف معارف «${lesson}» في موقف جديد، مدعومًا بـ${names}، ثم استنتج الفائدة`,
    resolution: "البرهنة على وجاهة التوظيف بالسندين",
  },
];

/** تجريد التشكيل: «صنّف» و«صنف» فعل واحد */
const bare = (text: string): string =>
  (text ?? "").replace(/[\u064B-\u0652\u0670\u06D6-\u06ED]/g, "").replace(/\u0640/g, "");

/** فعل إجرائي في تعليمة الحزمة؟ (إدماج حقيقي) — وإلا فالمهمة بديلة */
const ACTION_VERB =
  /(?:^|\s)(صنف|استنتج|استخرج|فسر|قارن|علل|برهن|انقد|خطط|اقترح|حلل|بين|أثبت|اثبت|وضح|حدد العلاقة|ركب|وظف)/;

/** الأفعال الإجرائية كقائمة (لاستخراج فعل كل تعليمة وتوجيه نتيجتها) */
const ACTION_VERB_G =
  /(?:^|\s)(صنف|استنتج|استخرج|فسر|قارن|علل|برهن|انقد|خطط|اقترح|حلل|بين|أثبت|اثبت|وضح|حدد|ركب|وظف)/g;

/** أفعال تعليمة واحدة (بعد تجريد التشكيل) */
function verbsOf(text: string): string[] {
  const m = bare(text).match(ACTION_VERB_G);
  /* المطابقة تحمل المسافة البادئة ⇒ تُشذَّب قبل إسناد النتيجة */
  return m ? [...new Set(m.map((v) => v.trim()).filter(Boolean))] : [];
}

/**
 * نتيجة الإجراء: تُصاغ من **فعل التعليمة نفسها** (صنّف ⇒ تصنيف؛ استنتج ⇒
 * استنتاج؛ استخرج ما يثبت ⇒ إثبات) — لا تُختلق معرفة جديدة عن المادة.
 */
function resultOf(verbs: string[], elementName: string, lesson: string): string {
  const noun: Record<string, string> = {
    "صنف": "تصنيفٌ لما ورد في «" + elementName + "» كما في المعطى",
    "استنتج": "استنتاجُ ما يترتب على «" + elementName + "»",
    "استخرج": "إثباتُ ما يطلبه السند من «" + elementName + "»",
    "فسر": "تفسيرُ «" + elementName + "» بالمعطى نفسه",
    "قارن": "مقارنةٌ بين عناصر «" + elementName + "»",
    "علل": "تعليلُ «" + elementName + "» بما ورد فيه",
    "حلل": "تحليلُ «" + elementName + "» إلى عناصره",
    "بين": "بيانُ ما يقوله المعطى في «" + elementName + "»",
    "أثبت": "إثباتٌ بالمعطى نفسه",
    "اثبت": "إثباتٌ بالمعطى نفسه",
    "وضح": "توضيحٌ بالمعطى نفسه",
    "خطط": "خطةُ عملٍ مبنية على «" + elementName + "»",
    "اقترح": "اقتراحٌ مسنَد إلى «" + elementName + "»",
    "انقد": "نقدٌ مسنَد إلى «" + elementName + "»",
    "برهن": "برهنةٌ بـ«" + elementName + "»",
    "ركب": "تركيبٌ يجمع «" + elementName + "» بغيره",
    "وظف": "توظيفُ «" + elementName + "» في الموقف",
    "حدد": "تحديدٌ بالمعطى نفسه",
  };
  const first = verbs.map((v) => noun[v]).find(Boolean);
  return first ?? `استعمال «${elementName}» في «${lesson}» كما يطلبه السند`;
}

/** تعليمات الحزمة نفسها — نصّها ومعرفتها (سند مشروع داخل المقطع) */
function instructionsOf(pack: ExamSourcePack): { name: string; payload: string; text: string; action: boolean }[] {
  const out: { name: string; payload: string; text: string; action: boolean }[] = [];
  for (const i of pack.instructions ?? []) {
    const text = norm(i.text ?? "");
    const { name, payload } = splitElement(i.knowledge ?? "");
    /* معرفة التعليمة قد تكون مقطوعة من المرجع: يُتسامح مع القوس غير المغلق،
       ويُرفض فقط ما ليس عربيًّا مقروءًا */
    if (!text || payload.length < 12) continue;
    const arabic = (payload.match(/[\u0600-\u06FF]/g) ?? []).length;
    if (arabic / payload.length < 0.6 || isGarble(norm(i.knowledge ?? "").slice(0, 6))) continue;
    out.push({
      name: name || "معطى من تعليمات المقطع",
      payload,
      text,
      action: ACTION_VERB.test(bare(text)),
    });
  }
  return out;
}

/* ═══════════════ السياق ═══════════════ */

/** نصّ الوضعية المشكلة المقررة قد يحتوي تعليمة السؤال («فطلبوا منك المساعدة»)
 *  — تُقطع عند أول فعل طلب لأنّ السياق يجب أن ينتهي عند الموقف لا عند التعليمة. */
function contextFromProblemSituation(ps: string): string {
  if (!ps) return "";
  const cut = ps.split(/\s+—\s+|\s*\?\s*/).filter(Boolean);
  /* الجزء الأول هو الموقف الأم؛ نأخذ جملتين كحد أقصى */
  const first = cut[0] ?? ps;
  const sentences = first.split(/(?<=[.؟!])\s+/).filter((s) => s.trim().length > 0);
  /* لا نُبقي سؤالًا في السياق: التعليمة هي التي تطلب، والسياق يعرض الموقف */
  const declarative = sentences.filter((x) => !/[؟]\s*$/.test(x.trim()));
  const kept = declarative.length ? declarative : sentences;
  /* «جاء على لسان المعلق:» تُبقي النقطتين معلّقتين ⇒ تُستبدل بفاصلة */
  return norm(kept.slice(0, 2).join(" ") || first).replace(finalPunct, "")
    .replace(/[؟]\s*$/, ".")
    .replace(/[:،]\s*$/, ".");
}

/* ═══════════════ السندات ═══════════════ */

/** سندات الوضعية: عناصر الحزمة المقروءة (٢–٣)، ولكل سند بيان علاقته بالمهمة */
export function sourcesFor(
  pack: ExamSourcePack,
  limit = 2,
): { sources: IntegrationSource[]; elements: { name: string; payload: string }[] } {
  const elements = usableElements(pack, problemSituationOf(pack));
  const picked = elements.slice(0, Math.max(2, limit));
  const origin = pack.sourceLabels?.[0] || "الكتاب المدرسي";
  return {
    elements: picked,
    sources: picked.map((el) => ({
      label: "",
      text: `${el.name}: ${clipSentence(el.payload, 22)}`,
      origin,
    })),
  };
}

/**
 * EXECUTION 06.1 — سندات بمهمة، لا سندات للعرض:
 *   1) تُقرأ تعليمات المقطع وتُستخرج منها الإجرائية (صنّف/استنتج/استخرج…).
 *   2) لكل تعليمة يُختار **معطاها**: العنصر الذي تسمّيه أو تسمّي وسيلته.
 *   3) السندات = سند المشكلة + معطيات الخطوات المختارة فقط، فلا سند زائد
 *      ولا سند بلا دور، ولا معطى في الإجابة غير موجود في الورقة.
 */
export interface StepPlan {
  instruction: string;
  element: { name: string; payload: string };
  verbs: string[];
}

export function stanceSources(
  pack: ExamSourcePack,
  problemSituation: string,
  maxSources = 3,
): {
  sources: IntegrationSource[];
  elements: { name: string; payload: string }[];
  problemSource?: IntegrationSource;
  plan: StepPlan[];
} {
  const origin = pack.sourceLabels?.[0] || "الكتاب المدرسي";
  const ins = instructionsOf(pack);
  const acting = ins.filter((i) => i.action);
  const actionSrc = acting[0] ?? ins[0];
  const problemSource: IntegrationSource | undefined = actionSrc
    ? {
        label: "السند 1",
        text: `من تعليمات المقطع: «${clipSentence(actionSrc.text, 20)}».`,
        role: "problem",
        relevance: actionSrc.action
        ? "يحمل الطلب نفسه: هو ما يُعمل فيه لا ما يُنسخ"
        : "يحدّد المطلوب في المقطع (طلب عرض لا حلّ مشكلة — ولهذا أُعلنت مهمة تقويمية بديلة)",
        origin,
      }
    : undefined;

  /* المعطيات المرشّحة: كل عناصر المقطع مقروءةً، مرتّبة بصلتها (وضعية + تعليمات) */
  const pool = usableElements(pack, scopeTextOf(pack));

  /* ★ الإسناد الكلي (خطوة × معطى): تُحسب كل الأزواج ثم تُؤخذ الأعلى صلةً
     أولًا — فلا تأخذ الخطوة الأولى معطى الخطوة الثانية. معطى واحد لكل خطوة. */
  const steps = Math.min(2, Math.max(0, maxSources - (problemSource ? 1 : 0)));
  const chosenSteps = acting.slice(0, steps);
  const pairs: { si: number; el: { name: string; payload: string }; score: number }[] = [];
  for (const [si, i] of chosenSteps.entries()) {
    for (const el of pool) {
      const el2 = elementForInstruction(i.text, [el]);
      const score = el2
        ? wordsOf(i.text).filter((w) => new Set([...wordsOf(el.name), ...wordsOf(el.payload)]).has(w)).length
        : 0;
      pairs.push({ si, el, score });
    }
  }
  pairs.sort((a, b) => b.score - a.score);
  const plan: StepPlan[] = [];
  const usedSteps = new Set<number>();
  const taken = new Set<string>();
  for (const pr of pairs) {
    if (usedSteps.has(pr.si) || taken.has(pr.el.name)) continue;
    usedSteps.add(pr.si);
    taken.add(pr.el.name);
    plan.push({ instruction: chosenSteps[pr.si]!.text, element: pr.el, verbs: verbsOf(chosenSteps[pr.si]!.text) });
    if (usedSteps.size === chosenSteps.length) break;
  }
  /* ترتيب الخطة بترتيب تعليمات المقطع لا بترتيب النقاط */
  plan.sort((a, b) => chosenSteps.findIndex((x) => x.text === a.instruction) - chosenSteps.findIndex((x) => x.text === b.instruction));
  /* معطى ثالث مساند إن بقي متّسع (يُعلن دوره: مساند) */
  const support = maxSources - (problemSource ? 1 : 0) - plan.length;
  if (support > 0) {
    const extra = pool.find((p) => !taken.has(p.name));
    if (extra) {
      taken.add(extra.name);
      plan.push({ instruction: "", element: extra, verbs: [] });
    }
  }

  const labels = ["السند 2", "السند 3", "السند 4"];
  const sources: IntegrationSource[] = [
    ...(problemSource ? [problemSource] : []),
    ...plan.map((p, i) => ({
      label: labels[i] ?? `السند ${i + 2}`,
      text: `${p.element.name}: ${clipSentence(p.element.payload, 22)}`,
      role: "resource" as const,
      relevance: p.instruction
        ? `يمدّك بـ«${p.element.name}» لتنفيذ الطلب الوارد في السند 1 («${clipSentence(p.instruction, 12)}»)`
        : `يمدّك بـ«${p.element.name}» للبرهنة على الحلّ واستنتاج نتيجته`,
      origin,
    })),
  ];

  return { sources, elements: plan.map((p) => p.element), problemSource, plan };
}

/* ═══════════════ الإجابة النموذجية ═══════════════ */

/* ═══════════════ السلم ═══════════════ */

/**
 * تفصيل المؤشرات: لكل معيار من الشبكة الرسمية وزنه (من `exam-rubric`)،
 * ولكل معيار مؤشر مضموني مبنيّ من السؤال نفسه (ما يُصحّح فعلًا).
 * مجموع النقاط = `points` بالضبط، على حدود 0.5 ن.
 */
export function rubricFor(
  points: number,
  subject: "history" | "geography" | "civics",
  asked: { name: string; payload: string }[],
  opts: { problem?: string; resolution?: string; segment?: string; mode?: "integration" | "alternative" } = {},
): RubricIndicator[] {
  const alloc = allocateRubric(points, INTEGRATION_CRITERIA.map((c) => c.weight));
  const names = INTEGRATION_RUBRIC.map((r) => r.name);
  const problem = clipSentence(opts.problem ?? "", 14) || "المشكلة المطروحة في السياق";
  const resolution = opts.resolution ?? "استنتاج سليم";
  const el = (i: number) => asked[i] ?? { name: "معطى من السند", payload: "" };
  const contentFor: Record<string, string> = {
    /* 1) الملاءمة: فهم المشكلة — لا «الالتزام بالمطلوب» الشكلي */
    [names[0]!]:
      opts.mode === "alternative"
        ? `فهم المطلوب: يبيّن أن المهمة تنظيمية لا حلّ مشكلة، ويحدّد موضوعها داخل «${opts.segment ?? ""}»، ويحترم عدد الأسطر`
        : problem
          ? `فهم المشكلة: يحدّد ما تطلبه الوضعية («${problem}»)، ويربطه بمقطع «${opts.segment ?? ""}»، ويحترم عدد الأسطر`
          : `فهم المشكلة: يحدّد ما تطلبه الوضعية ويربطه بمقطع «${opts.segment ?? ""}»، ويحترم عدد الأسطر`,
    /* 2) استعمال الأدوات: اختيار الموارد المناسبة */
    [names[1]!]: `اختيار الموارد: يوظّف «${el(0).name}» و«${el(1).name}» من السندين، ويُهمل ما لا يخدم المهمة`,
    /* 3) الانسجام: توظيف صحيح + ترابط الحل ووجاهة الاستنتاج */
    [names[2]!]:
      opts.mode === "alternative"
        ? `ترتيب العرض وصلته بالمقطع: يجمع «${el(0).name}» و«${el(1).name}» في تركيب مترابط، ويبيّن صلته بـ«${opts.segment ?? ""}»`
        : `ترابط الحل ووجاهته: يربط «${el(0).name}» بـ«${el(1).name}» في حلّ واحد، وينتهي باستنتاج وجيه: ${resolution}`,
    /* 4) الإتقان: سلامة التعبير والتنظيم */
    [names[3]!]: "سلامة التعبير والتنظيم: لغة سليمة وخطّ مقروء وتنظيم في حدود عدد الأسطر المطلوب",
  };

  /* درجات الأداء: لكل مؤشر درجتاه أو ثلاث بمعيار **خاصّ به** (لا عبارة
     عامة «أداء تام») ومجموعها = نقطته — فيقيس السلم جودة المعالجة. */
  const LEVELS: Record<string, { full: string; partial: string }> = {
    [names[0]!]: {
      full: `يحدّد المطلوب (${problem || "المشكلة"}) ويبقى في مقطعه وعدد أسطره`,
      partial: "يذكر الموضوع دون تحديد المطلوب، أو يتجاوز عدد الأسطر",
    },
    [names[1]!]: {
      full: "يوظّف «" + el(0).name + "» و«" + el(1).name + "» معًا توظيفًا صحيحًا",
      partial: "يوظّف أحدهما، أو يوظّفهما توظيفًا ناقصًا/خاطئًا",
    },
    [names[2]!]: {
      full: "يربط المعطيين في حلّ واحد وينتهي باستنتاج مسنَد",
      partial: "يسرد دون ربط، أو يستنتج دون سند",
    },
    [names[3]!]: {
      full: "لغة سليمة وتنظيم مطابق لعدد الأسطر",
      partial: "أخطاء لغوية أو تنظيمية تُخلّ بالوضوح",
    },
  };
  const levelPoints = (name: string, pts: number): RubricLevel[] => {
    const c = LEVELS[name] ?? { full: "أداء تام للمؤشر", partial: "أداء ناقص للمؤشر" };
    const full = Math.round(pts * 0.7 * 2) / 2;
    const partial = Math.round((pts - full) * 2) / 2;
    const out: RubricLevel[] = [{ label: "كاملة", criterion: c.full, points: full }];
    if (partial > 0) out.push({ label: "جزئية", criterion: c.partial, points: partial });
    out.push({ label: "غائبة", criterion: "لا يؤدّي المؤشر", points: 0 });
    return out;
  };

  return names.map((name, i) => {
    const pts = alloc[i] ?? 0.5;
    return {
      rubric: name,
      indicator: contentFor[name] ?? INTEGRATION_RUBRIC[i]!.indicators,
      points: pts,
      levels: levelPoints(name, pts),
    };
  });
}

/** نصّ الشبكة كما يُطبع في مفتاح التصحيح — الصيغة التي يقرأها VE-05 */
export function rubricTextOf(rubric: RubricIndicator[]): string {
  return rubric.map((r) => `• ${r.rubric} — ${r.indicator}: ${r.points} ن`).join("\n");
}

/** تفصيل الدرجات كما يُطبع تحت الجدول (لا تُكرَّر فيه الأرقام المجموعية) */
export function rubricLevelsTextOf(rubric: RubricIndicator[]): string {
  return rubric
    .filter((r) => r.levels?.length)
    .map((r) => `• ${r.rubric}: ${r.levels!.map((l) => `${l.label} = ${l.points} ن (${l.criterion})`).join(" · ")}`)
    .join("\n");
}

/* ═══════════════ البناء الكامل ═══════════════ */

export interface BuildInput {
  subject: "history" | "geography" | "civics";
  subjectLabel: string;
  lesson: string;
  segment: string;
  points: number;
  /** الحزمة الفعلية للوضعية */
  pack: ExamSourcePack;
  /** سطر الإدماج للتاريخ عند غياب مادة الحزمة (يُعلن النقص بدل الاختلاق) */
  fallbackNote?: string;
}

export function buildIntegrationSituation(input: BuildInput): IntegrationSituation {
  const { points, pack, lesson, segment, subjectLabel, subject } = input;
  const gaps: string[] = [];
  const ps = problemSituationOf(pack);
  const { sources, elements, plan } = stanceSources(pack, ps, 3);

  if (elements.length === 0) {
    gaps.push("الحزمة لا تحوي أي مضمون مقروء صالح للسند");
  }
  const context = contextFromProblemSituation(ps);
  if (!context) gaps.push("لا وضعية مشكلة مقررة لهذا المقطع في المرجع");

  if (gaps.length > 0) {
    /* ★ لا اختلاق: تُعلن الوضعية غير مكتملة، ولا يُبنى سياق ولا إجابة */
    return {
      complete: false,
      mode: "integration",
      gaps,
      text: `${subjectLabel} — ${lesson}`,
      context: "",
      instruction: "",
      sources: [],
      answer: "",
      altAnswers: [],
      rubric: [],
      rubricText: "",
    };
  }

  /* ── 1) المهمة: إدماج حقيقي إن حملت الحزمة فعلًا إجرائيًا، وإلا بديل معلَن ── */
  const ins = instructionsOf(pack);
  const actionIns = ins.filter((i) => i.action);
  const mode: "integration" | "alternative" = actionIns.length > 0 ? "integration" : "alternative";
  const task = mode === "integration" ? TASKS[0]! : TASKS[2]!;
  const ctx = { subject, lesson, segment };
  const taskText = task.problem(ctx);

  /* ── 2) الهدف من الوضعية المشكلة: صورتها السؤالية = ما يجب معالجته ── */
  const raw = (pack.problemSituation as { partial?: string; global?: string } | string | undefined) ?? "";
  const rawText = typeof raw === "string" ? norm(raw) : norm(raw.partial || raw.global || "");
  const askedRaw = (rawText.match(/[^.؟!—]*[؟?]/g) ?? []).join(" ").trim();
  const asked = clipSentence(askedRaw || (mode === "integration" ? "" : ""), 18).replace(/\s+/g, " ").trim().replace(/[.،]\s*$/, "");

  /* ── 3) السندات: المشكلة + معطيان، ولكل سند دور صريح ── */
  const names2 = elements.slice(0, 2).map((el) => `«${el.name}»`).join(" و") || "«معطى المقطع»";

  /* ── 5) الإجابة النموذجية: حلّ من الإجراءات نفسها ──
     كل حلقة مأخوذة من عنصر في الحزمة أو من نصّ تعليمة فيها: مادة ← إجراء
     (طلب السند 1) ← نتيجة (الغاية المعلنة في الوضعية المشكلة). لا معلومة
     خارجها، ولا جملة تصف ما «ينبغي» فعله بدل فعله. */
  const purpose = purposeOf(rawText);
  const el0 = elements[0] ?? { name: "معطى المقطع", payload: "" };
  const el1 = elements[1] ?? el0;

  /* ★ كل خطوة: طلبٌ من المقطع ← معطاه ← ما يترتب عليه. والحلّ = مجموع
     نتائج الخطوات + الغاية المعلنة في الوضعية المشكلة. لا خطوة بلا معطى،
     ولا معطى في الإجابة غير مطبوع سندًا في الورقة. */
  const answer =
    mode === "integration"
      ? [
          `حلّ الوضعية (${lesson} — ${segment}):`,
          `١) المشكلة: ${asked || "معالجة الموقف الوارد في السياق"}${asked.endsWith("؟") ? "" : "."}`,
          `٢) الخطوات:`,
          ...plan.map(
            (p, i) =>
              `   ${i + 1}. ${p.instruction ? clipSentence(p.instruction, 20) : "معطى مساند"}\n` +
              `      ← المعطى: «${p.element.name}» — ${clipSentence(p.element.payload, 18)}.\n` +
              `      ⇒ ${resultOf(p.verbs, p.element.name, lesson)}.`,
          ),
          `٣) النتيجة المجموعة: ${purpose ? purpose : "يُستثمر المعطى في الموقف المطروح"} — وهذا ما طلبته الوضعية.`,
          `٤) الاستنتاج: يُفهم «${lesson}» بقدر ما يُنفَّذ من إجراءاته على معطياته، لا بحفظ تعريفاته؛ وهو ما يُستعمل في «${segment}».`,
        ].join("\n")
      : [
          `مهمة تقويمية بديلة (${lesson}):`,
          `١) لماذا ليست إدماجًا: تعليمات المقطع كلها استرجاع وتعداد، ولا مشكلة تُعالج ⇒ لا تُفرض مشكلة مصطنعة.`,
          `٢) المطلوب: تركيب مكتسبات المقطع في نصّ منظّم بلغة التلميذ.`,
          elements.length > 1
            ? `٣) النموذج: «${el0.name}» — ${clipSentence(el0.payload, 20)}، و«${el1.name}» — ${clipSentence(el1.payload, 20)}، يُجمع بينهما برابط يبيّن صلتهما بـ«${segment}».`
            : `٣) النموذج: «${el0.name}» — ${clipSentence(el0.payload, 24)}، يُعرَض مرتّبًا بلغة التلميذ مع بيان صلته بـ«${segment}» (معطى واحد فقط في المقطع، فلا تُطلب مقارنة).`,
          `٤) ما يُرصد: صحة المضمون، وترتيب الأفكار، وربطها بالمقطع.`,
        ].join("\n");

  const instruction =
    mode === "integration"
      ? `${task.command(names2, ctx)}.`
      : `${task.command(names2, ctx)} (تنظيمي: لا يُطلب حلّ مشكلة لانعدام سندها في المقطع).`;

  /* ── 6) البدائل: صياغات مكافئة تشمل المضمون المرجعي ── */
  const altAnswers = elements.slice(0, 2).map(
    (el) => `تُقبل كل صياغة تؤدّي معنى «${el.name}» بمفردات أخرى ما دامت تشمل: ${el.payload}.`,
  );

  /* ── 7) السلم: يوزّع علامة السؤال كما هي، ويقيس جودة المعالجة ── */
  const rubric = rubricFor(points, subject, elements.slice(0, 2), {
    problem: asked,
    resolution: task.resolution,
    segment,
    mode,
  });
  const sum = rubric.reduce((a, r) => a + r.points, 0);
  if (Math.abs(sum - points) > 0.001) gaps.push(`سلم التنقيط ${sum} لا يساوي علامة السؤال ${points}`);

  return {
    complete: gaps.length === 0,
    mode,
    gaps,
    text: `${subjectLabel} — ${lesson}`,
    context: contextTextOf(context, segment, taskText),
    instruction,
    sources: sources.map((src) =>
      src.role === "problem" && mode === "alternative"
        ? { ...src, relevance: "يحمل معطى المقطع — لا طلبًا يُعالج" }
        : src,
    ),
    answer,
    altAnswers,
    rubric,
    rubricText: rubricTextOf(rubric),
    rubricLevelsText: rubricLevelsTextOf(rubric),
  };
}

/** الغاية المعلنة في الوضعية المشكلة («بهدف…» / «في عملية…») — لا تُختلق */
export function purposeOf(problemSituation: string): string {
  const t = norm(problemSituation);
  const m = t.match(/(?:بهدف|من أجل|في عملية|لأجل|كي)\s+([^.؟—]+)/);
  return m ? clipSentence(norm(m[1]!), 22) : "";
}

/** السياق المطبوع: الموقف المقرر + ما يجب معالجته (لا صياغة المهمة — تلك
 *  وظيفة التعليمة، وتكرارها في السياق يجعل الطالب يقرأ الطلب مرتين) */
function contextTextOf(context: string, segment: string, taskText: string): string {
  const base = clipSentence(context, 45).replace(finalPunct, "");
  return `${base} (من وضعية مقطع «${segment}»). ما يجب معالجته: ${taskText}.`;
}
