/**
 * ═══════════════════════════════════════════════════════════════════════
 * عدة توظيف الاستراتيجية — النسخة العميقة المربوطة بالمذكرات
 *
 * الفرق الجوهري عن النسخ السابقة:
 *  • كل بطاقة متعلم تُبنى من معطيات حقيقية استخرجها kit-content من
 *    مذكرات الأستاذ (تعليمات، تعريفات، مفاهيم، تواريخ موثقة، سندود)
 *  • ورقة العمل فيها تمارين فعلية بمفتاح تصحيح: إكمال فراغ،
 *    أصيب/أخطئ (من الأخطاء الشائعة الموثقة!)، اختيار متعدد،
 *    توصيل، شبكة كلمات، وأسئلة من تعليمات المذكرة نفسها
 *  • لا قوالب فارغة إطلاقًا: كل نص إما من المراجع أو مشتق مباشرة منها
 * ═══════════════════════════════════════════════════════════════════════
 */

import { STRATEGIES_BANK, type StrategyEntry } from "@/data/strategies-bank";
import { buildKitFacts, type KitFacts } from "./kit-content";
import { normalizeAr } from "@/lib/arabic";

/* ═════════════════════════════ الأنواع ═════════════════════════════ */

export type CardShape =
  | "puzzle" | "scroll" | "station" | "snowflake" | "domino" | "ladder"
  | "star" | "mask" | "hexagon" | "ticket" | "circle" | "default";

export type WorksheetType =
  | "expertTable" | "ideaWeb" | "investigation" | "characterCard"
  | "treasureMap" | "dominoGrid" | "crossword" | "quizSheet"
  | "exitTicket" | "standard";

export interface StudentCard {
  header: string;
  tag: string;
  body: string[];
  mission: string;
  check: string;
  shape: CardShape;
}

export type WorksheetItem =
  | { kind: "bank"; words: string[] }
  | { kind: "fill"; n: number; before: string; after: string; answer: string }
  | { kind: "tf"; n: number; text: string; answer: boolean; why: string }
  | { kind: "mcq"; n: number; text: string; options: string[]; answer: number }
  | { kind: "match"; n: number; left: string[]; right: string[]; answer: string[] }
  | { kind: "question"; n: number; text: string; lines: number }
  | { kind: "task"; n: number; text: string; lines: number }
  | { kind: "clue"; n: number; clue: string; letters: number; answer: string };

export interface WorksheetSection {
  header: string;
  hint?: string;
  items: WorksheetItem[];
}

export interface Worksheet {
  title: string;
  type: WorksheetType;
  intro: string;
  sections: WorksheetSection[];
  answerKey: { label: string; answer: string }[];
  /** شبكة متقاطعة حقيقية (للاستراتيجية المناسبة إن توفرت تعريفات قابلة للتشابك) */
  puzzle?: CrosswordPuzzle | null;
}

/* ═══════════════════════ الشبكة المتقاطعة المتشابكة ═══════════════════════ */

export interface CrosswordEntry {
  num: number;
  clue: string;
  answer: string;
  dir: "across" | "down";
}

export interface CrosswordPuzzle {
  rows: number;
  cols: number;
  /** حروف الحل (والمسافة داخل المصطلح خلية معتمة) — null = خارج الكلمات */
  cells: (string | null)[][];
  /** أرقام بدايات الكلمات (0 = بلا رقم) */
  numbers: number[][];
  entries: CrosswordEntry[];
}

/**
 * مولّد الشبكة المتقاطعة — يبني شبكة تتقاطع فيها مصطلحات الدرس
 * عند حروفها المشتركة (من تعريفات المذكرة)، بترقيم قياسي
 * يُقرأ من اليمين (العرضي) ومن الأعلى (الطولي).
 */
export function buildCrossword(facts: KitFacts): CrosswordPuzzle | null {
  /* مصادر الشبكة: التعريفات القصيرة + المفاهيم ذات جملة دالة من المذكرة
     (التلميح يُحجب فيه المصطلح حتى لا يكشف الجواب) */
  const pairs: { term: string; clue: string }[] = [];
  const mask = (clue: string, term: string) => clue.split(term).join("……");
  /* أدوات تلتصق بمطلع التعريف فتفسد المصطلح */
  const GLUED_STOPWORDS = /^(?:هي|هو|كل|كم|من|في|إلى|الى|عن|مع|ذي|ذو|ثم|قد|لا|ما|وأن|إن|أن|بعد|قبل|عند|حين|حيث)$/;
  const cleanTerm = (t: string): boolean =>
    /^[\u0621-\u064A\s]+$/.test(t) &&
    t.split(/\s+/).every((w) => w.length >= 3 && !GLUED_STOPWORDS.test(w));
  for (const d of facts.definitions) {
    const t = d.term.trim();
    if (t.split(/\s+/).length <= 2 && t.replace(/\s/g, "").length >= 3 && t.length <= 12 && cleanTerm(t)) {
      pairs.push({ term: t, clue: mask(d.text, t) });
    }
  }
  for (const c of facts.concepts) {
    if (pairs.some((p) => p.term === c)) continue;
    if (/\s/.test(c) || c.length < 3 || c.length > 10 || /\d/.test(c)) continue;
    /* كلمة سليمة: حروف عربية فقط + تكرار في موضعين على الأقل من محتوى الوضعية */
    if (!/^[\u0621-\u064A]+$/.test(c)) continue;
    const corpus = [...facts.keyPoints, facts.sourceExcerpt, ...facts.instructions, ...facts.questions].join(" ");
    const occurrences = corpus.split(c).length - 1;
    if (occurrences < 2) continue;
    const kp = facts.keyPoints.find((k) => k.includes(c));
    if (!kp) continue;
    pairs.push({ term: c, clue: mask(kp, c) });
  }
  const topicNorm = normalizeAr(facts.topic);
  const seenTerms = new Set<string>();
  const words = pairs
    .filter((p) => {
      const key = normalizeAr(p.term);
      if (seenTerms.has(key)) return false;
      seenTerms.add(key);
      /* لا مكاشفة: المصطلح الظاهر في عنوان الوضعية حله جاهز أمام التلميذ */
      if (topicNorm.includes(key)) return false;
      /* كل كلمة في المصطلح سليمة والتلميح وافٍ بعد الحجب */
      if (p.term.split(/\s+/).some((w) => w.replace(/^ال/, "").length < 2)) return false;
      if (p.clue.replace(/……/g, "").trim().length < 25) return false;
      return true;
    })
    .sort((a, b) => b.term.replace(/\s/g, "").length - a.term.replace(/\s/g, "").length)
    .slice(0, 6);
  if (words.length < 2) return null;

  const SIZE = 25;
  const cells: (string | null)[][] = Array.from({ length: SIZE }, () =>
    Array<string | null>(SIZE).fill(null),
  );
  interface Placement {
    term: string;
    clue: string;
    row: number;
    col: number;
    dir: "across" | "down";
  }
  const placed: Placement[] = [];

  const fits = (p: Placement): boolean => {
    const dr = p.dir === "down" ? 1 : 0;
    const dc = p.dir === "across" ? 1 : 0;
    const endR = p.row + dr * (p.term.length - 1);
    const endC = p.col + dc * (p.term.length - 1);
    if (p.row < 1 || p.col < 1 || endR >= SIZE - 1 || endC >= SIZE - 1) return false;
    /* فراغ قبل البداية وبعد النهاية (حدود الكلمة) */
    if (cells[p.row - dr]![p.col - dc] !== null) return false;
    if (cells[endR + dr]![endC + dc] !== null) return false;
    for (let i = 0; i < p.term.length; i++) {
      const r = p.row + dr * i;
      const c = p.col + dc * i;
      const existing = cells[r]![c];
      if (existing !== null && existing !== p.term[i]) return false;
      if (existing === null) {
        /* منع الالتصاق الموازي غير المتقاطع */
        if (dc === 1) {
          if (cells[r - 1]![c] !== null || cells[r + 1]![c] !== null) return false;
        } else {
          if (cells[r]![c - 1] !== null || cells[r]![c + 1] !== null) return false;
        }
      }
    }
    return true;
  };

  const write = (p: Placement) => {
    const dr = p.dir === "down" ? 1 : 0;
    const dc = p.dir === "across" ? 1 : 0;
    for (let i = 0; i < p.term.length; i++) cells[p.row + dr * i]![p.col + dc * i] = p.term[i]!;
    placed.push(p);
  };

  write({ ...words[0]!, row: 12, col: 12, dir: "across" });

  for (const w of words.slice(1)) {
    let best: { p: Placement; crossings: number } | null = null;
    for (const q of placed) {
      const qDr = q.dir === "down" ? 1 : 0;
      const qDc = q.dir === "across" ? 1 : 0;
      for (let qi = 0; qi < q.term.length; qi++) {
        const r = q.row + qDr * qi;
        const c = q.col + qDc * qi;
        const ch = q.term[qi]!;
        if (ch === " ") continue; /* التقاطع عند حرف لا عند فراغ */
        for (let wi = 0; wi < w.term.length; wi++) {
          if (w.term[wi] !== ch) continue;
          const dir: "across" | "down" = q.dir === "across" ? "down" : "across";
          const row = dir === "down" ? r - wi : r;
          const col = dir === "across" ? c - wi : c;
          const p: Placement = { ...w, row, col, dir };
          if (!fits(p)) continue;
          let crossings = 0;
          const dr = dir === "down" ? 1 : 0;
          const dc = dir === "across" ? 1 : 0;
          for (let i = 0; i < w.term.length; i++) {
            if (cells[row + dr * i]![col + dc * i] !== null) crossings += 1;
          }
          if (!best || crossings > best.crossings) best = { p, crossings };
        }
      }
    }
    if (best) write(best.p);
  }
  if (placed.length < 2) return null;

  /* اقتصاص الشبكة وتحديد أبعادها */
  let minR = SIZE;
  let maxR = -1;
  let minC = SIZE;
  let maxC = -1;
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (cells[r]![c] !== null) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
  }
  const rows = maxR - minR + 1;
  const cols = maxC - minC + 1;
  if (rows > 13 || cols > 13) return null;

  const cropped: (string | null)[][] = [];
  const numbers: number[][] = [];
  for (let r = minR; r <= maxR; r++) {
    cropped.push(cells[r]!.slice(minC, maxC + 1));
    numbers.push(Array<number>(cols).fill(0));
  }

  /* الترقيم القياسي: صفًا صفًا — والعمود المنطقي 0 يُعرض يمينًا (RTL) */
  let num = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const startsHere = placed.some((p) => p.row - minR === r && p.col - minC === c);
      if (startsHere) {
        num += 1;
        numbers[r]![c] = num;
      }
    }
  }
  /* قد تتشارك كلمتان رقم البداية نفسه إذا بدأتا من الخلية ذاتها */
  const entries: CrosswordEntry[] = placed
    .map((p) => ({
      num: numbers[p.row - minR]![p.col - minC]!,
      clue: p.clue,
      answer: p.term,
      dir: p.dir,
    }))
    .sort((a, b) => a.num - b.num);

  return { rows, cols, cells: cropped, numbers, entries };
}

export interface StrategyKit {
  strategyId: string;
  strategyName: string;
  family: string;
  lesson: { title: string; subject: string; level: string };
  sourceLabel: string;
  board: {
    title: string;
    mission: string;
    steps: { text: string; minutes: number }[];
    criteria: string;
    targets: string[];
    competency: string;
  };
  studentCards: StudentCard[];
  worksheet: Worksheet;
  assessmentStrip: string;
  teacherNotes: string[];
  /** بطاقة جيب الأستاذ: التواريخ الحرجة والتعريفات والأخطاء الشائعة للدرس */
  pocket: {
    dates: { year: string; event: string }[];
    definitions: { term: string; text: string }[];
    warnings: string[];
  };
  /** شريط الخط الزمني القابل للتعليق (للاستراتيجيات الزمنية) */
  timeline: { year: string; event: string }[];
}

/* ═══════════════════════ أدوات مشتركة ═══════════════════════ */

function subjectFlavor(facts: KitFacts): { doc: string; expert: string } {
  if (facts.subjectKey === "geography") return { doc: "الخريطة/المبيان", expert: "الخبير الجغرافي" };
  if (facts.subjectKey === "civics") return { doc: "النص القانوني", expert: "الخبير القانوني" };
  return { doc: "الوثيقة التاريخية", expert: "المؤرخ الخبير" };
}

/** أعلام مؤرَّضة: وردت في المحتوى المستخرج نفسه لا في بقية نص المذكرة
 *  (المذكرة الواحدة قد تضم وضعيات عدة — علم وضعية أخرى لا يدخل بطاقاتنا) */
function groundedFigures(facts: KitFacts): string[] {
  const content = [
    ...facts.instructions,
    ...facts.keyPoints,
    ...facts.definitions.map((d) => `${d.term} ${d.text}`),
    facts.sourceExcerpt,
    ...facts.questions,
  ].join(" ");
  return facts.figures.filter((f) => content.includes(f));
}

/** أسئلة الوضعية مدعومة بأسئلة مشتقة من التواريخ والمفاهيم */
function provocations(facts: KitFacts): string[] {
  const out = [...facts.questions];
  if (out.length < 3 && facts.dates[0]) {
    out.push(`متى وقع: ${facts.dates[0].event}؟ وما نتائجه؟`);
  }
  if (out.length < 3 && facts.concepts[0] && facts.concepts[1]) {
    out.push(`ما العلاقة بين «${facts.concepts[0]}» و«${facts.concepts[1]}»؟`);
  }
  if (out.length < 3 && facts.definitions[0]) {
    out.push(`اشرح بأسلوبك: ما المقصود بـ«${facts.definitions[0].term}»؟`);
  }
  if (out.length === 0) out.push(`ماذا نعني بـ«${facts.topic}»؟ وما أهميته؟`);
  return out.slice(0, 4);
}

/** بنك أسئلة الاختيار المتعدد من التواريخ الموثقة (الخيارات من الأخطاء الشائعة!) */
interface McqSeed { text: string; options: string[]; answer: number; why: string }

function mcqSeeds(facts: KitFacts): McqSeed[] {
  const seeds: McqSeed[] = [];
  facts.dates.forEach((d, i) => {
    const wrongs = d.wrong.filter((w) => w !== d.year).slice(0, 3);
    if (wrongs.length < 2) return;
    const options = [d.year, ...wrongs];
    /* تدوير ثابت حتى لا يكون الصحيح دائمًا أولًا */
    const pos = i % options.length;
    const rotated = [...options.slice(pos), ...options.slice(0, pos)];
    seeds.push({
      text: `متى ${d.event.startsWith("مدة") ? "امتد" : "وقع"}: ${d.event}؟`,
      options: rotated,
      answer: rotated.indexOf(d.year),
      why: `الصحيح ${d.year}${wrongs[0] ? ` — انتبه: ${wrongs[0]} خطأ شائع` : ""}`,
    });
  });
  if (facts.definitions.length >= 2) {
    facts.definitions.slice(0, 2).forEach((d, i) => {
      const others = facts.definitions.filter((o) => o.term !== d.term).map((o) => o.text.slice(0, 45) + "…");
      if (others.length < 2) return;
      const options = [d.text.slice(0, 60), ...others.slice(0, 3)];
      const pos = (i + 1) % options.length;
      const rotated = [...options.slice(pos), ...options.slice(0, pos)];
      seeds.push({
        text: `أي النصوص يعبّر عن «${d.term}»؟`,
        options: rotated,
        answer: rotated.indexOf(options[0]!),
        why: `«${d.term}»: ${d.text.slice(0, 60)}`,
      });
    });
  }
  return seeds;
}

/** إكمال الفراغ: جملة المذكرة نفسها مع حجب المفهوم */
function fillSeeds(facts: KitFacts): { before: string; after: string; answer: string }[] {
  const out: { before: string; after: string; answer: string }[] = [];
  const sources = [
    ...facts.definitions.map((d) => `«${d.term}» يعني: ${d.text}`),
    ...facts.keyPoints,
  ];
  for (const sentence of sources) {
    if (out.length >= 5) break;
    const words = sentence.split(/\s+/);
    const conceptNorms = facts.concepts.map((c) => normalizeAr(c));
    for (let i = 0; i < words.length; i += 1) {
      const w = words[i]!.replace(/[«»:،؛.]/g, "");
      if (w.length < 4) continue;
      const wNorm = normalizeAr(w);
      if (!conceptNorms.some((c) => c === wNorm || (c.length >= 5 && wNorm === c))) continue;
      const before = words.slice(0, i).join(" ");
      const after = words.slice(i + 1).join(" ");
      if (before.length + after.length < 25) continue;
      if (out.some((f) => f.answer === w)) break;
      out.push({ before, after, answer: w });
      break;
    }
  }
  /* احتياط: تعريف معطى والمصطلح محجوب */
  if (out.length < 2) {
    for (const d of facts.definitions) {
      if (out.length >= 3) break;
      out.push({ before: `المفهوم الذي يعني: ${d.text.slice(0, 70)}`, after: "… هو:", answer: d.term });
    }
  }
  return out;
}

/** أصيب أم أخطئ: عبارات حقيقية وعبارات بالأخطاء الشائعة الموثقة */
function tfSeeds(facts: KitFacts): { text: string; answer: boolean; why: string }[] {
  const out: { text: string; answer: boolean; why: string }[] = [];
  facts.dates.forEach((d) => {
    if (out.length >= 4) return;
    if (!d.wrong[0]) return;
    /* عبارة صحيحة */
    out.push({
      text: `${d.event} — كان ذلك في ${d.year}.`,
      answer: true,
      why: `صحيح: ${d.year}.`,
    });
    /* عبارة خاطئة بالخطأ الشائع */
    out.push({
      text: `${d.event} — كان ذلك في ${d.wrong[0]}.`,
      answer: false,
      why: `خطأ شائع! الصحيح: ${d.year}.`,
    });
  });
  /* تعريفات متقاطعة: مصطلح مع تعريف مصطلح آخر */
  if (facts.definitions.length >= 2 && out.length < 3) {
    const [a, b] = facts.definitions;
    out.push({
      text: `«${a!.term}» ${b!.text.slice(0, 60)}…`,
      answer: false,
      why: `هذا تعريف «${b!.term}». أما «${a!.term}» فتعني: ${a!.text.slice(0, 60)}`,
    });
    out.push({
      text: `«${a!.term}» ${a!.text.slice(0, 60)}…`,
      answer: true,
      why: `صحيح.`,
    });
  }
  if (out.length === 0 && facts.keyPoints[0]) {
    out.push({ text: facts.keyPoints[0]!.slice(0, 90), answer: true, why: "ورد في مذكرة الدرس." });
  }
  return out.slice(0, 4);
}

/** شبكة الكلمات: تلميح = التعريف الحقيقي، الجواب = المصطلح */
function clueSeeds(facts: KitFacts): { clue: string; answer: string }[] {
  return facts.definitions
    .filter((d) => d.term.length >= 4 && d.term.length <= 16)
    .slice(0, 4)
    .map((d) => ({ clue: d.text.slice(0, 80), answer: d.term }));
}

/** مهمة الإنتاج: من وضعية BEM الرسمية أو من تعليمات المذكرة */
function productionTask(facts: KitFacts): string {
  if (facts.bem[0]) return facts.bem[0].instruction;
  if (facts.instructions.length > 1) return facts.instructions[facts.instructions.length - 1]!;
  const cs = facts.concepts.slice(0, 3).join("، ");
  return `اكتب فقرة من 5 إلى 7 أسطر تشرح فيها «${facts.topic}» موظفًا المفاهيم: ${cs}.`;
}

/* ═══════════════════════ ورقة العمل ═══════════════════════ */

function buildWorksheet(s: StrategyEntry, facts: KitFacts, lessonTitle: string): Worksheet {
  const L = lessonTitle;
  const counter = { n: 0 };
  const key: { label: string; answer: string }[] = [];
  const next = () => (counter.n += 1);

  const fill = (count = 5) =>
    fillSeeds(facts).slice(0, count).map((f) => {
      const n = next();
      key.push({ label: `${n}`, answer: f.answer });
      return { kind: "fill", n, ...f } as WorksheetItem;
    });
  const tf = (count = 4) =>
    tfSeeds(facts).slice(0, count).map((t) => {
      const n = next();
      key.push({ label: `${n}`, answer: t.answer ? "صح ✓" : `خطأ ✗ — ${t.why}` });
      return { kind: "tf", n, text: t.text, answer: t.answer, why: "" } as WorksheetItem;
    });
  const mcq = (count = 4) =>
    mcqSeeds(facts).slice(0, count).map((m) => {
      const n = next();
      key.push({ label: `${n}`, answer: `${["أ", "ب", "ج", "د"][m.answer]} — ${m.why}` });
      return { kind: "mcq", n, text: m.text, options: m.options, answer: m.answer } as WorksheetItem;
    });
  const match = (): WorksheetItem[] => {
    let left: string[] = [];
    let right: string[] = [];
    let mapping: string[] = [];
    if (facts.definitions.length >= 3) {
      const defs = facts.definitions.slice(0, 4);
      left = defs.map((d) => d.term);
      right = [...defs.map((d) => d.text.slice(0, 40) + "…")].reverse();
      /* العمود الثاني معكوس: مصطلح i يربط العنصر n-1-i */
      mapping = left.map((_, i) => right[right.length - 1 - i]!);
    } else if (facts.dates.length >= 3) {
      const ds = facts.dates.slice(0, 4);
      left = ds.map((d) => d.event.slice(0, 45));
      right = [...ds.map((d) => d.year)].reverse();
      mapping = left.map((_, i) => right[right.length - 1 - i]!);
    } else if (facts.concepts.length >= 3 && facts.keyPoints.length >= 3) {
      left = facts.concepts.slice(0, 4);
      right = facts.keyPoints.slice(0, 4).map((k) => k.slice(0, 40) + "…");
      mapping = [...right];
    } else {
      return [];
    }
    const n = next();
    key.push({
      label: `${n}`,
      answer: left.map((l, i) => `${l} ← ${mapping[i]}`).join(" | "),
    });
    return [{ kind: "match", n, left, right, answer: mapping }];
  };
  const question = (count = 2, prefix = "") =>
    facts.instructions.slice(0, count).map((inst) => {
      const n = next();
      return { kind: "question", n, text: `${prefix}${inst}`, lines: 2 } as WorksheetItem;
    });
  const openQuestion = (texts: string[], lines = 2) =>
    texts.map((t) => {
      const n = next();
      return { kind: "question", n, text: t, lines } as WorksheetItem;
    });
  const bank = (): WorksheetItem[] =>
    facts.concepts.length >= 3 ? [{ kind: "bank", words: facts.concepts.slice(0, 6) }] : [];
  const task = (text?: string) => {
    const n = next();
    return [{ kind: "task", n, text: text ?? productionTask(facts), lines: 4 } as WorksheetItem];
  };
  const clues = () =>
    clueSeeds(facts).map((c) => {
      const n = next();
      key.push({ label: `${n}`, answer: c.answer });
      return { kind: "clue", n, clue: c.clue, letters: c.answer.replace(/\s/g, "").length, answer: c.answer } as WorksheetItem;
    });

  const intro = `أنا أتعلم «${L}» باستعمال استراتيجية «${s.name}» — أعتمد على السندات وأعلل إجاباتي.`;

  /* ══ توزيع التمارين حسب الاستراتيجية ══ */
  let type: WorksheetType = "standard";
  let sections: WorksheetSection[] = [];
  let puzzle: CrosswordPuzzle | null = null;

  switch (s.id) {
    /* ═══ اللؤلؤ الثماني — أوراق عمل مخصصة ═══ */
    case "frayer": {
      type = "ideaWeb";
      const concept = facts.concepts[0] ?? L;
      sections = [
        { header: "① المفهوم المركزي", hint: `نموذج فراير حول «${concept}»`, items: [...bank(), { kind: "question", n: next(), text: `بعبارتي الخاصة (لا نسخ الكتاب): «${concept}» هو…`, lines: 2 } as WorksheetItem] },
        { header: "② الخصائص المميزة", hint: "من السند — ما يجعل المفهوم نفسه", items: [...tf(2), ...question(1, "خاصية أستخرجها: ")] },
        { header: "③ أمثلة", hint: "من الدرس ومن محيطي", items: [{ kind: "question", n: next(), text: `مثالان يصلحان لـ«${concept}» ولماذا:`, lines: 2 } as WorksheetItem] },
        { header: "④ لا أمثلة (الأهم!)", hint: "ما يشبه المفهوم وليس منه", items: [{ kind: "question", n: next(), text: `شيء يشبه «${concept}» لكنه ليس منه — والفرق هو:`, lines: 2 } as WorksheetItem, ...mcq(2)] },
        { header: "⑤ حكمي النهائي", items: task() },
      ];
      break;
    }
    case "information_gap": {
      type = "expertTable";
      sections = [
        { header: "① سندي (أ أو ب): أستخرج", hint: "ماذا عندي أنا تحديداً؟", items: [...question(2, ""), { kind: "question", n: next(), text: "أهم رقم/تاريخ/مصطلح في سندي:", lines: 1 } as WorksheetItem] },
        { header: "② أسئلتي لزميلي (قبل النظر!)", hint: "الورقة مقلوبة حتى أطرح سؤالاً", items: [{ kind: "question", n: next(), text: "ثلاثة أسئلة أسألها لزميلي لأكمل الصورة:", lines: 3 } as WorksheetItem] },
        { header: "③ جدول التركيب المشترك", hint: "سؤال ← جواب من السند الآخر", items: [...fill(4), ...question(1, "معطى أضافه زميلي: ")] },
        { header: "④ الصورة الكاملة", items: task() },
      ];
      break;
    }
    case "problem_tree": {
      type = "investigation";
      sections = [
        { header: "① الجذع: المشكلة بعبارة واحدة", items: [{ kind: "question", n: next(), text: `مشكلة «${L}» أصوغها بدقة:`, lines: 1 } as WorksheetItem] },
        { header: "② الجذور: لماذا؟ (3 على الأقل)", hint: "كل جذر بدليل من السند", items: [...tf(3), { kind: "question", n: next(), text: "الجذر الأعمق — الذي لو زال تغيرت المشكلة:", lines: 2 } as WorksheetItem] },
        { header: "③ الأفرع: ماذا ينتج؟", items: [...question(2, "أثر: ")] },
        { header: "④ قلب الشجرة: الحلول", hint: "كل فرع أثر ← بذرة حل", items: task() },
      ];
      break;
    }
    case "raft": {
      type = "characterCard";
      sections = [
        { header: "① تركيبة الكتابة", hint: "دور × جمهور × شكل × موضوع", items: [
          { kind: "question", n: next(), text: "دوري (من أنا؟):", lines: 1 } as WorksheetItem,
          { kind: "question", n: next(), text: "جمهوري (لمن أكتب؟):", lines: 1 } as WorksheetItem,
          { kind: "question", n: next(), text: "الشكل (رسالة/تقرير/مقال…):", lines: 1 } as WorksheetItem,
        ] },
        { header: "② معطيات الدرس التي سأوظفها", items: [...bank(), ...question(1, "معطى سأستشهد به: ")] },
        { header: "③ مسودتي (5 أسطر على الأقل)", items: task() },
        { header: "④ مراجعة زميلي: هل الدور مُقنع؟", items: [{ kind: "question", n: next(), text: "ملاحظة زميلي (ماذا يفتقد دوري؟):", lines: 1 } as WorksheetItem] },
      ];
      break;
    }
    case "five_whys": {
      type = "investigation";
      sections = [
        { header: "① الظاهرة", items: [{ kind: "question", n: next(), text: `أصوغ ظاهرة «${L}» بدقة (لا رأي):`, lines: 1 } as WorksheetItem] },
        { header: "② السلسلة: لماذا؟ × لماذا؟", hint: "كل جواب بدليل — ثم يصبح سؤالاً جديداً", items: [
          ...[1, 2, 3, 4, 5].map((i) => ({ kind: "question", n: next(), text: `لماذا ${i === 1 ? "(الأولى)" : `(${["ثانياً", "ثالثاً", "رابعاً", "خامساً"][i - 2]})`}؟ ← الجواب بدليل:`, lines: 2 }) as WorksheetItem),
        ] },
        { header: "③ السبب الجذري واختباره", items: [{ kind: "question", n: next(), text: "الجذر الذي وصلت إليه — هل يفسر ظواهر مشابهة؟ مثال:", lines: 2 } as WorksheetItem, ...tf(2)] },
      ];
      break;
    }
    case "take_one_give_one": {
      sections = [
        { header: "① خليتي الأولى (قبل الحركة)", items: [{ kind: "question", n: next(), text: "فكرتي/معطاي الذي سأهب:", lines: 1 } as WorksheetItem] },
        { header: "② في التنقل: خذ وأعط (4 لقاءات)", hint: "الفكرة المأخوذة + توقيع صاحبها", items: [1, 2, 3, 4].map((i) => ({ kind: "question", n: next(), text: `لقاء ${i}: أخذت… (التوقيع: …)`, lines: 1 }) as WorksheetItem) },
        { header: "③ بعد الجلوس: التركيب", items: [...question(1, "أغنى فكرة سمعتها ولماذا: "), ...task()] },
      ];
      break;
    }
    case "text_interrogation": {
      type = "investigation";
      sections = [
        { header: "① بطاقة هوية النص", hint: "النقد الخارجي", items: [
          { kind: "question", n: next(), text: "الطبيعة (نص/خريطة/إحصائية/صورة؟):", lines: 1 } as WorksheetItem,
          { kind: "question", n: next(), text: "المصدر والمؤلف (من خلفه؟):", lines: 1 } as WorksheetItem,
          { kind: "question", n: next(), text: "التاريخ والسياق (متى؟ في ظل ماذا؟):", lines: 1 } as WorksheetItem,
        ] },
        { header: "② الاستنطاق (النقد الداخلي)", hint: "ماذا يقول صراحة؟ وماذا يخفي؟", items: [...question(2, ""), ...mcq(2)] },
        { header: "③ المحاكمة", items: [{ kind: "question", n: next(), text: "هل النص محايد؟ الدليل من نصّه (اقتبس):", lines: 2 } as WorksheetItem, ...tf(2)] },
        { header: "④ الحكم النهائي", items: task() },
      ];
      break;
    }
    case "inside_outside": {
      sections = [
        { header: "① حجتي الأولى (قبل الدوران)", items: [{ kind: "question", n: next(), text: "أقوى حجة عندي حول السؤال المحوري:", lines: 2 } as WorksheetItem] },
        { header: "② في الدوران: وجوه جديدة", hint: "حجة مختلفة كل مرة — لا تكرار!", items: [1, 2, 3].map((i) => ({ kind: "question", n: next(), text: `الوجه ${i}: حجته هي… وردي عليه:`, lines: 1 }) as WorksheetItem) },
        { header: "③ الجولة الأخيرة: الحصيلة", items: [...question(1, "أقوى حجة سمعتها ومن قالها: "), ...task()] },
      ];
      break;
    }
    case "kwl": {
      sections = [
        { header: "① أعرف (قبل الدرس)", hint: "كل ما أظنه — صحيحاً كان أو خاطئاً", items: [{ kind: "question", n: next(), text: `ثلاثة أشياء أعرفها/أظنها عن «${L}»:`, lines: 3 } as WorksheetItem] },
        { header: "② أريد أن أعرف", items: [{ kind: "question", n: next(), text: "سؤالان أريد لهما جواباً اليوم:", lines: 2 } as WorksheetItem] },
        { header: "③ تحقق", items: [...tf(3), ...mcq(2)] },
        { header: "④ تعلمت (في الختام)", items: [{ kind: "question", n: next(), text: "ماذا تعلمت فعلاً؟ وما بقي بلا جواب؟", lines: 2 } as WorksheetItem, ...task()] },
      ];
      break;
    }
    case "pmi": {
      sections = [
        { header: "① الإيجابيات (لمن؟ بأي معيار؟)", items: [...question(2, "+ ")] },
        { header: "② السلبيات (على من؟ مؤقتة أم دائمة؟)", items: [...question(2, "− ")] },
        { header: "③ المثير (أسئلة لا أحكام)", items: [{ kind: "question", n: next(), text: "سؤالان يحتاجان معطيات أكثر قبل الحكم:", lines: 2 } as WorksheetItem] },
        { header: "④ ميزاني المعلل", hint: "أرجح كفة بدليل من الأعمدة", items: [...mcq(2), ...task()] },
      ];
      break;
    }
    case "jigsaw":
      type = "expertTable";
      sections = [
        {
          header: "① في مجموعة الخبراء: أستخرج",
          hint: "أدوّن أهم ما وجدته في سند خبرتي",
          items: [
            ...bank(),
            { kind: "question", n: next(), text: `سند خبرتي يطلب: ${facts.instructions[0] ?? `أستخرج معطيات عن «${L}»`}`, lines: 2 } as WorksheetItem,
            { kind: "question", n: next(), text: `أهم مصطلح في سندي ومعناه: ${facts.concepts.slice(0, 2).join("، ") || "……"}`, lines: 2 } as WorksheetItem,
          ],
        },
        {
          header: "② في مجموعتي الأصلية: أعلم زملائي",
          hint: "أشرح ما جمعته في دقيقة واحدة لكل معطى",
          items: question(2, ""),
        },
        {
          header: "③ خلاصة المجموعة بعد تركيب كل الخبرات",
          items: task(),
        },
        {
          header: "④ تحقق سريع قبل التسليم",
          hint: "إجابة واحدة باسم المجموعة — الخبير المعني بالسؤال يقود",
          items: [...tf(2), ...mcq(2)],
        },
      ];
      break;

    case "treasure_hunt":
      type = "treasureMap";
      sections = [
        {
          header: "📍 محطات الأدلة",
          hint: "أجب في كل محطة قبل الانتقال إلى التالية",
          items: [...mcq(3), ...tf(4)],
        },
        {
          header: "💎 سؤال الكنز — أربط كل الأدلة",
          items: task(),
        },
      ];
      break;

    case "domino":
      type = "dominoGrid";
      sections = [
        {
          header: "🁣 أرتب الدومينو: المصطلح ← تعريفه",
          hint: "أصل كل بطاقة بما يناسبها من العمود المقابل",
          items: [...match(), ...fill(5), ...tf(2)],
        },
        {
          header: "أبني دومينو جديد: مصطلح ← تعريف من عندي",
          items: [
            { kind: "question", n: next(), text: `أصوغ بطاقة دومينو جديدة عن «${L}» (مصطلح + تعريف)`, lines: 2 } as WorksheetItem,
          ],
        },
      ];
      break;

    case "crossword": {
      type = "crossword";
      /* الشبكة المتشابكة الحقيقية إن أمكن — وإلا مربعات الحروف */
      puzzle = buildCrossword(facts);
      if (puzzle) {
        for (const e of puzzle.entries) {
          key.push({ label: `${e.dir === "across" ? "أفقي" : "عمودي"} ${e.num}`, answer: e.answer });
        }
        sections = [
          {
            header: "🔤 الشبكة المتقاطعة — املأ الحروف وفق الأرقام",
            hint: "الأفقي يُقرأ من اليمين إلى اليسار · العمودي من الأعلى إلى الأسفل",
            items: [...bank(), ...fill(2)],
          },
          {
            header: "أستعمل الشبكة: جملة مفيدة",
            items: [
              { kind: "question", n: next(), text: `أوظف مفهومين من الشبكة في جملتين مفيدتين عن «${L}»`, lines: 2 } as WorksheetItem,
            ],
          },
        ];
      } else {
        sections = [
          {
            header: "🔤 شبكة المفاهيم — أكتب الحروف في المربعات",
            hint: "كل تلميح يقود إلى مفهوم من الدرس",
            items: clueSeeds(facts).length >= 2
              ? [...clues(), ...bank()]
              : [...clues(), ...bank(), ...tf(2), ...fill(2)],
          },
          {
            header: "أستعمل الشبكة: جملة مفيدة",
            items: [
              { kind: "question", n: next(), text: `أوظف مفهومين من الشبكة في جملتين مفيدتين عن «${L}»`, lines: 2 } as WorksheetItem,
            ],
          },
        ];
      }
      break;
    }

    case "millionaire":
    case "ladder":
      type = "quizSheet";
      sections = [
        {
          header: "⭐ الأسئلة المتدرجة — علل اختيارك",
          hint: "من الأسهل إلى الأصعب: معرفة ← فهم ← تحليل",
          items:
            mcqSeeds(facts).length >= 2
              ? mcq(4)
              : [...openQuestion(provocations(facts).slice(0, 2), 1), ...fill(2)],
        },
        {
          header: "سؤال القمة",
          items: [...tf(2), ...task()],
        },
      ];
      break;

    case "exit_ticket":
      type = "exitTicket";
      sections = [
        {
          header: "🎟️ قبل أن أغادر القسم",
          items: [
            ...openQuestion([`أهم فكرة فهمتها اليوم عن «${L}»:`], 2),
            { kind: "question", n: next(), text: `أتحقق من نفسي: هل أستطيع تعريف «${facts.concepts.slice(0, 2).join("» و«") || L}»؟`, lines: 2 } as WorksheetItem,
            ...openQuestion(["ما الذي بقي غامضًا وأريد توضيحه في الحصة القادمة:"], 1),
          ],
        },
        {
          header: "تحدٍّ سريع (اختياري)",
          items: [...tf(2)],
        },
      ];
      break;

    case "role_play":
    case "simulation":
    case "hot_seat":
    case "historical_interview":
      type = "characterCard";
      sections = [
        {
          header: "🎭 بطاقة شخصيتي",
          hint: "أملأها قبل بدء التمثيل — بدليل من السند",
          items: [
            { kind: "question", n: next(), text: `اسم شخصيتي/دوري في وضعية «${L}»، وموقفي منها:`, lines: 1 } as WorksheetItem,
            { kind: "question", n: next(), text: facts.sourceExcerpt ? `السند الذي أحتج به (من الوضعية): ${facts.sourceExcerpt.slice(0, 120)}` : `أهم حجتي وأستدل بمعطى من الدرس (${facts.concepts.slice(0, 2).join("، ") || L}):`, lines: 2 } as WorksheetItem,
          ],
        },
        {
          header: "أراجع أدائي",
          items: [
            { kind: "question", n: next(), text: "أقوى حجة سمعتها اليوم (من زملائي) ولماذا أقنعتني:", lines: 2 } as WorksheetItem,
            ...tf(2),
          ],
        },
      ];
      break;

    case "brainstorming":
    case "think_pair_share":
    case "silent_wall":
    case "fishbowl":
    case "talking_stick":
      type = "ideaWeb";
      sections = [
        {
          header: "💭 فكرتي الفردية (بسرعة ودون تردد)",
          items: openQuestion(provocations(facts).slice(0, 2), 2),
        },
        {
          header: "🤝 بعد النقاش مع زميلي",
          hint: "ما الجديد الذي أضافه؟",
          items: [
            { kind: "question", n: next(), text: "أفكار زميلي التي لم تخطر لي:", lines: 2 } as WorksheetItem,
          ],
        },
        {
          header: "🏆 خلاصة القسم",
          items: [...tf(2), ...fill(2)],
        },
      ];
      break;

    case "case_study":
    case "problem_solving":
      type = "investigation";
      sections = [
        {
          header: "🔍 المشكلة (من الوضعية-المشكلة)",
          items: [
            { kind: "question", n: next(), text: facts.sourceExcerpt ? facts.sourceExcerpt.slice(0, 180) : provocations(facts)[0]!, lines: 1 } as WorksheetItem,
            { kind: "question", n: next(), text: "صياغتي للمشكلة في سؤال واضح:", lines: 1 } as WorksheetItem,
          ],
        },
        {
          header: "فرضياتي (قبل النظر في الأدلة)",
          items: [
            { kind: "question", n: next(), text: "أتوقع أن… (فرضيتان معللتان)", lines: 2 } as WorksheetItem,
          ],
        },
        {
          header: "الأدلة من السندات",
          items: [...bank(), ...mcq(3)],
        },
        {
          header: "الاستنتاج المدعوم بالأدلة",
          items: task(),
        },
      ];
      break;

    case "stations":
    case "knowledge_journey":
      type = "standard";
      sections = [
        {
          header: "🎫 محطة 1: أقرأ وأستخرج",
          items: [...bank(), ...question(1, "")],
        },
        {
          header: "🎫 محطة 2: أفهم وأحلل",
          items: [...tf(2), ...fill(2)],
        },
        {
          header: "🎫 محطة 3: أركب وأنتج",
          items: task(),
        },
      ];
      break;

    default:
      if (s.family === "استقصائية") {
        type = "investigation";
        sections = [
          { header: "المشكلة", items: openQuestion([provocations(facts)[0]!], 1) },
          { header: "فرضياتي", items: [{ kind: "question", n: next(), text: "أتوقع أن… (فرضيتان):", lines: 2 } as WorksheetItem] },
          { header: "الأدلة", items: [...mcq(3), ...tf(2)] },
          { header: "الاستنتاج", items: task() },
        ];
      } else {
        type = "standard";
        sections = [
          { header: "① أثري معجمي", hint: "رصيد مفاهيم اليوم", items: [...bank(), ...clues().slice(0, 2)] },
          { header: "② أفهم وأتحقق", items: [...tf(4), ...fill(5)] },
          { header: "③ أعالج السندات", items: question(2, "") },
          { header: "④ أنتج", items: task() },
        ];
      }
      break;
  }

  /* شبكة أمان: أي ورقة عمل تحمل 3 تمارين على الأقل (بأسئلة الوضعية الحقيقية) */
  const totalItems = sections.reduce((n, s) => n + s.items.length, 0);
  if (totalItems < 3) {
    sections.push({
      header: "📌 أسئلة الوضعية — من مذكرة الدرس",
      items: [
        ...openQuestion(provocations(facts).slice(0, 2), 2),
        { kind: "task", n: next(), text: productionTask(facts), lines: 3 } as WorksheetItem,
      ],
    });
  }

  return { title: `ورقة عمل — ${L}`, type, intro, sections, answerKey: key, puzzle };
}

/* ═══════════════════════ بطاقات المتعلمين ═══════════════════════ */

function cardsFor(s: StrategyEntry, facts: KitFacts, lessonTitle: string): StudentCard[] {
  const L = lessonTitle;
  const { doc, expert } = subjectFlavor(facts);
  const qs = provocations(facts);
  const inst = facts.instructions;
  const kp = facts.keyPoints;
  const defs = facts.definitions;
  const dates = facts.dates;
  const concepts = facts.concepts;
  const mk = (header: string, tag: string, body: string[], mission: string, check: string, shape: CardShape): StudentCard =>
    ({ header, tag, body, mission, check, shape });

  switch (s.id) {
    /* ═══ اللؤلؤ الثماني — بطاقات مخصصة ═══ */
    case "frayer": {
      const concept = concepts[0] ?? L;
      return [
        mk("📐 ربع التعريف", "فراير", [`${concept} — بعبارتي الخاصة:`, inst[0] ?? `أعتمد على ${doc} في صياغة تعريفي.`], "تعريف أفهمه أصغر زميل في القسم.", "لا نسخ حرفي", "hexagon"),
        mk("🔍 ربع الخصائص", "فراير", [`ما يميز «${concept}» تحديداً:`, kp[0] ? `معطى أبدأ منه: ${kp[0].slice(0, 70)}` : concepts.slice(1, 3).join("، ") || "أستخرج من السند"], "ثلاث خصائص لا تنتمي لغيره.", "دليل من السند", "hexagon"),
        mk("✅ ربع الأمثلة", "فراير", [`أمثلة تصلح لـ«${concept}»:`, dates[0] ? `مثال جاهز: ${dates[0].event} (${dates[0].year})` : "من الدرس ومن محيطي"], "مثالان مع التعليل.", "تعليل لا تخمين", "hexagon"),
        mk("🚫 ربع لا الأمثلة (الأهم)", "فراير", ["ما يشبه المفهوم وليس منه:", defs[0] ? `حذار الخلط مع: ${defs[0].term}` : "فكّر في المشابهات"], "زوج يشبه المفهوم + الفرق.", "الفرق صريح", "hexagon"),
      ];
    }
    case "information_gap": {
      return [
        mk("🅰 سند أ", "أملك نصف المعطيات", [`نصفك يتناول: ${concepts.slice(0, 2).join("، ") || L}.`, "لا تُظهر ورقتك مهما كان!", inst[0] ?? `سندي من ${doc}.`], "أسأل زميلي بالسؤال قبل أن أعرض معلوماتي.", "سؤال ثم جواب", "puzzle"),
        mk("🅱 سند ب", "أملك النصف الآخر", [`نصفك المختلف: ${concepts.slice(2, 4).join("، ") || "المعطيات المكمّلة"}.`, "ما ينقصك موجود عندي — والعكس صحيح.", kp[0] ? `معطى عندي: ${kp[0].slice(0, 70)}` : ""].filter(Boolean), "أكمل جدول التركيب مع زميلي دون قراءة صمّاء.", "جدول كامل موقّع", "puzzle"),
        mk("🔗 المركِّب", "الثنائي", ["اجمعوا الصورة كاملة في جدول واحد.", qs[0] ? `السؤال الجواب عنه: ${qs[0]}` : `ماذا نستنتج عن «${L}»؟`], "خطاطة تركيب يفهمها الغائب عن الحصة.", "كل المعطيات موجودة", "puzzle"),
      ];
    }
    case "text_interrogation": {
      return [
        mk("🕵️ الناقد الخارجي", "هوية النص", ["أسائل المصدر: من كتبه؟ متى؟ لمن؟", dates[0] ? `إطار زمني للوثيقة: ${dates[0].year}` : "أثبّت التاريخ والسياق."], "بطاقة هوية كاملة للنص.", "لا تخمين في الهوية", "scroll"),
        mk("⚖️ الناقد الداخلي", "المضمون", ["ماذا يقول النص صراحة؟ وماذا يتجاهل؟", kp[0] ? `معطى للتحقق: ${kp[0].slice(0, 70)}` : inst[0] ?? `أقارن بما أعرفه عن ${L}.`], "اقتباس حرفي + حكم معلل.", "اقتبس قبل أن تحكم", "scroll"),
        mk("👨‍⚖️ القاضي", "الحكم النهائي", ["ماذا أخذنا من النص وماذا رفضنا؟", qs[0] ? `القضية: ${qs[0]}` : `ماذا يضيف النص لفهم «${L}»؟`], "حكم نهائي معلل أمام القسم.", "دليل + سبب", "scroll"),
      ];
    }
    case "raft": {
      return [
        mk("🎭 بطاقة الدور", "من أنا؟", [concepts.length > 0 ? `أدوار ممكنة من الدرس: ${concepts.slice(0, 3).join("، ")}` : `اختر دورك في وضعية «${L}».`], "أفكر وأكتب بلسان دوري لا بلساني.", "اتساق مع الدور", "mask"),
        mk("📮 بطاقة الجمهور والشكل", "لمن وبأي شكل؟", ["رسالة؟ تقرير؟ بلاغ؟ خطاب؟", "الجمهور يحدد اللغة: طفل/وزير/رأي عام."], "اختر جمهوراً وشكلاً واجعلهما متناسقين.", "لغة موافقة للجمهور", "mask"),
        mk("📜 بطاقة الإنتاج", "اكتب!", [inst[0] ?? `أوظف معطيات «${L}» في نصي.`, dates[0] ? `معطى أدعم به نصي: ${dates[0].event} — ${dates[0].year}` : "معطى واحد على الأقل من الدرس."], "5 أسطر بلسان الدور، ثم مراجعة زميل.", "معطى حقيقي موظف", "mask"),
      ];
    }
    case "five_whys": {
      return [
        mk("🪜 محقق لماذا", "السلسلة", [`ابدأ من: ${qs[0] ?? `لماذا «${L}»؟`}`, "كل جواب بدليل — ثم يصبح سؤالاً."], "أنزل خمس درجات حتى السبب الجذري.", "دليل في كل درجة", "ladder"),
        mk("🧪 فاحص الجذر", "الاختبار", ["السبب الجذري: الذي لو زال لتغيرت الظاهرة.", kp[0] ? `مرشح للفحص: ${kp[0].slice(0, 70)}` : ""].filter(Boolean), "اختبر جذرك على ظاهرة مشابهة.", "يفسر حالات أخرى", "ladder"),
      ];
    }
    /* ═══ تعاونية ═══ */
    case "jigsaw": {
      const expertFocus = concepts.length >= 3 ? concepts : [L, `${L} — المعطى الأول`, `${L} — المعطى الثاني`];
      return expertFocus.slice(0, 3).map((c, i) =>
        mk(
          `🧩 خبير ${doc} ${i + 1}`,
          "مجموعة الخبراء",
          [
            `سندك يتناول: «${c}».`,
            inst[i] ? `مهمتك من المذكرة: ${inst[i]}` : `استخرج كل ما يتصل بـ«${c}» من السند.`,
            kp[i] ? `معطى تبدأ منه: ${kp[i]!.slice(0, 70)}` : "",
          ].filter(Boolean),
          `كن قادرًا على تعليم زملائك «${c}» في دقيقة واحدة.`,
          "شرح واضح + مثال من السند",
          "puzzle",
        ),
      ).concat([
        mk(
          "🧩 المركِّب",
          "المجموعة الأصلية",
          [
            `اجمع معطيات الخبراء الثلاثة في خطاطة واحدة عن «${L}».`,
            `لا تنسَ: ${concepts.slice(0, 3).join("، ") || "المفاهيم الأساسية"}.`,
          ],
          "خطاطة تجيب عن سؤال الوضعية وتُدافع عنها أمام القسم.",
          "كل معطى له صاحبه",
          "puzzle",
        ),
      ]);
    }

    case "cooperative_learning":
    case "numbered_heads": {
      const roles = [
        { h: "🎯 المنسِّق", m: `توزعوا المهام حول «${L}» وتأكدوا أن كل عضو يتقن جزأه.` },
        { h: "📝 المقرر", m: `دوّنوا النتائج بصياغة سليمة — ستُقرأ على القسم.` },
        { h: "⏱ حارس الوقت", m: "التزموا بزمن كل خطوة المعلن على السبورة." },
        { h: "🎤 العارض", m: "اعرضوا الخلاصة في دقيقة: توصلنا إلى…" },
      ];
      const subTasks = inst.length > 0 ? inst : [`معالجة معطيات «${L}»`];
      return roles.map((r, i) =>
        mk(
          r.h,
          `دور ${i + 1}`,
          [
            subTasks[i % subTasks.length] ? `مهمة مجموعتكم: ${subTasks[i % subTasks.length]}` : "",
            concepts[i] ? `انتبهوا لاستعمال: «${concepts[i]}»` : "",
          ].filter(Boolean),
          r.m,
          "نجاح المجموعة نجاحي",
          "hexagon",
        ),
      ).concat(
        (s.id === "numbered_heads" ? ["1️⃣", "2️⃣", "3️⃣", "4️⃣"] : []).map((num, i) =>
          mk(
            `${num} الرقم ${i + 1}`,
            "جاهزية",
            [
              `قد يُسأل رقمك باسم المجموعة عن «${L}».`,
              qs[i % qs.length] ? `استعد لسؤال مثل: ${qs[i % qs.length]}` : "",
            ].filter(Boolean),
            "مجموعتك سندك — تأكد أنك فهمت كل النتائج.",
            "أجيب باسم الجميع",
            "circle",
          ),
        ),
      );
    }

    case "peer_teaching":
      return [
        mk("🎓 المعلّم القارين", "دور 1", [
          `تشرح لزميلك: ${concepts.slice(0, 2).join("، ") || L} بالاعتماد على ${doc}.`,
          defs[0] ? `ابدأ بتعريف: «${defs[0].term}» — ${defs[0].text.slice(0, 60)}` : "",
        ].filter(Boolean), "لا تعطه الجواب جاهزًا — أوصله إليه بسؤالين.", "سؤالان قبل الجواب", "hexagon"),
        mk("🌱 المتعلم", "دور 2", [
          qs[0] ? `استعد لسؤال مثل: ${qs[0]}` : `اسأل حتى تفهم «${L}».`,
        ], "ثم حل وحدك ليتأكد زميلك أنك فهمت.", "السؤال نصف الفهم", "hexagon"),
      ];

    /* ═══ استقصائية ═══ */
    case "case_study":
    case "problem_solving": {
      const cards: StudentCard[] = [
        mk("🔍 ملف القضية", "الوضعية", [
          facts.sourceExcerpt ? facts.sourceExcerpt.slice(0, 160) : `القضية: ${qs[0]}`,
          inst[0] ? `المطلوب: ${inst[0]}` : "",
        ].filter(Boolean), "حدد المشكلة في سؤال واحد قبل فتح الأدلة.", "سؤال واحد واضح", "default"),
      ];
      const evidences = (kp.length > 0 ? kp : concepts).slice(0, 3);
      evidences.forEach((e, i) =>
        cards.push(
          mk(
            `🗂 الدليل ${i + 1}`,
            "سند",
            [`من ${doc}: ${e.length > 90 ? e.slice(0, 90) + "…" : e}`],
            "هل يدعم هذا الدليل فرضيتك أم ينقضها؟ علل.",
            "دليل + تعليل",
            "default",
          ),
        ),
      );
      cards.push(
        mk("⚖️ الحكم", "استنتاج", [
          dates[0] ? `تذكر: ${dates[0].event} (${dates[0].year})` : `وظف: ${concepts.slice(0, 3).join("، ") || L}`,
        ], "اكتب استنتاجك مدعومًا بأدلة مرقمة.", "الحجة قبل الرأي", "default"),
      );
      return cards;
    }

    /* ═══ حوارية ═══ */
    case "brainstorming":
    case "think_pair_share":
      return qs.slice(0, 3).map((q, i) =>
        mk(
          `💡 بطاقة إثارة ${i + 1}`,
          "عصف ذهني",
          [
            q,
            concepts[i] ? `تلميح — فكر في: «${concepts[i]}»` : "",
            dates[i] ? `تلميح — المعطى: ${dates[i].event} (${dates[i].year})` : "",
          ].filter(Boolean),
          "اقترح إجابة أولية ثم حسّنها بعد سماع زملائك.",
          "كل فكرة مرحب بها",
          i % 2 === 0 ? "hexagon" : "default",
        ),
      );

    case "silent_wall":
    case "snowball":
      return [
        mk("📝 ورقتي الصامتة", "فكرة فردية", [
          qs[0] ?? `أهم فكرة عن «${L}»`,
          "اكتب فكرة واحدة دقيقة — بلا اسم.",
        ], "فكرتك ستُصنف مع أفكار القسم كله.", "فكرة + كلمة مفتاحية", "snowflake"),
        mk("📋 المصنِّف", "دور القسم", [
          `صنف الأفكار في خانات مثل: ${concepts.slice(0, 3).join(" / ") || "مرتبطة / مضافة / مبتكرة"}.`,
        ], "سمِّ كل خانة بعنوان يعبّر عنها.", "نقيّم لا نحكم", "snowflake"),
      ];

    case "fishbowl":
      return [
        mk("🐟 المتناقش", "داخل الدائرة", [
          qs[0] ?? `ناقش: ${L}`,
          `استشهد بـ${doc} في كل تدخل.`,
        ], "حجتك من السند لا من الرأي فقط.", "دليل + تعليل", "default"),
        mk("🔍 المراقب", "خارج الدائرة", [
          "دوّن: من أقنعك؟ بأي حجة؟",
          concepts.length > 0 ? `تابع استعمال المفاهيم: ${concepts.slice(0, 3).join("، ")}` : "",
        ].filter(Boolean), "ملاحظتك تُقرأ في التحليل النهائي.", "أصف ولا أحكم", "default"),
      ];

    case "talking_stick":
      return [
        mk("🪶 المتحدث", "صاحب العصا", [
          `تحدث عن: ${qs[0] ?? L}`,
          kp[0] ? `معطى يعينك: ${kp[0].slice(0, 70)}` : "",
        ].filter(Boolean), "دقيقة واحدة بتمهّل وترتيب.", "فكرة → دليل → خلاصة", "hexagon"),
        mk("👂 المنصت", "البقية", [
          "سجل فكرة المتحدث بكلماتك أنت.",
          concepts.length > 1 ? `هل وظف «${concepts[1]}» توظيفًا سليمًا؟` : "",
        ].filter(Boolean), "قد تُسأل عن فكرته.", "الإنصات نصف الحوار", "hexagon"),
      ];

    /* ═══ تعبيرية / لعب أدوار ═══ */
    case "role_play":
    case "simulation": {
      const roleCards: StudentCard[] = [];
      const figures = groundedFigures(facts).slice(0, 2);
      if (figures.length > 0) {
        figures.forEach((f, i) =>
          roleCards.push(
            mk(`🎭 أنت: ${f}`, `دور ${i + 1}`, [
              `تعيش وضعية «${L}» من موقعك.`,
              kp[i] ? `معطى تعرفه: ${kp[i].slice(0, 70)}` : dates[i] ? `تذكر جيدًا: ${dates[i].event} (${dates[i].year})` : "",
              inst[i] ? `مهمتك تدافع عنها: ${inst[i]}` : "",
            ].filter(Boolean), "ادافع عن موقفك بأدلة من السندات — وابقَ في الدور.", "حجة + التزام الدور", "mask"),
          ),
        );
      } else {
        const roles = [
          { name: expert, stance: kp[0] ?? `تعرف معطيات «${L}» جيدًا` },
          { name: facts.subjectKey === "civics" ? "المواطن المعني" : "صاحب الرأي المخالف", stance: kp[1] ?? `تنظر إلى «${L}» من زاوية أخرى` },
        ];
        roles.forEach((r, i) =>
          roleCards.push(
            mk(`🎭 أنت: ${r.name}`, `دور ${i + 1}`, [
              `${r.stance.length > 80 ? r.stance.slice(0, 80) + "…" : r.stance}.`,
              inst[i] ? `مهمة الحصة: ${inst[i]}` : "",
            ].filter(Boolean), "ادافع عن موقفك بأدلة — ثم لخّص ما تغيّر في رأيك.", "حجة + احترام", "mask"),
          ),
        );
      }
      roleCards.push(
        mk("👀 الملاحِظ", "خارج التمثيل", [
          "دوّن: من أقنعك؟ بأي دليل؟",
          concepts.length > 0 ? `تابع حضور المفاهيم: ${concepts.slice(0, 3).join("، ")}` : "",
        ].filter(Boolean), "ملاحظتك تفتح مرحلة التحليل.", "أصف الأدلة", "mask"),
      );
      return roleCards;
    }

    case "hot_seat":
    case "historical_interview": {
      const character = groundedFigures(facts)[0] ?? (facts.subjectKey === "history" ? "شاهد على العصر" : expert);
      return [
        mk(`🔥 الشخصية: ${character}`, "على الكرسي", [
          `أنت في قلب وضعية «${L}».`,
          `أسرارك الثلاثة (استعملها في أجوبتك):`,
          ...[kp[0], dates[0] ? `${dates[0].event} — ${dates[0].year}` : kp[1], defs[0] ? `تعرف «${defs[0].term}» جيدًا` : kp[2]]
            .filter(Boolean)
            .map((x) => `• ${typeof x === "string" ? x.slice(0, 70) : x}`),
        ], "أجب عن أسئلة الصحفيين من واقع دورك — لا تخرج عنه.", "ابقَ في الدور", "mask"),
        mk("🎤 الصحفي", "أسئلة القسم", [
          `جهّز 3 أسئلة ذكية عن «${L}».`,
          qs[0] ? `ابدأ بـ: ${qs[0]}` : "",
          dates[1] ? `اسأل عن: ${dates[1].event}؟` : "",
        ].filter(Boolean), "اسأل عمّا لا تعرف إجابته من الدرس.", "سؤال + تعليل", "mask"),
      ];
    }

    case "classroom_trial":
      return [
        mk("⚖️ القاضي", "إدارة الجلسة", [
          `القضية المطروحة: ${qs[0] ?? L}`,
          "افتح الجلسة، امنح الطرفين نفس الزمن، وعلّق الحكم في النهاية.",
        ], "العدل أساس الحكم — استمع للطرفين.", "حياد تام", "mask"),
        mk("🛡️ محامي الدفاع", "فريق 1", [
          `دافع عن موقفك في «${L}».`,
          kp[0] ? `حجتك الأولى: ${kp[0].slice(0, 80)}` : "",
          dates[0] ? `معطى تاريخي: ${dates[0].event} (${dates[0].year})` : "",
        ].filter(Boolean), "مرافعة من دليلين على الأقل.", "الحجة تنقذ موكلك", "mask"),
        mk("⚖️ النيابة العامة", "فريق 2", [
          `أثبت نقيض الموقف في «${L}».`,
          kp[1] ? `حجتك الأولى: ${kp[1].slice(0, 80)}` : "",
          dates[1] ? `معطى تاريخي: ${dates[1].event} (${dates[1].year})` : "",
        ].filter(Boolean), "مرافعة مضادة بأدلة موثقة.", "الدليل قبل الرأي", "mask"),
        mk("👥 هيئة المحلفين", "القسم", [
          "دوّنوا أدلة كل فريق، ثم صوّتوا بالنتيجة.",
          concepts.length > 0 ? `معيار الحكم: توظيف سليم لـ${concepts.slice(0, 3).join("، ")}` : "",
        ].filter(Boolean), "الحكم يعلل كتابة.", "قرار + تعليل", "mask"),
      ];

    case "readers_theater":
      return [
        mk("📖 الراوي", "صوت القصة", [
          facts.sourceExcerpt ? `اقرأ بتعبيـر: ${facts.sourceExcerpt.slice(0, 110)}…` : `اقرأ نص وضعية «${L}» بتعبيـر.`,
        ], "صوتك يحكي المعنى — تمهّل عند المعطيات المهمة.", "نطق + تعبير", "default"),
        mk("👂 المستمع", "القسم", [
          "ماذا أضاف الصوت إلى النص؟",
          concepts.length > 0 ? `تابع: هل ظهرت المفاهيم (${concepts.slice(0, 3).join("، ")}) في القراءة؟` : "",
        ].filter(Boolean), "استنتاجك يُكتب على السبورة.", "استنتاج مسموع", "default"),
      ];

    case "classroom_museum":
      return concepts.slice(0, 3).map((c, i) =>
        mk(
          `🏛 جناح ${i + 1}: ${c}`,
          "مرشدو الجناح",
          [
            `قدّموا لزواركم «${c}».`,
            defs.find((d) => d.term.includes(c.replace(/^ال/, "")) || c.includes(d.term))?.text
              ? `معطى جاهز: ${defs.find((d) => d.term.includes(c.replace(/^ال/, "")) || c.includes(d.term))!.text.slice(0, 70)}`
              : kp[i]
                ? `معطى من المذكرة: ${kp[i]!.slice(0, 70)}`
                : "",
          ].filter(Boolean),
          "كل زائر يجب أن يفهم جناحكم في دقيقتين.",
          "عرض + سؤال للزوار",
          "default",
        ),
      ).concat([
        mk("🚶 الزائر", "بطاقة تجوال", [
          "زور كل الأجنحة ودوّن: أعجبني… تعلمت… أتساءل عن…",
        ], "اطرح سؤالًا واحدًا على كل جناح.", "سؤال في كل جناح", "ticket"),
      ]);

    case "storytelling":
      return [
        mk("📖 الراوي", "يحكي لا يقرأ", [
          `احكِ قصة «${L}» ببطولة: ${groundedFigures(facts)[0] ?? "أهل المنطقة"}${groundedFigures(facts)[1] ? ` و${groundedFigures(facts)[1]}` : ""}.`,
          dates[0] ? `أحداثك تبدأ من: ${dates[0].event} (${dates[0].year})` : "",
          `أماكن الحكاية: ${facts.places.slice(0, 2).join("، ") || "من موقع الوضعية"}.`,
        ], "قصة من 5 جمل تحمل معطى درسًا واحدًا على الأقل.", "قصة + معطى", "scroll"),
        mk("💭 المستمع", "يستخلص", [
          "ما المفهوم الذي تحمله القصة؟",
          concepts[0] ? `هل ظهر «${concepts[0]}» في الحكاية؟` : "",
        ].filter(Boolean), "كل قصة تخفي درسًا — اكتشفه.", "استخلص المفهوم", "scroll"),
      ];

    case "mini_project":
      return [
        mk("🏗️ بطاقة المشروع", "المهمة الكبرى", [
          `مشروعكم: ${facts.bem[0] ? facts.bem[0].instruction : productionTask(facts).slice(0, 110)}`,
          facts.bem[0] ? `(وضعية رسمية من BEM دورة ${facts.bem[0].year})` : "",
        ].filter(Boolean), "قسموا العمل: بحث → تحضير → عرض في 3 دقائق.", "خطة قبل التنفيذ", "scroll"),
        mk("🎨 المنفذون", "أدوار الفريق", [
          `الباحث عن المعطيات (${doc})، المصمم، العارض.`,
          concepts.length > 0 ? `المشروع يجب أن يوظف: ${concepts.slice(0, 3).join("، ")}` : "",
        ].filter(Boolean), "كل دور له سقف زمني.", "اسم على كل جزء", "hexagon"),
        mk("🎤 معيار العرض", "التقويم", [
          "وضوح الفكرة (2ن) · دقة المعطيات (2ن) · توظيف المفاهيم (2ن) · الإقناع (2ن).",
        ], "تدربوا مرتين قبل العرض.", "عرض = فكرة ثم تفاصيل", "ticket"),
      ];

    /* ═══ لعبية ═══ */
    case "treasure_hunt": {
      const clues = (kp.length >= 3 ? kp : [...defs.map((d) => `${d.term}: ${d.text}`), ...concepts]).slice(0, 3);
      const cards = clues.map((c, i) =>
        mk(
          `🗺 الدليل ${i + 1}`,
          "محطة مخفية",
          [
            `ابحث في ${doc} عن: ${c.length > 80 ? c.slice(0, 80) + "…" : c}`,
            "خذه لمجموعتك — ولا تكشف مكانه!",
          ],
          "الدليل وحده لا يكفي — اجمعها كلها.",
          "معطى + مكانه",
          "scroll",
        ),
      );
      cards.push(
        mk("💎 سؤال الكنز", "التركيب النهائي", [
          qs[0] ?? `ما الجواب الكامل عن «${L}»؟`,
          `اربطوا الأدلة الثلاثة: ${concepts.slice(0, 3).join("، ") || "المعطيات"}.`,
        ], "أدق تركيب للأدلة يفوز بالكنز.", "كل دليل موظف", "scroll"),
      );
      return cards;
    }

    case "stations":
      return [
        mk("🔵 المحطة 1: القراءة", doc, [
          inst[0] ? `مهمة المحطة: ${inst[0]}` : `اقرأوا ${doc} عن «${L}» واستخرجوا المعطيات.`,
        ], "سجلوا في جواز السفر معطى واحدًا على الأقل.", "معطى + مصدره", "station"),
        mk("🟢 المحطة 2: التحليل", "جدول/مبيان", [
          inst[1] ? `مهمة المحطة: ${inst[1]}` : kp[0] ? `حللوا: ${kp[0].slice(0, 70)}` : `اربطوا المعطيات بالمطلوب.`,
          dates[0] ? `تحققوا: ${dates[0].event} — ${dates[0].year}` : "",
        ].filter(Boolean), "ماذا يعني المعطى؟ ولماذا ورد هنا؟", "تفسير لا نقل", "station"),
        mk("🟠 المحطة 3: التركيب", "إنتاج", [
          inst[2] ? `مهمة المحطة: ${inst[2]}` : `اجمعوا خلاصة «${L}» في سطرين.`,
        ], "جوازكم يُسلَّم عند آخر محطة.", "خلاصة موقعة", "station"),
        mk("🎫 جواز السفر", "وثيقة المجموعة", [
          "في كل محطة: المعطى + معناه + سؤال لم يُجب بعد.",
        ], "الجواز الكامل = مشاركة كاملة.", "ثلاثة أختام", "ticket"),
      ];

    case "domino": {
      const pairs = defs.length >= 2 ? defs : concepts.slice(0, 3).map((c) => ({ term: c, text: kp[0] ?? `مفهوم من «${L}»` }));
      return pairs.slice(0, 3).map((p, i) =>
        mk(
          `🁣 دومينو ${i + 1}`,
          i === 0 ? "البداية" : "سلسلة",
          [
            `الوجه الأول: «${p.term}»`,
            `الوجه الثاني: ${p.text.slice(0, 60)}…`,
          ],
          "ابحث عن البطاقة التي يكملها هذا الوجه — السلسلة تقفل الدائرة.",
          "ربط سليم = سلسلة أطول",
          "domino",
        ),
      );
    }

    case "crossword":
      return [
        mk("🔤 بطاقة التلميحات", "من المذكرة", [
          ...clueSeeds(facts).slice(0, 3).map((c, i) => `${i + 1}. ${c.clue}… (${c.answer.replace(/\s/g, "").length} حروف)`),
          concepts.length > 0 ? `رصيدك: ${concepts.slice(0, 4).join("، ")}` : "",
        ].filter(Boolean), "املأ شبكة الحروف في ورقة العمل.", "كل مربى حرف", "default"),
        mk("✅ المتحقق", "رقيب القسم", [
          "بعد ملء الشبكة: اقرأ الكلمات عموديًا — هل تترابط؟",
        ], "اكتشف الكلمة العمودية المخفية إن وُجدت.", "تدقيق قبل التسليم", "default"),
      ];

    case "ladder":
      return [
        mk("🪜 درجات السلم", "من الأسهل إلى الأصعب", [
          `الدرجة 1: عرّف — ${defs[0] ? defs[0].term : concepts[0] ?? L}.`,
          `الدرجة 2: متى/أين — ${dates[0] ? `${dates[0].event}؟` : `معطى عن «${L}»؟`}`,
          `الدرجة 3: علل — ${qs[0] ?? `لماذا «${L}»؟`}`,
          `الدرجة 4: ركّب — ${inst[0] ?? `أنتج فقرة عن «${L}»`}`,
        ], "إجابة صحيحة = صعود درجة. خطأ = مكانكم.", "تعليل قبل الصعود", "ladder"),
        mk("🏆 قمة السلم", "التحدي", [
          dates[1] ? `سؤال القمة: اربط ${dates[1].event} بما قبله وبعده.` : `سؤال القمة: اربط «${L}» بما درسناه قبله.`,
        ], "من يجيب عن القمة يختار سؤال المجموعة التالية.", "القمة لمن علل", "ladder"),
      ];

    case "millionaire": {
      const seeds = mcqSeeds(facts).slice(0, 4);
      if (seeds.length < 2) {
        /* بلا تواريخ/تعريفات كافية: صح/خطأ من نقاط المذكرة، وإلا أسئلة الوضعية نفسها */
        const tfs = tfSeeds(facts).slice(0, 3);
        const cards = tfs.map((t, i) =>
          mk(
            `💰 صح أم خطأ — بقيمة ${(i + 1) * 25} نقطة`,
            `مستوى ${i + 1}`,
            [t.text],
            "قرار جماعي في 30 ثانية ثم تعليل.",
            "علّلوا قراركم",
            "star",
          ),
        );
        const openCards = (tfs.length === 0 ? provocations(facts).slice(0, 3) : []).map((q, i) =>
          mk(
            `💰 سؤال بقيمة ${(i + 1) * 25} نقطة`,
            `مستوى ${i + 1}`,
            [
              q,
              concepts.length >= 3
                ? `خيارات مقترحة للنقاش: ${[...concepts].sort((a, b) => a.length - b.length).slice(0, 3).join(" / ")}`
                : "",
            ].filter(Boolean),
            "الأستاذ(ة) يفتح التصويت بعد سماع التعليلات.",
            "تعليل = نصف النقطة",
            "star",
          ),
        );
        return [...cards, ...openCards].concat([
          mk("💰 سؤال القمة", "المليون", [
            qs[0] ?? `سؤال القمة عن «${L}»`,
            `خياراتك: ${concepts.slice(0, 4).join(" / ") || "صح / خطأ"}.`,
          ], "علل قبل كشف الجواب.", "تعليل = نصف النقطة", "star"),
        ]).slice(0, 5);
      }
      return seeds.map((m, i) => {
        const letters = ["أ", "ب", "ج", "د"];
        return mk(
          `💰 سؤال بقيمة ${(i + 1) * 25} نقطة`,
          `مستوى ${i + 1}`,
          [
            m.text,
            m.options.map((o, j) => `${letters[j]}) ${o}`).join("  "),
          ],
          "مساعداتك: حذف خيارين · رأي المجموعة · تصويت القسم.",
          "علّل اختيارك",
          "star",
        );
      });
    }

    /* ═══ تدعيمية ═══ */
    case "exit_ticket":
      return [
        mk("🎟️ بطاقة الخروج", "قبل المغادرة", [
          qs[0] ? `أجب في سطر: ${qs[0]}` : `أهم فكرة تعلمتها عن «${L}»؟`,
          `أتحقق: هل أستطيع تعريف «${concepts.slice(0, 2).join("» و«") || L}»؟`,
        ], "سطران فقط — بلا اسم. سأقرأها لأعرف ماذا أوضح غدًا.", "صدق لا مجاملة", "ticket"),
        mk("🎯 سلم المغادرة", "تحقق ذاتي", [
          "ضع علامة ✔ أمام ما تتقنه اليوم:",
          ...[`${concepts[0] ?? L} — أعرفه وأعرّفه`, `معطى من ${doc} — أستخرجه وأفسره`, dates[0] ? `${dates[0].event} — أحفظ تاريخه (${dates[0].year})` : "أشارك زميلي ما تعلمته"].map((x) => `☐ ${x}`),
        ], "ما لم تأخذ ✔ سأعيد شرحه في الحصة القادمة.", "تقييم صادق", "ticket"),
      ];

    case "mind_notebook":
      return [
        mk("🧠 مركز الكشكول", "الفكرة الأم", [
          `اكتب «${L}» في المركز ودائرة كبيرة حولها.`,
          concepts[0] ? `فرعك الأول: «${concepts[0]}»` : "",
        ].filter(Boolean), "لكل فرع كلمة مفتاحية + رمز.", "المركز كبير وواضح", "default"),
        ...concepts.slice(1, 4).map((c, i) =>
          mk(`🌿 فرع ${i + 2}: ${c}`, "فكرة", [
            defs.find((d) => d.term === c)?.text ? `معطى الفرع: ${defs.find((d) => d.term === c)!.text.slice(0, 60)}` : `اربط «${c}» بمركزك بسهم ومعطى.`,
          ], "كلمة + رمز + لون — بلا جمل طويلة.", "لون لكل فرع", "default"),
        ),
        mk("🔁 تبادل الكشاكيل", "إثراء", [
          "بدّل كشكولك — أضف فكرة زميلك بلون مختلف.",
        ], "ماذا تعلمت من كشكول زميلك؟", "فكرة مضافة بلون", "default"),
      ];

    case "human_timeline":
      return dates.slice(0, 5).map((d, i) =>
        mk(
          `📅 ${d.year}`,
          `حدث ${i + 1}`,
          [
            d.event,
            i === 0 ? "أنت بداية الخط — طالب من يليك." : "",
          ].filter(Boolean),
          "اعرف تاريخك جيدًا: تفاوض مع رفاقك لترتيب الخط زمنيًا.",
          "الترتيب الصحيح أهم",
          "circle",
        ),
      ).concat(
        dates.length === 0
          ? [mk("📅 خط المعالم", "ترتيب", [
              `رتّبوا مراحل «${L}» من البداية إلى النتيجة.`,
              kp[0] ? `ابدأوا من: ${kp[0].slice(0, 60)}` : "",
            ].filter(Boolean), "كل متعلم معلم — ورتبوا أنفسكم.", "تسلسل منطقي", "circle")]
          : [],
      );

    case "sorting_cards": {
      const cats = concepts.slice(0, 3);
      const items = (kp.length > 0 ? kp : cats).slice(0, 4);
      return [
        mk("🗂 خانات التصنيف", "البنية", [
          ...cats.map((c, i) => `خانة ${i + 1}: ${c}`),
          cats.length === 0 ? `صنفوا معطيات «${L}» في خانات تختارونها` : "",
        ].filter(Boolean), "سموا كل خانة قبل إلصاق البطاقات.", "خانة = عنوان دال", "default"),
        ...items.map((it, i) =>
          mk(`🃏 بطاقة ${i + 1}`, "معطى", [
            it.length > 85 ? it.slice(0, 85) + "…" : it,
          ], "قرروا معًا: في أي خانة تُلصق؟ ولماذا؟", "تعليل الإلصاق", "default"),
        ),
      ];
    }

    case "three_cards":
      return [
        mk("🟩 أعرف", "قبل البدء", [
          `ماذا أعرف أصلًا عن «${L}»؟ (كلمة/جملة)`,
        ], "لا تحتقر معرفتك السابقة — سنقارنها لاحقًا.", "صدق مع النفس", "default"),
        mk("🟦 تعلمت", "خلال الحصة", [
          `دوّن أهم 3 معطيات:`,
          ...[kp[0] ?? concepts[0] ?? "المعطى الأول", kp[1] ?? concepts[1] ?? "المعطى الثاني", dates[0] ? `${dates[0].event} (${dates[0].year})` : kp[2] ?? concepts[2] ?? "المعطى الثالث"]
            .map((x) => `• ${x}`),
        ], "قارن بالبطاقة الخضراء: ما الجديد فعلًا؟", "معطى + مصدره", "default"),
        mk("🟧 أريد", "الفضول", [
          `ما الذي ما زال يثير فضولك حول «${L}»؟`,
        ], "سؤالك قد يكون موضوع حصة قادمة.", "سؤال دقيق", "default"),
      ];

    case "reciprocal_summary":
      return [
        mk("📝 ملخصي", "فردي", [
          `3 نقاط إجبارية عن «${L}»:`,
          ...[kp[0] ?? concepts[0] ?? L, dates[0] ? `${dates[0].event} (${dates[0].year})` : concepts[1] ?? "", defs[0] ? `تعريف «${defs[0].term}»` : concepts[2] ?? ""]
            .filter(Boolean)
            .slice(0, 3)
            .map((x) => `• ${x}`),
        ], "اكتب ثم قارن مع زميلك.", "3 نقاط مرقمة", "default"),
        mk("🔄 المقارنة", "ثنائي", [
          "ماذا سقط من ملخص زميلك وماذا زاد؟",
          "الأهم: أي النقاط أدق؟",
        ], "ادمجا الملخصين في ملخص واحد أدق.", "ملخص مدمج", "default"),
      ];

    case "knowledge_journey":
      return [
        mk("🧭 جواز المسافر", "وثيقتك", [
          `رحلتك اليوم: «${L}» عبر 3 محطات.`,
          `في كل محطة: أجب → ختم → انتقل.`,
        ], "الجواز المختوم كاملًا = رحلة ناجحة.", "3 أختام", "ticket"),
        ...[inst[0] ?? `محطة 1: معطيات ${doc}`, inst[1] ?? "محطة 2: تحليل وربط", inst[2] ?? "محطة 3: تركيب وإنتاج"].slice(0, 3).map((t, i) =>
          mk(`🚩 محطة ${i + 1}`, "توقف", [t], "أجب في ورقتك قبل الانتقال.", "إجابة + ختم", "station"),
        ),
      ];

    default: {
      /* أي استراتيجية أخرى: بطاقة مهمة مربوطة بالتعليمة + بطاقة معطيات */
      return [
        mk("✍️ بطاقة مهمتي", "مهمة اليوم", [
          inst[0] ?? `أعالج وضعية «${L}» بالاعتماد على ${doc}.`,
          concepts.length > 0 ? `أوظف المفاهيم: ${concepts.slice(0, 3).join("، ")}` : "",
          dates[0] ? `أتحقق من: ${dates[0].event} — ${dates[0].year}` : "",
        ].filter(Boolean), "أنجز ما في بطاقتي ثم أساعد من بجانبي.", "مهمتي لا تُمرَّر", "default"),
        mk("👂 بطاقة الإنصات", "قواعد العمل", [
          "أنصت لزميلي حتى ينهي فكرته قبل التعليق.",
          qs[0] ? `أستعد لسؤال الحصة: ${qs[0]}` : "",
        ].filter(Boolean), "تعليقي: إضافة أو سؤال — لا تكرار.", "إضافة لا تكرار", "default"),
      ];
    }
  }
}

/* ═══════════════════════ بناء العدة ═══════════════════════ */

export function buildStrategyKit(input: {
  strategyId: string;
  lesson: { title: string; subject: string; level: string };
  segment?: string;
}): StrategyKit {
  const s = STRATEGIES_BANK.find((x) => x.id === input.strategyId);
  if (!s) throw new Error("استراتيجية غير معروفة.");
  const { title: L, subject, level } = input.lesson;

  /* المعطيات الحقيقية من مراجع الأستاذ */
  const facts = buildKitFacts(level, subject, L, input.segment);

  /* توزيع الزمن على الخطوات */
  const totalSteps = s.steps.length;
  const baseMinutes = Math.max(5, Math.floor((level.includes("متوسط") ? 55 : 45) / (totalSteps + 1)));
  const steps = s.steps.map((text, i) => ({
    text,
    minutes: i === totalSteps - 1 ? baseMinutes + 5 : baseMinutes,
  }));

  /* المعطيات المستهدفة لملصق السبورة */
  const targets = (facts.keyPoints.length > 0 ? facts.keyPoints : facts.definitions.map((d) => `${d.term}: ${d.text}`))
    .slice(0, 3)
    .map((t) => (t.length > 90 ? t.slice(0, 90) + "…" : t));

  /* المهمة: من فعل الكفاءة الختامية في المذكرة (نبدأ من الفعل حتى لا تظهر بدايات مبتورة) */
  const mission = (() => {
    const fallback = `${s.definition.split("—")[0]!.trim()} — في وضعية «${L}».`;
    const comp = facts.competency.replace(/^[)»(\[،.;:\s]+/, "").trim();
    if (comp.length < 30 || !/[\u0600-\u06FF]/.test(comp)) return fallback;
    const verbs = ["يوظف", "يقارن", "يبرز", "يستخلص", "يعرف", "يحدد", "يبين", "يوضح", "يستنتج", "يقترح", "يتمرس", "يكتشف", "يميز", "يصنف", "يربط", "يحلل", "يشارك", "يلتزم", "يعبر", "يستعمل"];
    let start = -1;
    for (const v of verbs) {
      const i = comp.indexOf(v);
      if (i >= 0 && (start < 0 || i < start)) start = i;
    }
    const phrase = start >= 0 ? comp.slice(start) : comp.replace(/^بعد[^،.]*[،.]\s*/, "");
    const trimmed = phrase.length > 130 ? phrase.slice(0, 130).trimEnd().replace(/\s\S*$/, "") + "…" : phrase;
    return `هدفنا اليوم: ${trimmed}`;
  })();

  return {
    strategyId: s.id,
    strategyName: s.name,
    family: s.family,
    lesson: input.lesson,
    sourceLabel: facts.sourceLabel,
    board: {
      title: `${s.name} — ${L}`,
      mission,
      steps,
      criteria: `معايير النجاح: ${s.assessment}`,
      targets,
      competency: facts.competency,
    },
    studentCards: cardsFor(s, facts, L),
    worksheet: buildWorksheet(s, facts, L),
    assessmentStrip: s.assessment,
    teacherNotes: (s.tips ?? []).slice(0, 3),
    /* بطاقة جيب الأستاذ — التواريخ الحرجة والتعريفات من مراجع الوضعية */
    pocket: {
      dates: facts.dates.slice(0, 3).map((d) => ({ year: d.year, event: d.event })),
      definitions: facts.definitions.slice(0, 2).map((d) => ({ term: d.term, text: d.text })),
      warnings: facts.dates
        .filter((d) => d.wrong.length > 0)
        .slice(0, 2)
        .map((d) => `«${d.event}» سنة ${d.year} — لا تقع في خطأ ${d.wrong[0]}`),
    },
    timeline: facts.dates.slice(0, 6).map((d) => ({ year: d.year, event: d.event })),
  };
}
