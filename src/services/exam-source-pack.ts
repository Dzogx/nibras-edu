import {
  getCurriculumSituationForMeta,
  getExtendedSituationForMeta,
} from "@/data/curriculum-map-lookup";
import type { InstructionItem, SituationExtended } from "@/schemas/curriculum";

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
  const nov = /نوفمبر|جبهة التحرير|جيش التحرير/;
  const occupy = /بورمون|بولينياك|1830|دي بورمون/;
  if (nov.test(title) && occupy.test(text)) return true;
  if (occupy.test(title) && nov.test(text)) return true;
  return false;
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
  };
}

export function formatExamSourcePackForPrompt(pack: ExamSourcePack): string {
  const lines = [`#### «${pack.title}»`];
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
    lines.push("- سندات/وثائق:");
    pack.supportTexts.forEach((t, i) => lines.push(`  ${i + 1}. ${t}`));
  }
  if (pack.learningElements.length) {
    lines.push("- مضامين معرفية:");
    pack.learningElements.forEach((t) => lines.push(`  • ${t}`));
  }
  if (pack.instructions.length) {
    lines.push("- تعليمات المذكرة:");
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
  const raw = [
    ...(pack.learningElements ?? []),
    ...(pack.resources ?? []),
    ...(pack.memoObjectives ?? []).map((t) => t.replace(/\([^)]*\)/g, "").trim()),
    ...(pack.instructions ?? []).map((i) => i.knowledge).filter(Boolean) as string[],
  ];
  return [...new Set(raw.map((t) => t.replace(/\s+/g, " ").trim()).filter((t) => t.length >= 3))];
}

function takeTerm(terms: string[], i: number): string {
  return terms[i % Math.max(terms.length, 1)] ?? "";
}

function isThinSupport(text: string): boolean {
  const s = text.replace(/\s+/g, " ").trim();
  if (s.length < 24) return true;
  if (/^(النصوص?\s*ص|ص\s*\d+)/.test(s)) return true;
  if (/^نص وثيقة/.test(s) && s.length < 48) return true;
  return false;
}

function packGivenText(pack: ExamSourcePack, fallback: string): string {
  const cands = [
    ...pack.supportTexts,
    pack.problemSituation,
    ...pack.learningElements,
    pack.instructions[0]?.knowledge,
    pack.instructions[0]?.text,
    pack.instructions[0]?.supports,
    fallback,
  ].filter((x): x is string => Boolean(x && String(x).trim()));
  return cands.find((x) => !isThinSupport(x)) ?? cands[0] ?? fallback;
}

function isPackPlaceholder(value?: string): boolean {
  const text = (value ?? "").trim();
  return !text || /^(?:\[[\s\S]*\]|…+|\.{3,}|_{2,})$/.test(text);
}

/** يملأ الحقول الفارغة/النائبة فقط؛ لا يعيد صياغة سؤال ولّده النموذج إلا إن كان هزيلاً. */
export function fillQuestionsFromPacks(
  questions: FillableExamQuestion[],
  packs: { subject: string; pack: ExamSourcePack }[],
): void {
  questions.forEach((q, qi) => {
    const pack = packs.find((p) => p.subject === q.subject)?.pack ?? packs[0]?.pack;
    if (!pack) return;
    const terms = termsOf(pack);
    if (!terms.length) return;
    const a = takeTerm(terms, qi);
    const b = takeTerm(terms, qi + 1) || a;
    const given = packGivenText(pack, a);
    const origin = pack.sourceLabels[0] || pack.sourceRef || "الكتاب المدرسي";

    if (q.type === "integration" || q.part === 2) {
      if (isPackPlaceholder(q.context) || /التقويم التحصيلي/.test(q.context ?? "")) {
        q.context = pack.problemSituation || `في محيطك ظهرت مسألة تتصل بـ«${a}» و«${b}».`;
      }
      if (isPackPlaceholder(q.instruction)) {
        q.instruction = `اعتمادًا على السندات ومكتسباتك القبلية، وظّف «${a}» و«${b}» في فقرة من 6 إلى 8 أسطر.`;
      }
      if (!q.sources?.length) q.sources = [{ label: "السند 1", text: "", origin: "" }];
      q.sources.forEach((source, index) => {
        if (isPackPlaceholder(source.text)) {
          source.text = pack.supportTexts[index] || pack.instructions[index]?.knowledge || (index === 0 ? given : b);
        }
        if (isPackPlaceholder(source.origin)) source.origin = origin;
      });
      return;
    }

    if (isPackPlaceholder(q.document)) q.document = `${given} (${origin})`;
    if (isPackPlaceholder(q.instruction)) {
      const bloom = String(q.bloom ?? "understand");
      if (bloom === "remember") q.instruction = `سمِّ المقصود بـ«${a}» كما ورد في المعطى.`;
      else if (bloom === "understand") q.instruction = `اشرح «${a}» اعتمادًا على المعطى فقط.`;
      else if (bloom === "apply") q.instruction = `وظّف «${a}» في مثال من محيطك مرتبط بالمعطى.`;
      else q.instruction = `بيّن العلاقة بين «${a}» و«${b}» انطلاقًا من المعطى.`;
    }
    const text = (q.text ?? "").trim();
    const fillableText = /(?:\[[^\]]*\]|…{2,}|\.{3,}|_{2,}|……)/g;
    if (!text || isPackPlaceholder(text)) {
      const stem = pack.learningElements[0] && pack.learningElements[0].length > 8 ? pack.learningElements[0] : given;
      q.text = !isThinSupport(stem) && stem.length > 12 ? stem : `إليك المعطى الآتي عن «${a}».`;
    } else if (fillableText.test(text)) {
      let placeholderIndex = 0;
      q.text = text.replace(fillableText, () => `«${placeholderIndex++ === 0 ? a : b}»`);
    }
    if (isPackPlaceholder(q.answer)) q.answer = `عناصر من المورد: ${a}${b !== a ? `؛ ${b}` : ""}.`;
  });
}
