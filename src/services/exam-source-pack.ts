import {
  getCurriculumSituationForMeta,
  getExtendedSituationForMeta,
} from "@/data/curriculum-map-lookup";
import type { InstructionItem, SituationExtended } from "@/schemas/curriculum";
import { findExamSupports, supportConflictsLesson as conflictsLessonSupport } from "./exam-support-search";

/** حزمة سندات موثّقة تُحقن في مولّد الاختبار — ليست تلخيصًا حرًا للنموذج. */
export interface ExamSourcePack {
  title: string;
  sourceRef?: string;
  verifiedFrom?: string;
  provenance?: string;
  problemSituation?: string;
  competency?: string;
  compositeCompetency?: string;
  resources: string[];
  bloomTags: { element: string; bloom: string }[];
  memoObjectives: string[];
  learningElements: string[];
  sourceLabels: string[];
  supportTexts: string[];
  instructions: { text: string; supports?: string; knowledge?: string }[];
  hasVerifiedText: boolean;
}

const MAX_ITEM = 400;
const MAX_LIST = 6;

function clip(text: string, max = MAX_ITEM): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

function instructionParts(item: InstructionItem | undefined): { text: string; supports?: string; knowledge?: string } | null {
  if (!item) return null;
  if (typeof item === "string") {
    const text = clip(item);
    return text ? { text } : null;
  }
  const text = clip(item.text);
  if (!text) return null;
  return {
    text,
    supports: item.supports ? clip(item.supports) : undefined,
    knowledge: item.knowledge ? clip(item.knowledge) : undefined,
  };
}

function collectSupports(ext: SituationExtended | null): string[] {
  const out: string[] = [];
  const s = ext?.supports;
  if (!s) return out;
  for (const key of ["texts", "tables", "maps", "images", "other"] as const) {
    for (const value of s[key] ?? []) {
      const t = clip(String(value));
      if (t) out.push(t);
    }
  }
  return out.slice(0, MAX_LIST);
}

export function packFromExtended(title: string, ext: SituationExtended | null, provenance?: string): ExamSourcePack {
  const instructions = ext?.instructions
    ? [ext.instructions.first, ext.instructions.second, ext.instructions.third, ext.instructions.fourth, ext.instructions.fifth]
        .map(instructionParts)
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
        .slice(0, MAX_LIST)
    : [];
  const sourceLabels = (ext?.sources ?? []).map((x) => clip(String(x))).filter(Boolean).slice(0, MAX_LIST);
  const supportTexts = collectSupports(ext);
  const learningElements = (ext?.learningElements ?? []).map((x) => clip(String(x), 280)).filter(Boolean).slice(0, MAX_LIST);
  const problem = ext?.problemSituation
    ? clip([ext.problemSituation.global, ext.problemSituation.partial].filter(Boolean).join(" — "), 500)
    : undefined;
  const hasVerifiedText = Boolean(
    sourceLabels.length ||
      supportTexts.length ||
      instructions.some((i) => i.supports || i.knowledge) ||
      (ext?.sourceRef && ext.sourceRef.trim()),
  );
  const bloomTags = (ext?.bloomTags ?? [])
    .filter((t) => t.element?.trim())
    .slice(0, MAX_LIST)
    .map((t) => ({ element: clip(t.element, 280), bloom: t.bloom }));
  return {
    title,
    sourceRef: ext?.sourceRef ? clip(ext.sourceRef, 180) : undefined,
    verifiedFrom: ext?.verifiedFrom ? clip(ext.verifiedFrom, 180) : undefined,
    provenance,
    problemSituation: problem,
    competency: ext?.competency ? clip(ext.competency, 400) : undefined,
    compositeCompetency: ext?.compositeCompetency ? clip(ext.compositeCompetency, 400) : undefined,
    resources: (ext?.resources ?? []).map((x) => clip(String(x), 280)).filter(Boolean).slice(0, MAX_LIST),
    bloomTags,
    memoObjectives: [],
    learningElements,
    sourceLabels,
    supportTexts,
    instructions,
    hasVerifiedText,
  };
}

/** يبني الحزمة من الخريطة الرسمية بالمطابقة الرباعية/العنوان. */
export function buildExamSourcePack(meta: {
  level: string;
  subject: string;
  unit?: string;
  title: string;
  sequence?: string;
}): ExamSourcePack {
  const title = (meta.sequence || meta.title).trim();
  const ext = getExtendedSituationForMeta(meta);
  const sit = getCurriculumSituationForMeta({ ...meta, title: meta.title || title });
  const pack = packFromExtended(title, ext, sit?.provenance);
  return {
    ...pack,
    supportTexts: pack.supportTexts.filter((text) => !supportConflictsLesson(title, text)),
  };
}

/** نداء نوفمبر ≠ وثيقة 1830/دي بورمون داخل نفس السؤال. */
export function fieldExamTitle(subject: string): string {
  if (/مدني/.test(subject)) return "التقويم التحصيلي في مادة: التربية المدنية";
  return "التقويم التحصيلي في مادة: التاريخ والجغرافيا";
}

/** عنوان الميدان فقط؛ يزيل «فرض كتابي» وعلامات الدرس والمقطع. */
export function repairExamPaper(
  content: { title?: string; questions?: { text?: string; document?: string }[] },
  subject: string,
): void {
  const next = fieldExamTitle(subject);
  if (!content.title || /فرض|مقطع|«/.test(content.title)) content.title = next;
  for (const q of content.questions ?? []) {
    if (q.text) q.text = q.text.replace(/\s*في مقطع «[^»]+»/g, "");
    if (q.document && /ص\s*\d{1,3}-\d{1,3}/.test(q.document) && /إحداثي/.test(q.document)) {
      q.document = q.document.replace(/ص\s*\d{1,3}-\d{1,3}/g, "من الكتاب المدرسي");
    }
  }
}

export function supportConflictsLesson(title: string, text: string): boolean {
  return conflictsLessonSupport(title, text);
}

/** يلحق نصوصًا من مذكرة الأستاذ المحفوظة دون أن تستبدل المرجع الرسمي. */
export function mergeLessonPlanIntoPack(
  pack: ExamSourcePack,
  lessonContent: unknown,
): ExamSourcePack {
  const content = (lessonContent ?? {}) as {
    dailyMemo?: {
      competencyComponent?: string;
      entrySituation?: string;
      instructions?: { sources?: string; knowledge?: string; text?: string; concepts?: string[]; indicators?: string }[];
    };
    objectives?: { cognitive?: { text?: string; bloom?: string }[]; skill?: { text?: string }[]; affective?: { text?: string }[] };
    competency?: { target?: string; knowledgeResources?: string[]; components?: string[] };
    documents?: { title?: string; text?: string; source?: string }[];
  };
  const extraSupports: string[] = [...pack.supportTexts];
  const extraInstructions = [...pack.instructions];
  for (const ins of content.dailyMemo?.instructions ?? []) {
    const sources = clip(String(ins.sources ?? ""));
    const knowledge = clip(String(ins.knowledge ?? ""));
    const text = clip(String(ins.text ?? ""));
    if (sources) extraSupports.push(sources);
    if (text || knowledge || sources) {
      extraInstructions.push({
        text: text || "تعليمة المذكرة",
        supports: sources || undefined,
        knowledge: knowledge || undefined,
      });
    }
  }
  const entry = clip(String(content.dailyMemo?.entrySituation ?? ""), 400);
  const problemSituation = pack.problemSituation || (entry || undefined);
  const memoObjectives: string[] = [...pack.memoObjectives];
  for (const o of content.objectives?.cognitive ?? []) {
    const t = clip(String(o.text ?? ""));
    if (t) memoObjectives.push(o.bloom ? `${t} (${o.bloom})` : t);
  }
  for (const o of [...(content.objectives?.skill ?? []), ...(content.objectives?.affective ?? [])]) {
    const t = clip(String(o.text ?? ""));
    if (t) memoObjectives.push(t);
  }
  const extraResources = [...pack.resources];
  for (const r of content.competency?.knowledgeResources ?? []) {
    const t = clip(String(r));
    if (t) extraResources.push(t);
  }
  const composite = pack.compositeCompetency || clip(String(content.dailyMemo?.competencyComponent ?? "")) || undefined;
  const competency = pack.competency || clip(String(content.competency?.target ?? "")) || undefined;
  const hasVerifiedText = pack.hasVerifiedText || extraSupports.length > pack.supportTexts.length || Boolean(entry) || memoObjectives.length > pack.memoObjectives.length;
  return {
    ...pack,
    competency,
    compositeCompetency: composite,
    resources: extraResources.slice(0, MAX_LIST + 4),
    memoObjectives: memoObjectives.slice(0, 8),
    problemSituation,
    supportTexts: extraSupports.slice(0, MAX_LIST + 4),
    instructions: extraInstructions.slice(0, MAX_LIST + 4),
    hasVerifiedText,
    /* ═══ وسمُ مصدر المذكرة ═══
       `buildGroundedIntegration` يخفّض عتبة تقاطع السياق إلى كلمتين حين
       يعرف أن السياق من مذكرة الأستاذ (`teacher-memo`) لا من الخريطة الرسمية.
       وكان الوسم لا يُضبط هنا أبدًا ⇒ العتبة تبقى ثلاثًا فتُسقط سياقات
       مذكرات حقيقية («تشاجر سكان حيكم…») وتُستبدل بعبارة عامة. */
    provenance: pack.provenance ?? "teacher-memo",
  };
}

export function formatExamSourcePackForPrompt(pack: ExamSourcePack): string {
  const lines = [`#### «${pack.title}» — مرجع لك وحدك`, `**هذه المرجعية تُستعمل لمعرفة ما درسه القسم فقط: «سندات/وثائق» و«تعليمات المذكرة» لا تُنقل إلى ورقة التقويم إطلاقًا؛ البنود تُصاغ من المفاهيم والمضامين المعرفية.**`];
  if (pack.sourceRef) lines.push(`- مرجع المذكرة: ${pack.sourceRef}`);
  if (pack.verifiedFrom) lines.push(`- التحقق: ${pack.verifiedFrom}`);
  if (pack.provenance) lines.push(`- حالة المصدر: ${pack.provenance}`);
  if (pack.problemSituation) lines.push(`- الوضعية المشكلة: ${pack.problemSituation}`);
  if (pack.competency) lines.push(`- الكفاءة الختامية: ${pack.competency}`);
  if (pack.compositeCompetency) lines.push(`- مركب الكفاءة: ${pack.compositeCompetency}`);
  if (pack.resources.length) lines.push(`- موارد المخطط: ${pack.resources.join("؛ ")}`);
  if (pack.memoObjectives.length) {
    lines.push("- أهداف المذكرة (بلوم):");
    pack.memoObjectives.forEach((t) => lines.push(`  • ${t}`));
  }
  if (pack.bloomTags.length) {
    lines.push("- تدرج بلوم لعناصر التعلم:");
    pack.bloomTags.forEach((t) => lines.push(`  • ${t.element} → ${t.bloom}`));
  }
  if (pack.sourceLabels.length) lines.push(`- مصادر مذكورة: ${pack.sourceLabels.join("؛ ")}`);
  if (pack.supportTexts.length) {
    lines.push("- نصوص الدرس — مرجع للمضمون (ممنوع نقلها إلى الورقة):");
    pack.supportTexts.forEach((t, i) => lines.push(`  ${i + 1}. ${t}`));
  }
  if (pack.learningElements.length) {
    lines.push("- مضامين معرفية:");
    pack.learningElements.forEach((t) => lines.push(`  • ${t}`));
  }
  if (pack.instructions.length) {
    lines.push("- تعليمات المذكرة (المرجع لا يُنقل حرفيًا):");
    pack.instructions.forEach((ins, i) => {
      lines.push(`  ${i + 1}. ${ins.text}${ins.supports ? ` — سند: ${ins.supports}` : ""}${ins.knowledge ? ` — مضمون: ${ins.knowledge}` : ""}`);
    });
  }
  if (!pack.hasVerifiedText) {
    lines.push("- لا يوجد نص سند موثّق لهذه الوضعية في القاعدة — لا تختلق جريدة أو رقم صفحة.");
  }
  return lines.join("\n");
}

export function anyVerifiedPack(packs: ExamSourcePack[]): boolean {
  return packs.some((p) => p.hasVerifiedText);
}

/** يضيّق الحزمة إلى العناصر التي اختارها الأستاذ. */
export function filterPackElements(pack: ExamSourcePack, elements?: string[]): ExamSourcePack {
  const wanted = (elements ?? []).map((x) => x.trim()).filter(Boolean);
  if (!wanted.length) return pack;
  const set = new Set(wanted);
  const learningElements = pack.learningElements.filter((el) => set.has(el));
  const extra = wanted.filter((el) => !learningElements.includes(el));
  const bloomTags = pack.bloomTags.filter((t) => set.has(t.element));
  return {
    ...pack,
    learningElements: [...learningElements, ...extra].slice(0, 8),
    bloomTags,
    hasVerifiedText: pack.hasVerifiedText || wanted.length > 0,
  };
}

export type FillableExamQuestion = {
  text?: string;
  context?: string;
  instruction?: string;
  document?: string;
  answer?: string;
  subject?: string;
  type?: string;
  part?: number;
  bloom?: string;
  sources?: { label?: string; text?: string; origin?: string }[];
  answerTable?: { headers?: string[]; rows?: string[][] };
};

function termsOf(pack: ExamSourcePack): string[] {
  /* معرفة مقررة فقط — لا أهداف مذكرة ولا نصوص وثائق ولا وصف صفحات */
  const raw = [
    ...(pack.learningElements ?? []),
    ...(pack.resources ?? []),
    ...(pack.instructions ?? []).map((i) => i.knowledge).filter(Boolean) as string[],
  ];
  return [...new Set(
    raw
      .map((t) => t.replace(/\s+/g, " ").trim())
      .filter((t) => t.length >= 3 && !isPageRefOnly(t))
      .map(cleanKnowledge)
      .filter((t) => t.length >= 3),
  )];
}

function takeTerm(terms: string[], i: number): string {
  return terms[i % Math.max(terms.length, 1)] ?? "";
}

function isThinSupport(text: string): boolean {
  const s = text.replace(/\s+/g, " ").trim();
  return s.length < 12;
}

/** وصف مرجع صفحات («السندات ص10-20») لا يصلح سندًا مطبوعًا في الورقة. */
function isPageRefOnly(text: string): boolean {
  const s = text.replace(/\s+/g, " ").trim();
  return /^(السندات?|النصوص?|الصور?|الخرائط?|الرسوم?)?\s*ص\s*[\d\s،,\-–]+$/u.test(s) || (s.length <= 18 && /ص\s*\d/.test(s));
}

/** تنظيف المعرفة قبل عرضها كسند: بلا تعليقات تحريرية وبإيجاز معقول. */
function cleanKnowledge(text: string): string {
  const cleaned = text
    .replace(/\(صححت[^)]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  /* القص على حدود الجمل أولًا — لا تُقطع الجملة في منتصفها؛
     وما يستحيل اكتماله في الحد يُقطع بكلمات وينتهي بعلامة حذف صريحة. */
  const sentences = cleaned.split(/(?<=[.؟!؛:])\s+/);
  let out = "";
  for (const s of sentences) {
    const candidate = out ? `${out} ${s}` : s;
    if (candidate.split(" ").length > 16) break;
    out = candidate;
  }
  if (out) return out;
  const words = cleaned.split(" ");
  return words.length <= 16 ? cleaned : `${words.slice(0, 16).join(" ")}…`;
}

function isPackPlaceholder(value?: string): boolean {
  const text = (value ?? "").trim();
  return !text || /^(?:\[[\s\S]*\]|…+|\.{3,}|_{2,})$/.test(text);
}

/** «العنوان: المحتوى» — الاسم يُسأل عنه، والمضمون يُجعل إجابة؛
 *  السؤال لا يحمل تعريفه أبدًا (مبدأ التقويم: لا إجابة داخل السؤال). */
export function splitTerm(term: string): { name: string; payload: string } {
  const t = (term ?? "").trim();
  const i = t.indexOf(":");
  if (i <= 0 || i >= t.length - 1) {
    return { name: t.replace(/^تعريف\s+/, "").replace(/[:：]+$/, "").trim(), payload: "" };
  }
  return {
    name: t.slice(0, i).trim().replace(/^تعريف\s+/, "").trim(),
    payload: t.slice(i + 1).trim(),
  };
}

/** أسماء حاوية لقوائم («المفاهيم: …») — معناها في المحتوى لا في العنوان. */
const CONTAINER_NAME = /^(?:المفاهيم|المصطلحات|الموارد|العناصر|المظاهر|الخصائص|الأسباب|النتائج|الطرق|أنواع|المجالات|المكونات)\b/;

/** قائمة أسماء مفصولة بفواصل («المفاهيم: أ، ب، ج») — ليست وثيقة. */
function isNameList(term: string): boolean {
  const { payload } = splitTerm(term);
  const parts = payload.split("،").map((p) => p.trim()).filter(Boolean);
  return parts.length >= 2 && parts.every((p) => p.split(/\s+/).length <= 3);
}

/** نص بصيغة وثيقة (جملة/فقرة/تعريف) يصلح سندًا — لا قوائم أسماء ولا أسماء عارية. */
function documentLike(text: string): boolean {
  if (text.trim().split(/\s+/).length < 4) return false;
  if (CONTAINER_NAME.test(splitTerm(text).name)) return false;
  return !isNameList(text);
}

/** درجة فوضى النص (شظايا OCR وعلامات معلقة) — كلما قلّت تقدّم السند. */
function garbleScore(text: string): number {
  return (text.match(/[—-]/g) ?? []).length + 2 * (text.match(/(?:^|\s)\d\s+\D/g) ?? []).length;
}

/** يملأ الحقول الفارغة/النائبة فقط؛ لا يعيد صياغة سؤال ولّده النموذج إلا إن كان هزيلاً.
 * قاعدة التقويم: السند ليس من الحزمة ولا المذكرة — يُبحث عنه في بنوك السندات
 * الحقيقية (الحقائق الموثقة + مختبر الوثائق) وإلا فمن المضامين المقررة. */
export function fillQuestionsFromPacks(
  questions: FillableExamQuestion[],
  packs: { subject: string; pack: ExamSourcePack }[],
  meta?: { level?: string },
): void {
  questions.forEach((q, qi) => {
    const entry = packs.find((p) => p.subject === q.subject) ?? packs[0];
    if (!entry) return;
    const pack = entry.pack;
    /* القوائم والأسماء ذات الضمائر الملتصقة («مظاهره») في آخر الترتيب:
       أهداف الأسئلة تُؤخذ من النصوص والتعريفات الكاملة أولًا */
    const targetRank = (t: string): number =>
      Number(isNameList(t)) + Number(/(?:ه|ها|هم|هن)$/.test(splitTerm(t).name));
    const terms = [...termsOf(pack)].sort((x, y) => targetRank(x) - targetRank(y));
    const searched = findExamSupports({ level: meta?.level, subject: entry.subject, title: pack.title });
    if (!terms.length && !searched.length) return;
    const a = takeTerm(terms, qi) || searched[0]?.text || "";
    const b = takeTerm(terms, qi + 1) || searched[1]?.text || searched[0]?.text || a;
    /* الاسم للسؤال (بلا تعريف) والمضمون للإجابة — والقوائم تبقى مكتملة في المعطى */
    const termA = splitTerm(a);
    const termB = splitTerm(b);
    const aIsList = CONTAINER_NAME.test(termA.name) || (termA.payload.includes("،") && !/[.؟!؛]/.test(termA.payload));
    const bIsList = CONTAINER_NAME.test(termB.name) || (termB.payload.includes("،") && !/[.؟!؛]/.test(termB.payload));
    const qa = aIsList ? a : termA.name;
    const qb = bIsList ? b : termB.name;
    /* وسم العرض: السند الفعلي الذي احتُذي منه السؤال — يُلحق فقط حين
       يملأ المحرّك فعليًا؛ السؤال المكتمل يبقى كائنًا كما هو (لا يُمسّ). */
    const qAny = q as { meta?: Record<string, unknown> };
    const metaPatch = {
      sourcePackId: termA.name.slice(0, 90),
      worksVia: qa.slice(0, 90),
    };
    const snapFields = (): string =>
      JSON.stringify([q.context, q.instruction, q.text, q.answer, q.document, q.sources]);
    const beforeFill = snapFields();
    const tagIfFilled = (): void => {
      if (snapFields() !== beforeFill) {
        qAny.meta = { ...(qAny.meta ?? {}), ...metaPatch };
      }
    };

    if (q.type === "integration" || q.part === 2) {
      if (isPackPlaceholder(q.context) || /التقويم التحصيلي/.test(q.context ?? "")) {
        q.context = `في موقف واقعي من محيطك يتصل بـ«${qa}» و«${qb}».`;
      }
      if (isPackPlaceholder(q.instruction)) {
        q.instruction = `اعتمادًا على السندين ومكتسباتك القبلية، أنتج فقرة من 6 إلى 8 أسطر توظّف فيها «${qa}» و«${qb}».`;
      }
      const hasOwnSource = (q.sources ?? []).some((s) => !isPackPlaceholder(s.text));
      if (!hasOwnSource) {
        const fallbackOrigin = pack.sourceLabels[0] || "الكتاب المدرسي";
        /* الوثائق أولًا: نصوص معرفية بصيغة جملة من المكتسبات المقررة —
           لا قوائم مصطلحات ما دام في المستطاع؛ والبنوك الحقيقية تبقى المصدر الأول. */
        const docTexts = [...pack.learningElements, ...pack.instructions.map((x) => x.knowledge ?? "")]
          .map((t) => cleanKnowledge(t))
          .filter((t) => documentLike(t))
          .sort((x, y) => garbleScore(x) - garbleScore(y));
        const fallbacks = [...docTexts, ...terms.filter((t) => !isNameList(t))].filter(
          (t, i, arr) => arr.indexOf(t) === i,
        );
        while (fallbacks.length < 2) fallbacks.push(fallbacks[0] ?? a ?? b);
        const s1 = searched[0] ?? { text: fallbacks[0]!, origin: fallbackOrigin };
        const s2 = searched[1] ?? {
          text: fallbacks.find((t) => t !== s1.text) ?? fallbacks[1]!,
          origin: fallbackOrigin,
        };
        q.sources = [
          { label: "السند 1", text: s1.text, origin: s1.origin },
          { label: "السند 2", text: s2.text, origin: s2.origin },
        ];
      }
      tagIfFilled();
      return;
    }

    if (isPackPlaceholder(q.document)) q.document = "";
    if (isPackPlaceholder(q.instruction)) {
      /* نص السؤال نفسه تعليمة مكتملة (أرّخ/حدّد/أكمل/قارن…) ← لا نُلحق به
         تعليمة عامة ثانية. كل سؤال هدفه واحد معلوم؛ سطر «التعليمة: سمِّ
         مصطلحين…» بجانب «أرّخ الحدثين» تناقض يربك التلميذ ويُسقط الاتساق. */
      const stemIsDirective = /(?:أرّخ|حدّد|أكمل|قارن|صنّف|اذكر|عدّد|استخرج|فسّر|علّل|بيّن|وضّح|اشرح|عرّف|احسب|استنتج|حرّر|اكتب|أنتج|صمّم|ميّز|رتّب|طبّق|وظّف)/.test(
        (q.text ?? "").trim(),
      );
      if (stemIsDirective) {
        q.instruction = "";
      } else {
      /* العائلة الفعلية للتعليمة تتبع وسم البلوم حرفيًا — لا تُحدث تعارضًا
         مع فعل نص السؤال (التباعد > مستويين = صياغة مشوشة تُسقط الورقة). */
      const bloom = String(q.bloom ?? "understand");
      if (aIsList) {
        if (bloom === "remember") q.instruction = "سمِّ مصطلحين واردين في المعطى والمقصود بهما من مكتسباتك.";
        else if (bloom === "understand") q.instruction = "اشرح مصطلحين واردين في المعطى بأسلوبك.";
        else if (bloom === "apply") q.instruction = "وظّف مصطلحين واردين في المعطى في مثال من محيطك.";
        else q.instruction = "بيّن العلاقة بين مصطلحين واردين في المعطى معللًا.";
      } else {
        if (bloom === "remember") q.instruction = `سمِّ المقصود بـ«${qa}» من مكتسباتك.`;
        else if (bloom === "understand") q.instruction = `اشرح «${qa}» بأسلوبك.`;
        else if (bloom === "apply") q.instruction = `وظّف «${qa}» و«${qb}» في مثال من محيطك.`;
        else q.instruction = `بيّن العلاقة بين «${qa}» و«${qb}» معللًا.`;
      }
      }
    }
    const text = (q.text ?? "").trim();
    const fillableText = /(?:\[[^\]]*\]|…{2,}|\.{3,}|_{2,}|……)/g;
    if (!text || isPackPlaceholder(text)) {
      const stem = pack.learningElements.find((el) => el.length > 8);
      q.text = stem && !isThinSupport(stem) ? stem : `المعطى: «${qa}».`;
    } else if (fillableText.test(text)) {
      /* اللف داخل «…» قائم أصلًا لا يُضاعَف: «……» ← «الاسم» لا ««الاسم»» */
      let placeholderIndex = 0;
      q.text = text.replace(
        /«\s*(?:…{2,}|\.{3,}|_{2,}|……)\s*»|(…{2,}|\.{3,}|_{2,}|……)/g,
        (_m, bare: string | undefined) => {
          const value = placeholderIndex++ === 0 ? qa : qb;
          return bare ? `«${value}»` : value;
        },
      );
    }
    if (isPackPlaceholder(q.answer)) {
      /* عناصر الإجابة الحقيقية: المضمون المعرفي للمورد (تعريفه/حدثه) — لا عبارة عامة */
      if (aIsList) q.answer = "أي مصطلحين صحيحين من المعطى.";
      else q.answer = termA.payload || a;
    }
    tagIfFilled();
  });
}
