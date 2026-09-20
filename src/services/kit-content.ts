/**
 * ═══════════════════════════════════════════════════════════════════
 * محرك محتوى العدة — استخراج المعطيات الحقيقية من مراجع الأستاذ
 *
 * المبدأ (طلب الأستاذ صراحة): البطاقات وأوراق العمل لا تُبنى من
 * قوالب عامة ولا من معرفة الـAI العامة، بل من:
 *   1. المذكرات الـ152 المستخرجة من ملفاته (كلمة بكلمة)
 *   2. الحقائق الموثقة (تواريخ لا تحتمل الخطأ)
 *   3. الوضعيات المرجعية المنقّحة + وضعيات BEM الرسمية
 *
 * كل دالة استخراج هنا «مؤرَّضة»: إن لم تجد شيئًا في المراجع
 * لا تخترع — تُرجع قائمة فارغة ويُبنى المحتوى من عناصر أضعف
 * لكنها حقيقية (عنوان الوضعية + المادة).
 * ═══════════════════════════════════════════════════════════════════
 */

import {
  CURRICULUM_CONTENT,
  type CurriculumContentEntry,
} from "@/data/curriculum-content";
import { VERIFIED_FACTS } from "@/data/verified-facts";
import { REFERENCE_SITUATIONS, type ReferenceSituation } from "@/data/reference-situations";
import { BEM_SITUATIONS } from "@/data/bem-exams";
import { fixMemoOcr, normalizeSubjectName, contentWords, normalizeAr, cleanOcrNoise } from "@/lib/arabic";

/* ═══════════════════════ الأنواع ═══════════════════════ */

export type SubjectKey = "history" | "geography" | "civics";

export interface DefinitionPair {
  term: string;
  text: string;
}

/** تاريخ موثق + الأخطاء الشائعة عنه (تصنع منها تمارين «أصيب أم أخطئ») */
export interface DatePair {
  year: string;
  event: string;
  wrong: string[];
}

export interface KitFacts {
  /** هل وُجدت مذكرة مطابقة؟ */
  found: boolean;
  /** مرجع المحتوى (يعرض على العدة كشارة مصدر) */
  sourceLabel: string;
  topic: string;
  subjectKey: SubjectKey;
  levelShort: string;
  /** الكفاءة الختامية من المذكرة */
  competency: string;
  /** المفاهيم الأساسية من المذكرة */
  concepts: string[];
  /** التعليمات الحقيقية من المذكرة/الوضعية المرجعية */
  instructions: string[];
  /** تعريفات (مصطلح ← نص) */
  definitions: DefinitionPair[];
  /** جمل معرفية دالة من بناء التعلمات */
  keyPoints: string[];
  /** تواريخ موثقة مطابقة للموضوع */
  dates: DatePair[];
  /** أعلام وردت في المراجع */
  figures: string[];
  /** أماكن وردت في المراجع */
  places: string[];
  /** أسئلة الوضعية-المشكلة (تنتهي بـ؟) */
  questions: string[];
  /** مقتطف سند/سياق قصير */
  sourceExcerpt: string;
  /** وضعيات BEM الرسمية المطابقة */
  bem: { year: number; instruction: string; context: string }[];
  /** البنية الرسمية للمذكرة الأصلية المطابقة (سندات وتعليمات ومضامين) */
  memoBody: MemoBody | null;
}

/* ═══════════════════════ أدوات مطابقة ═══════════════════════ */

export function subjectKeyOf(subject: string): SubjectKey {
  return /جغراف/.test(subject) ? "geography" : /مدني/.test(subject) ? "civics" : "history";
}

export function levelShortOf(level: string): "1AM" | "2AM" | "3AM" | "4AM" | "" {
  if (/أولى|1/.test(level)) return "1AM";
  if (/ثانية|2/.test(level)) return "2AM";
  if (/ثالثة|3/.test(level)) return "3AM";
  if (/رابعة|4/.test(level)) return "4AM";
  return "";
}

/** مطابقة المادة بإصلاح الخلل التاريخي: «التاريخ» ≡ «تاريخ» ≡ «التربية المدنية» ≡ «مدنية» */
function subjectMatches(input: string, memoSubject: string): boolean {
  if (!input) return true;
  const a = normalizeSubjectName(input);
  const b = normalizeSubjectName(memoSubject);
  if (a.length < 2 || b.length < 2) return true;
  return a.includes(b) || b.includes(a);
}

/* ذاكرة تطبيع — تحسب مرة واحدة لكل مذكرة */
const normCache = new Map<CurriculumContentEntry, string>();
function normTextOf(c: CurriculumContentEntry): string {
  let t = normCache.get(c);
  if (t === undefined) {
    t = normalizeAr(c.fullText);
    normCache.set(c, t);
  }
  return t;
}

/* ذاكرة نصوص مُصلَحة + المادة الحقيقية المستنتجة من النص */
interface MemoFixed {
  fixed: string;
  realSubject: SubjectKey | "";
}
const fixedCache = new Map<CurriculumContentEntry, MemoFixed>();

/** المادة الحقيقية من سطر «النشاط:» داخل المذكرة — بعض المذكرات موسومة بمادة خاطئة */
function realSubjectOf(fixed: string): SubjectKey | "" {
  const i = fixed.indexOf("النشاط");
  const region = i >= 0 ? fixed.slice(i, i + 70) : fixed.slice(0, 500);
  if (/جغرافيا/.test(region)) return "geography";
  if (/مدني/.test(region)) return "civics";
  if (/تاريخ/.test(region)) return "history";
  return "";
}

function fixedOf(c: CurriculumContentEntry): MemoFixed {
  let f = fixedCache.get(c);
  if (f === undefined) {
    const fixed = fixMemoOcr(c.fullText);
    f = { fixed, realSubject: realSubjectOf(fixed) };
    fixedCache.set(c, f);
  }
  return f;
}

/* ═══════════════════════ 1) أفضل المذكرات المطابقة ═══════════════════════ */

function bestMemos(
  topic: string,
  subject: string,
  level: string,
  segment?: string,
  max = 2,
): CurriculumContentEntry[] {
  const words = contentWords(topic);
  const levelShort = levelShortOf(level);
  const inputSubject = subjectKeyOf(subject);
  if (words.length === 0) return [];
  const topicPhrase = normalizeAr(topic);
  const segWords = segment ? contentWords(segment) : [];

  /* المترشحون: مذكرات المستوى والمادة (المادة من النص أولًا) */
  const candidates: CurriculumContentEntry[] = [];
  for (const c of CURRICULUM_CONTENT) {
    if (levelShort && c.level !== levelShort) continue;
    const real = fixedOf(c).realSubject;
    const hasSubject = subject.trim().length > 0;
    const subjectOk = !hasSubject
      ? true
      : real
        ? real === inputSubject
        : subjectMatches(subject, c.subject);
    if (subjectOk) candidates.push(c);
  }
  const normList = candidates.map((c) => normTextOf(c));

  /* وزن الندرة (IDF): كلمات الكفاءة المتكررة في كل المذكرات وزنها 0 —
     الكلمة النادرة وحدها تميز المذكرة */
  const rarity = (w: string): number => {
    const freq = normList.filter((n) => n.includes(w)).length;
    if (freq === 0) return 0;
    if (freq <= 2) return 3;
    if (freq <= 5) return 2;
    if (freq <= Math.ceil(normList.length * 0.4)) return 1;
    return 0;
  };

  /* إشارة الوضعية المرجعية المطابقة تمامًا — كلمات نادرة تميز مذكرتها */
  const refWeights: { w: string; weight: number }[] = (() => {
    const exact = REFERENCE_SITUATIONS.filter(
      (r) => r.subject === inputSubject && (!levelShort || r.level === levelShort) && r.topic === topic,
    );
    if (exact.length === 0) return [];
    const signal = [...new Set(contentWords(exact.map((r) => r.text).join(" ").slice(0, 1400)))].slice(0, 60);
    return signal.map((w) => ({ w, weight: rarity(w) })).filter((x) => x.weight > 0);
  })();

  const scored: { c: CurriculumContentEntry; score: number }[] = [];
  candidates.forEach((c, idx) => {
    const norm = normList[idx]!;
    /* تسجيل: عبارة العنوان كاملة ×4 + كلمات العنوان بوزن ندرتها (أدنى 1)
       + كلمات المقطع ×2 + كلمات الوضعية المرجعية النادرة بوزنها */
    let score = 0;
    const phraseCount = topicPhrase.split(" ").length > 1 ? norm.split(topicPhrase).length - 1 : 0;
    score += Math.min(phraseCount, 3) * 4;
    for (const w of words) {
      if (norm.includes(w)) score += Math.max(1, rarity(w) + 1);
    }
    for (const w of segWords) if (norm.includes(w)) score += 2;
    for (const { w, weight } of refWeights) if (norm.includes(w)) score += weight;
    if (score > 0) scored.push({ c, score });
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((x) => x.c);
}

export function bestMemo(
  topic: string,
  subject: string,
  level: string,
  segment?: string,
): CurriculumContentEntry | null {
  return bestMemos(topic, subject, level, segment, 1)[0] ?? null;
}

/* ═══════════════════════ 2) الوضعيات المرجعية المطابقة ═══════════════════════ */

function matchingRefs(topic: string, subject: string, level: string): ReferenceSituation[] {
  const subjectKey = subjectKeyOf(subject);
  const levelShort = levelShortOf(level);
  const words = contentWords(topic);
  const pool = REFERENCE_SITUATIONS.filter(
    (r) => r.subject === subjectKey && (!levelShort || r.level === levelShort),
  );
  /* أولوية: تطابق تام للموضوع ثم تداخل كلمات (كلمتان على الأقل — منع خلط الوضعيات) */
  const exact = pool.filter((r) => r.topic === topic);
  if (exact.length > 0) return exact.slice(0, 3);
  const scored = pool
    .map((r) => {
      const rNorm = normalizeAr(`${r.topic ?? ""} ${r.text}`);
      let score = 0;
      for (const w of words) if (rNorm.includes(w)) score += 1;
      return { r, score };
    })
    .filter((x) => x.score >= 2)
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, 3).map((x) => x.r);
}

/* ═══════════════════════ 3) وضعيات BEM المطابقة ═══════════════════════ */

function matchingBem(topic: string, subject: string): { year: number; instruction: string; context: string }[] {
  const words = contentWords(topic);
  const subjectNorm = normalizeSubjectName(subject);
  return BEM_SITUATIONS.filter((b) => {
    const bemNorm = normalizeSubjectName(b.subject);
    const subjectOk = !subjectNorm || subjectNorm.length < 2 || bemNorm.includes(subjectNorm) || subjectNorm.includes(bemNorm);
    if (!subjectOk) return false;
    const bNorm = normalizeAr(`${b.topics.join(" ")} ${b.context}`);
    return words.some((w) => bNorm.includes(w));
  })
    .slice(0, 2)
    .map((b) => ({ year: b.year, instruction: b.instruction, context: b.context }));
}

/* ═══════════════════════ 4) استخراج المفاهيم ═══════════════════════ */

const META_WORDS =
  /^(مذكرة|الكفاءة|النشاط|المستوى|المقطع|المدة|الزمنية|مرحلة|مؤشر|الوضعية|التعليمة|مركب|المنتج|المنتوج|السندات|بناء|التعلمات|الوثائق|المعرفية|المضامين|الشروع|قراءة|تقديم|عرض|مناقشة|مناقشتها|تثبيت|معالجة|اعتمادا|اعتمد|استنادا|الأثر|الكتابي|التعلمية|مؤشرات|الكفاءات)/;

function extractConcepts(fixed: string, refsText: string, topic: string): string[] {
  const out: string[] = [];
  /* أ) سطر «المفاهيم الأساسية: ...» من المذكرة */
  const m = fixed.match(/المفاهيم الأساسية\s*[:：]?\s*([^\n.]{5,150})/);
  if (m) {
    let line = m[1]!;
    /* لا تتجاوز حدود سطر المفاهيم إلى البنية الإدارية للمذكرة */
    const cutJunk = line.search(/المنتوج|الم\s+نتوج|الاثر الكتابي|الأثر الكتابي|مرحلة|الانطلاق|بناء|الوضعية|الكفاءة|مؤشر|المدة/);
    if (cutJunk > 5) line = line.slice(0, cutJunk);
    for (const raw of line.split(/[-–—،,؛]/)) {
      const c = fixMemoOcr(raw.replace(/[()«»\s]+/g, " ")).trim();
      if (c.length >= 3 && c.length <= 40 && !/\d/.test(c) && !META_WORDS.test(c)) out.push(c);
    }
  }
  /* ب) كلمات العنوان نفسه — بتهجئتها الأصلية السليمة */
  const topicDisplay = new Map<string, string>();
  for (const w of topic.split(/\s+/)) {
    const norm = normalizeAr(w).replace(/^(?:وال|بال|فال|كال|لل|ال|و|ب|ل|ف|ك)/, "");
    if (norm.length >= 3) topicDisplay.set(norm, w.replace(/^(?:و|ب|ل|ف|ك)(?=ال)/, ""));
  }
  const topicNouns = contentWords(topic)
    /* P6: لا أرقام ولا تواريخ كمفاهيم («1954» ليست مفهومًا) */
    .filter((w) => w.length >= 4 && !/\d/.test(w))
    .map((w) => topicDisplay.get(w) ?? `ال${w}`)
    .filter((t) => t.length >= 4);
  for (const t of topicNouns) {
    if (out.length >= 8) break;
    /* P6: لا إضافة جزء عنوان مكرر ببادخال داخل مفهوم قائم
       («التحريرية» داخل «الحركات التحررية») */
    const tn = normalizeAr(t);
    const dup = out.some((o) => {
      const on = normalizeAr(o);
      return on.includes(tn) || tn.includes(on);
    });
    if (!dup) out.push(t);
  }
  /* مطابقة الإملاء مع العنوان: «الكبري» المكسورة ← «الكبرى» السليمة */
  for (let i = 0; i < out.length; i += 1) {
    const better = topicDisplay.get(normalizeAr(out[i]!).replace(/^ال/, ""));
    if (better) out[i] = better;
  }
  /* ج) كلمات متواترة من المذكرة إن لم تكفِ */
  if (out.length < 5) {
    const freq = new Map<string, number>();
    const all = `${fixed} ${refsText}`;
    for (const w of all.match(/[\u0600-\u06FF]{4,18}/g) ?? []) {
      freq.set(w, (freq.get(w) ?? 0) + 1);
    }
    const topicSet = new Set(topicNouns.map((t) => t.replace(/^ال/, "")));
    const common = [...freq.entries()]
      .filter(([w, n]) => n >= 4 && !META_WORDS.test(w) && !topicSet.has(w) && !topicSet.has(w.replace(/^ال/, "")))
      .sort((a, b) => b[1] - a[1])
      .map(([w]) => w);
    for (const w of common) {
      if (out.length >= 6) break;
      if (!out.some((o) => o.includes(w) || w.includes(o))) out.push(w);
    }
  }
  return [...new Set(out)].slice(0, 8);
}

/* ═══════════════════════ 5) استخراج التعليمات ═══════════════════════ */

const IMPERATIVE_WORDS = [
  "عرف", "عرّف", "تعريف", "اذكر", "استنتج", "استنتاج", "حدد", "تحديد",
  "أبرز", "ابرز", "علل", "تعليل", "قارن", "مقارنة", "فسر", "تفسير",
  "استخرج", "ارسم", "اكتب", "صنف", "صن ف", "اجمع", "اقترح", "وضح", "أنجز",
  "أكمل", "املأ", "حرر", "أنتج", "استعن", "استعمل", "حلل", "تحليل",
  "اقرأ", "لاحظ", "استرجع", "استدل", "استخلاص", "هات", "أدرج", "ناقش",
  "استكشف", "استخلص", "تذكر", "استثمر", "وظف",
];

/** فعل الأمر/التكليف بحدود كلمة عربية يدوية (\b لا يعمل مع العربية في JS) */
function findImperative(s: string): number {
  let best = -1;
  const scan = (verb: string): number => {
    let from = 0;
    for (;;) {
      const i = s.indexOf(verb, from);
      if (i < 0) return -1;
      const before = i === 0 ? " " : s[i - 1]!;
      const after = i + verb.length < s.length ? s[i + verb.length]! : " ";
      const okBefore = before === " " || /[\s«(:：،-]/.test(before);
      const okAfter = /^[\s،؛؟:]/.test(after) || (verb.length >= 4 && /^[\u0600-\u06FF]/.test(after));
      if (okBefore && okAfter) return i;
      from = i + 1;
    }
  };
  for (const verb of IMPERATIVE_WORDS) {
    if (verb === "تعريف") continue; /* «تعريف» عنوان محتوى غالبًا — حل أخير فقط */
    const i = scan(verb);
    if (i >= 0 && (best < 0 || i < best)) best = i;
  }
  if (best < 0) best = scan("تعريف");
  return best;
}

function cleanInstruction(raw: string): string {
  let s = cleanOcrNoise(raw)
    .replace(/\s*ص\s*\d+\s*([-–]\s*\d+)?/g, " ")
    .replace(/\s*الصفحات\s*من\s*\d+\s*(إلى\s*\d+)?/g, " ")
    /* أرقام سندات معلقة: «السندات4 - 8 - 8 -» و«صور - 11» */
    .replace(/السندات\s*[\d\s\-–،]+/g, "السندات ")
    .replace(/\s[-–]\s*\d+(\s*[-–]\s*\d+)*/g, " ")
    /* أقواس قوائم السندات — مغلقة أو مقطوعة: (الصور،الخرائط،النصوص،الجداول ص من ...) */
    .replace(/\(([^()]{0,90})\)/g, (m) => (/صور|خرائط|نصوص|جداول|وثائق/.test(m) ? " " : m))
    .replace(/\((?:\s*(?:الصور|الخرائط|النصوص|الجداول|الوثائق|ص|صفحة|من|\d{1,3})[،,\s\-–]*)+/g, " ")
    .replace(/\s*\([^)]{0,25}$/, " ")
    /* «من استخلص» بعد تنظيف أرقام الصفحات */
    .replace(/\sمن\s+(?=(?:استخلص|استنتج|استخرج|عرف|اذكر|حدد|استعمل|اكتب))/, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–:،]+/, "")
    .replace(/[\s\-–:،.\d]+$/, "")
    .trim();
  /* كلمة عنوان تسربت لنهاية التعليمة وتكررت: «... مفهوم التقاضي مفهوم» */
  const tailM = s.match(/\s(مفهوم|تعريف|أنواع|أهمية|أهداف|مراحل|خصائص|أسباب|نتائج)$/);
  if (tailM && tailM.index !== undefined) {
    const w = tailM[1]!;
    const body = s.slice(0, tailM.index);
    if (body.includes(w)) s = body.trim();
  }
  return s;
}

function extractInstructions(fixed: string, refsText: string): string[] {
  const out: string[] = [];
  /* أ) كتل «التعليمة الأولى/الثانية/...» في المذكرة */
  const re = /التعليمة\s+(?:الأولى|الاولى|الثانية|الثالثة|الرابعة|الخامسة|السادسة)\s*(?:[:：])?/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(fixed)) !== null) {
    const start = match.index + match[0].length;
    const next = fixed.slice(start);
    const stop = next.search(/التعليمة\s|الوضعية المشكلة|بناء التعلمات|السندات\s*[:：]/);
    let segment = next.slice(0, stop > 0 ? stop : 220).replace(/\n+/g, " ");
    /* اقطع نهاية التعليمة عند أول نهاية جملة أو عنوان محتوى بعد الفعل */
    const vi = findImperative(segment);
    if (vi >= 0) {
      const tail = segment.slice(vi);
      const punctRel = tail.search(/[:：.؛\n]/);
      let cutRel = punctRel > 0 ? punctRel : -1;
      /* أول عنوان محتوى تام (بعد كلمتين على الأقل من الفعل) */
      const hdrRe = /\s(?:تعريف|أنواع|أهمية|أهداف|مراحل|خصائص|أسباب|نتائج|مفهوم|تعريفات|مكونات|مهام|أدوار)\s/g;
      let hm: RegExpExecArray | null;
      while ((hm = hdrRe.exec(tail)) !== null) {
        const wordsAfterVerb = tail.slice(0, hm.index).trim().split(/\s+/).length;
        if (wordsAfterVerb >= 3) {
          if (cutRel < 0 || hm.index < cutRel) cutRel = hm.index;
          break;
        }
      }
      segment = cutRel > 0 ? segment.slice(0, vi + cutRel) : segment.slice(0, vi + 120);
    } else {
      const end = segment.search(/[:：.؛\n]/);
      segment = end > 0 ? segment.slice(0, end + 1) : segment.slice(0, 100);
    }
    const cleaned = cleanInstruction(segment);
    if (cleaned.length >= 12 && cleaned.length <= 150) out.push(cleaned);
    if (out.length >= 6) break;
  }
  /* ب) جمل التعليمات في الوضعيات المرجعية (نظيفة) */
  if (out.length < 2 && refsText) {
    for (const sent of refsText.split(/[.!؛\n]/)) {
      const s = sent.trim();
      if (s.length < 15 || s.length > 140) continue;
      if (/(اعتمادا|استعن|وفق|بناء على|انطلاقا)/.test(s) && findImperative(s) >= 0) {
        const cleaned = cleanOcrNoise(s);
        if (cleaned && !out.includes(cleaned)) out.push(cleaned);
      }
      if (out.length >= 4) break;
    }
  }
  /* إزالة التكرار الدلالي */
  const seen = new Set<string>();
  return out.filter((s) => {
    const key = normalizeAr(s).slice(0, 30);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/* ═══════════════════════ 6) استخراج التعريفات ═══════════════════════ */

const DEF_PATTERN =
  /([ؤءئأإآا-ي\s]{3,32}?)\s*[:：]\s*(?:هو|هي|عبارة عن|مجموعة من|تعني|يقصد به|يدل على)\s+([^.\n؛]{20,170})/g;

function extractDefinitions(fixed: string, concepts: string[]): DefinitionPair[] {
  const out: DefinitionPair[] = [];
  const seenTerms = new Set<string>();
  const seenTexts = new Set<string>();
  const push = (term: string, text: string) => {
    term = term
      .replace(/^(?:تعريف|ما|هو|هي|أ|وال)\s+/g, "")
      .replace(/\s+/g, " ")
      .trim();
    /* حد المدة: أكثر من 3 كلمات ← آخر 3 (يسقط «زائر العاصمة» من «زائر العاصمة جبهة التحرير الوطني») */
    const tw = term.split(/\s+/);
    if (tw.length > 3) term = tw.slice(-3).join(" ");
    text = text
      .replace(/\([^()]*(?:حررها|الطالب|أنجزها|إعداد|قام بها)[^()]*\)/g, " ")
      .replace(/^(?:هو|هي)\s+/, "")
      /* اقطع تسرب جملة لاحقة من المذكرة (صدى التعليمة) */
      .split(/\s(?:يدرس|يذكر|يعرف|تعرفه|تعريف|اذكر|التعليمة|الوضعية|استنادا)\s/)[0]!
      .replace(/[*•·]/g, " ")
      .replace(/\s+/g, " ")
      .replace(/[:：،]+$/, "")
      .trim();
    /* قص عند حدود الكلمة إن تجاوز 145 حرفًا */
    if (text.length > 145) {
      const cutAt = text.lastIndexOf(" ", 145);
      text = (cutAt > 60 ? text.slice(0, cutAt) : text.slice(0, 145)).trim() + "…";
    }
    const key = normalizeAr(term);
    const textKey = normalizeAr(text).slice(0, 30);
    if (
      term.length >= 3 &&
      term.length <= 32 &&
      text.length >= 25 &&
      !META_WORDS.test(term) &&
      !/\d{3,}/.test(text) &&
      !seenTerms.has(key) &&
      !seenTexts.has(textKey)
    ) {
      seenTerms.add(key);
      seenTexts.add(textKey);
      out.push({ term, text });
    }
  };
  /* أ) «تعريف X : نص» أو «تعريف X نص مباشرة» (نمط المذكرات بلا «هو») —
     الكلمة الثانية مسموحة فقط إذا كانت مُعرِّفًا مألوفًا (الخدمة الوطنية) لا بداية نص (الصلح إجراء…) */
  const QUALIFIERS = new Set([
    "الوطني", "الوطنية", "السياسي", "السياسية", "الاقتصادي", "الاقتصادية",
    "المدني", "المدنية", "الاجتماعي", "الاجتماعية", "التاريخي", "التاريخية",
    "الجغرافي", "الجغرافية", "القضائي", "القضائية", "العرفي", "الاتفاقية",
    "الكبرى", "الكبير", "العالمي", "العالمية", "الطبيعي", "الطبيعية",
    "البشري", "البشرية", "الجزائري", "الجزائرية", "الديمقراطي", "الديمقراطية",
    "الثقافي", "الثقافية", "القانوني", "القانونية", "المحلي", "المحلية",
  ]);
  const defDirect = /تعريف\s+([\u0600-\u06FF]+)(?:\s+([\u0600-\u06FF]+))?\s*[:：]?\s*([^.\n؛]{20,170})/g;
  let m: RegExpExecArray | null;
  while ((m = defDirect.exec(fixed)) !== null) {
    const term = m[2] && QUALIFIERS.has(m[2]) ? `${m[1]} ${m[2]}` : m[1]!;
    push(term, m[3]!);
    if (out.length >= 5) break;
  }
  /* ب) «X : هو/هي/عبارة عن ...» */
  if (out.length < 3) {
    DEF_PATTERN.lastIndex = 0;
    while ((m = DEF_PATTERN.exec(fixed)) !== null) {
      push(m[1]!, m[2]!);
      if (out.length >= 5) break;
    }
  }
  /* ج) مفهوم مذكور ثم «هو/هي» في نفس الجملة */
  if (out.length < 3) {
    for (const concept of concepts) {
      let idx = -1;
      let tries = 0;
      while (tries < 3) {
        idx = fixed.indexOf(concept, idx + 1);
        if (idx < 0) break;
        const window = fixed.slice(Math.max(0, idx - 30), idx + 220);
        const dm = window.match(
          new RegExp(`${concept}[^.\n]{0,50}?(?:هو|هي|عبارة عن|يُقصد به|يقصد به)\\s+([^.\n؛]{20,120})`),
        );
        if (dm) {
          push(concept, dm[1]!);
          break;
        }
        tries += 1;
      }
      if (out.length >= 4) break;
    }
  }
  return out.slice(0, 4);
}

/* ═══════════════════════ 7) الجمل المعرفية الدالة ═══════════════════════ */

const STRONG_PATTERNS =
  /(هو |هي |عبارة عن|تتمثل|تقوم على|تقع في|يمتد|يبلغ|تقدر ب|من أهم|أهم |أبرز|تعتبر|تشمل|تضم|تساهم|يؤدي إلى|نتيجة|بسبب|أسباب|تساهم في|يرجع إلى|عرّفت|عرفت|تأسست|وقعت|انطلقت|استرجعت|تكون)/;

function scoreSentence(s: string, concepts: string[], figures: string[], places: string[]): number {
  const norm = normalizeAr(s);
  let score = 0;
  for (const c of concepts) {
    const cw = normalizeAr(c).replace(/^ال/, "");
    if (cw.length >= 4 && norm.includes(cw)) score += 3;
  }
  if (STRONG_PATTERNS.test(s)) score += 2;
  if (/\d/.test(s)) score += 1;
  for (const f of figures) if (s.includes(f)) score += 2;
  for (const p of places) if (s.includes(p)) score += 1;
  if (score === 0) score = -1;
  return score;
}

function extractKeyPoints(fixed: string, refsText: string, concepts: string[], figures: string[], places: string[]): string[] {
  const segments: string[] = [];
  const collect = (text: string) => {
    for (const line of text.split(/\n+/)) {
      for (const raw of line.split(/(?<=[.؛؟»])\s+/)) {
        const s = raw.replace(/^[-–•·:،\s]+/, "").replace(/\s+/g, " ").trim();
        if (s.length < 25 || s.length > 150) continue;
        if (!/[\u0600-\u06FF]/.test(s)) continue;
        if (s.endsWith("؟")) continue; /* الأسئلة تُستخرج بمكانها الخاص */
        if (s.startsWith("/")) continue; /* بقايا فواصل OCR */
        if (/الصور/.test(s) && /الخرائط/.test(s)) continue; /* قوائم سندات */
        if (/^الأستاذ|^الأستاذة|دحمان عبدالحميد/.test(s)) continue; /* توقيعات رؤوس المذكرات */
        if (META_WORDS.test(s)) continue;
        if (/التعليمة|الوضعية المشكلة|بناء التعلمات|السندات|الكفاءة|مؤشر|الصفحات|ص\s*\d/.test(s)) continue;
        if (/(اعتمادا على|استعن بالسندات|استنادا إلى)/.test(s)) continue;
        segments.push(s);
      }
    }
  };
  collect(fixed);
  if (refsText) collect(refsText);
  const scored = segments
    .map((s) => ({ s, score: scoreSentence(s, concepts, figures, places) }))
    .sort((a, b) => b.score - a.score);
  const out: string[] = [];
  const seen = new Set<string>();
  /* الدور الأول: جمل مرتبطة بالمفاهيم (تقييم موجب) */
  for (const { s, score } of scored) {
    if (out.length >= 10) break;
    if (score <= 0) break;
    const key = normalizeAr(s).slice(0, 22);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  /* الدور الثاني: إن قلّت النتائج أكملنا بجمل حقيقية محايدة (طول مناسب) */
  if (out.length < 4) {
    for (const s of segments) {
      if (out.length >= 5) break;
      if (s.length < 35 || s.length > 130) continue;
      const key = normalizeAr(s).slice(0, 22);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(s);
    }
  }
  return out;
}

/* ═══════════════════════ 8) التواريخ الموثقة المطابقة ═══════════════════════ */

function matchingDates(topic: string, contextText: string, subjectKey: SubjectKey): DatePair[] {
  const topicWords = contentWords(`${topic} ${contextText.slice(0, 1600)}`);
  /* ترشيح بالعصر: حقائق كل مادة لمادتها — لا تدخل تواريخ الثورة في الجغرافيا ولا العكس */
  const eraAllowed =
    subjectKey === "geography"
      ? /الجغرافيا|التضاريس|السكان/
      : subjectKey === "civics"
        ? /التربية المدنية|الجزائر المستقلة/
        : /.*/;
  const scored = VERIFIED_FACTS.filter((f) => eraAllowed.test(f.era))
    .map((f) => {
      const factWords = contentWords(`${f.event} ${f.era}`);
      let score = 0;
      for (const w of topicWords) if (factWords.includes(w)) score += 1;
      return { f, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  const out: DatePair[] = [];
  const seen = new Set<string>();
  /* الأكثر ملاءمة أولًا (نقطتان فأكثر). التاريخ يقبل إكمالًا بنقطة واحدة؛
     الجغرافيا والمدنية لا تقبلان إلا الملاءمة القوية (منع تواريخ دخيلة) */
  const minScores = subjectKey === "history" ? [2, 1] : [2];
  for (const minScore of minScores) {
    for (const { f, score } of scored) {
      if (out.length >= 6) break;
      if (score < minScore) break;
      if (minScore === 1 && out.length >= 3) break;
      if (seen.has(f.value + f.event)) continue;
      seen.add(f.value + f.event);
      out.push({ year: f.value, event: f.event, wrong: f.commonErrors ?? [] });
    }
    if (out.length >= 3) break;
  }
  /* التاريخ: ضمان الحقائق الحرجة للثورة والاحتلال عند وجودها في السياق */
  if (subjectKey === "history" && out.length === 0 && /ثورة|الاحتلال|الاستعمار|استقلال|نوفمبر/.test(contextText)) {
    for (const f of VERIFIED_FACTS) {
      if (/الثورة التحريرية|الاحتلال الفرنسي|الاستقلال/.test(f.event) && !out.some((d) => d.event === f.event)) {
        out.push({ year: f.value, event: f.event, wrong: f.commonErrors ?? [] });
      }
      if (out.length >= 4) break;
    }
  }
  return out;
}

/* ═══════════════════════ 9) الأعلام والأماكن ═══════════════════════ */

/** أعلام منهاج الاجتماعيات — لا يُذكر العلم إلا إذا ورد فعلًا في المراجع */
const FIGURES_BANK = [
  "مصالي الحاج", "فرحات عباس", "ابن باديس", "العربي بن مهيدي", "مصطفى بن بولعيد",
  "ديدوش مراد", "محمد بوضياف", "كريم بلقاسم", "رابح بيطاط", "العربي تبسي",
  "أحمد بن بلة", "هواري بومدين", "الأمير عبد القادر", "أحمد باي", "فاطمة نسومر",
  "المقراني", "الشيخ الحداد", "بومزراق", "ديغول", "نابليون", "بلفور",
  "هيتلر", "موسوليني", "تشرشل", "روزفلت", "ستالين", "ويلسون",
  "شارل العاشر", "تشارلز العاشر", "بولينياك", "عقبة بن نافع", "طارق بن زياد",
  "عبد الرحمن الداخل", "بلكين بن زيري", "حماد بن بلكين", "يوسف بن تاشفين",
  "صلاح الدين الأيوبي", "عمر المختار", "الأمير خالد", "مصطفى كاتب", "يحيى بن عمر",
];

const PLACES_BANK = [
  "سطيف", "قالمة", "خراطة", "وهران", "قسنطينة", "تلمسان", "عنابة", "بجاية",
  "غرداية", "تمنراست", "الأوراس", "الأهقار", "الهقار", "الطاسيلي", "الشلف",
  "بشار", "ورقلة", "الأغواط", "تيزي وزو", "البليدة", "سكيكدة", "مستغانم",
  "معسكر", "الجزائر العاصمة", "باريس", "لندن", "واشنطن", "موسكو", "برلين",
  "روما", "القيروان", "الأندلس", "فلسطين", "باندونغ", "إيفيان", "الصومام",
  "الساحل", "الهضاب العليا", "الصحراء", "التل", "الشمال الإفريقي", "شمال إفريقيا",
  "البحر المتوسط", "الصحراء الكبرى", "أوروبا الغربية", "أمريكا", "آسيا", "إفريقيا",
];

function scanBank(text: string, bank: string[], max: number): string[] {
  const out: string[] = [];
  for (const name of bank) {
    if (name.length < 5) continue;
    if (text.includes(name) && !out.includes(name)) out.push(name);
    if (out.length >= max) break;
  }
  return out;
}

/* ═══════════════════════ 10) الأسئلة والسندود ═══════════════════════ */

function extractQuestions(refsText: string, fixed: string, concepts: string[]): string[] {
  const out: string[] = [];
  const addFrom = (text: string, allowMeta: boolean) => {
    for (const sent of text.split(/[.!؛\n]/)) {
      const s = sent.replace(/\s+/g, " ").trim();
      if (!s.endsWith("؟") || s.length < 15 || s.length > 130) continue;
      if (!allowMeta && META_WORDS.test(s)) continue;
      if (/ماهو|ما هو|ما هي|ماهي|كيف|لماذا|هل|ماذا|أين|من/.test(s) || s.endsWith("؟")) {
        if (!out.includes(s)) out.push(s);
      }
      if (out.length >= 4) break;
    }
  };
  if (refsText) addFrom(refsText, true);
  if (out.length < 2) addFrom(fixed, false);
  if (out.length === 0 && concepts.length > 0) {
    out.push(`ما المقصود بـ«${concepts[0]}»؟`);
    if (concepts[1]) out.push(`ما علاقة «${concepts[1]}» بموضوع الدرس؟`);
  }
  return out.slice(0, 3);
}

function extractSourceExcerpt(refs: ReferenceSituation[], fixed: string, bem: { year: number; context: string }[]): { text: string; label: string } {
  const bestRef = refs[0];
  if (bestRef) {
    const t = cleanOcrNoise(fixMemoOcr(bestRef.text)).trim();
    if (t.length > 40) return { text: t.slice(0, 300), label: "من الوضعية المرجعية المطابقة" };
  }
  const m = fixed.match(/الوضعية المشكلة\s*(?:الجزئية\s*)?(?:الثانية|الثالثة|الرابعة)?\s*[:：]?\s*([^\n]{30,320})/);
  if (m && m[1]!.trim().length > 40) {
    return { text: cleanOcrNoise(m[1]!.trim()), label: "من الوضعية-المشكلة في المذكرة" };
  }
  if (bem[0] && bem[0].context.length > 40) {
    return { text: bem[0].context.slice(0, 300), label: `من وضعية BEM الرسمية (دورة ${bem[0].year})` };
  }
  return { text: "", label: "" };
}

/* ═══════════════════════ بنية المذكرة الرسمية الكاملة ═══════════════════════ */

export interface MemoInstructionBlock {
  label: string; /* «التعليمة الأولى» */
  instruction: string; /* نص التعليمة بفعلها الإجرائي */
  source: string; /* السند (اعتمادًا على الوثيقة 2 ص61…) */
  content: string; /* المضمون المعرفي — ذهب المذكرة */
}

export interface MemoBody {
  globalCompetency: string; /* الكفاءة الشاملة */
  finalCompetency: string; /* الكفاءة الختامية */
  cluster: string; /* مركب الكفاءة */
  conceptsLine: string; /* سطر المفاهيم الأصلي */
  launch: string; /* الوضعية المشكلة الانطلاقية كاملة */
  blocks: MemoInstructionBlock[];
}

/**
 * استخراج البنية الرسمية للمذكرة الأصلية:
 * الكفاءتان + مركب الكفاءة + الوضعية الانطلاقية +
 * التعليمات الجزئية بسندها ومضامينها المعرفية.
 * هذا ما يصنع الفرق بين «مذكرة حقيقية» و«قالب عام».
 */
export function extractMemoBody(fixed: string): MemoBody | null {
  const between = (startPattern: RegExp, endPattern: RegExp, max: number): string => {
    const m = fixed.match(startPattern);
    if (!m || m.index === undefined) return "";
    const rest = fixed.slice(m.index + m[0].length);
    const end = rest.search(endPattern);
    const raw = end > 0 ? rest.slice(0, end) : rest.slice(0, max);
    return raw.replace(/\s+/g, " ").trim().slice(0, max);
  };

  const globalCompetency = between(
    /الكفاءة الشاملة\s*[:：]\s*/,
    /الكفاءة الختامية|المدة الزمنية/,
    340,
  );
  /* P6: النقطتان اختياريتان — OCR يضعهما قبل التسمية (« :الكفاءة الختامية مشيدا…») */
  const finalCompetency = between(
    /الكفاءة الختامية\s*(?:[:：]\s*)?/,
    /المدة الزمنية|النشاط|المقطع/,
    300,
  );
  /* P6-bis: النقطتان اختياريتان ويسمح بالنقطة الفاصلة — «:مركب الكفاءة الثانية .تحليل…» */
  const cluster = between(
    /مركب الكفاءة\s*[^.:：]{0,25}[.:：]?\s*/,
    /المفاهيم|المنتج|المدة/,
    260,
  );
  const conceptsLine = between(/المفاهيم الأساسية\s*[:：]?\s*/, /المنتج|مرحلة|الوضعية|مؤشر/, 200);

  /* الوضعية الانطلاقية: آخر ظهور للعنوان — نصها حتى السندات */
  let launch = "";
  const launchRe = /الوضعية المشكلة الانطلاقية\s*[:：]?\s*/g;
  let m: RegExpExecArray | null;
  let lastIdx = -1;
  while ((m = launchRe.exec(fixed)) !== null) lastIdx = m.index + m[0].length;
  if (lastIdx >= 0) {
    const rest = fixed.slice(lastIdx);
    const end = rest.search(/السندات\s*[:：]|التعليمة\s|مرحلة بناء/);
    launch = (end > 0 ? rest.slice(0, end) : rest.slice(0, 420)).replace(/\s+/g, " ").trim().slice(0, 420);
  }

  /* التعليمات الجزئية مع مضامينها المعرفية */
  const blocks: MemoInstructionBlock[] = [];
  const re = /التعليمة\s+(الأولى|الاولى|الثانية|الثالثة|الرابعة|الخامسة)\s*(?:[:：])?\s*/g;
  const hits: { label: string; start: number; textStart: number }[] = [];
  while ((m = re.exec(fixed)) !== null) {
    hits.push({ label: `التعليمة ${m[1]}`, start: m.index, textStart: m.index + m[0].length });
  }
  /* P6-ter: تعليمة بلا ترقيم أسقطه OCR — «… من :التعليمة اعتمادا على …»
     تُلتقط بشرط ألا تكون موقع تعليمة مرقمة قائمة */
  const bareRe =
    /[:：]\s*التعليمة\s+(?!(?:الأولى|الاولى|الثانية|الثالثة|الرابعة|الخامسة))/g;
  while ((m = bareRe.exec(fixed)) !== null) {
    const textStart = m.index + m[0].length;
    if (hits.some((h) => Math.abs(h.textStart - textStart) < 40)) continue;
    hits.push({ label: `التعليمة ${hits.length + 1}`, start: m.index, textStart });
  }
  hits.sort((a, b) => a.start - b.start);
  hits.forEach((h, i) => {
    const end = i + 1 < hits.length ? hits[i + 1]!.start : Math.min(h.textStart + 1000, fixed.length);
    const seg = fixed.slice(h.textStart, end).replace(/\s+/g, " ").trim();
    if (seg.length < 15) return;
    /* التعليمة تنتهي عند أول نقطتين أو استفهام؛ وما بعدها مضمون معرفي */
    const colon = seg.search(/[:：]/);
    const question = seg.search(/؟/);
    let cutAt = -1;
    if (colon > 0 && (question < 0 || colon < question)) cutAt = colon;
    else if (question > 0) cutAt = question + 1;
    let instruction = cutAt > 0 ? seg.slice(0, cutAt).trim() : seg.slice(0, 150);
    let content = cutAt > 0 ? seg.slice(cutAt).replace(/^[:：]\s*/, "").trim() : "";
    if (instruction.length > 170) instruction = instruction.slice(0, 170).trim();
    /* السند داخل التعليمة */
    const srcM = instruction.match(
      /(?:اعتماد[اى]?\s*على|استناد[اى]?\s*(?:إلى|الى)|انطلاق[اى]?\s*من|بالاستناد\s*(?:إلى|الى))\s*([^،.؟:]{3,80})/,
    );
    let source = srcM ? srcM[1]!.trim() : "";
    /* لا يبتلع السندُ التعليمةَ: قصّه عند أول فعل إجرائي */
    const verbCut = source.search(
      /\s(?:استخلص|استنتج|اذكر|ذكر|عرف|عرّف|تعريف|حدد|تحديد|أبرز|ابرز|علل|قارن|فسر|تفسير|استخرج|ارسم|اكتب|صنف|صن ف|اجمع|اقترح|بين|وضح|أنجز|أكمل|املأ|هات|استعمل|حلل|اقرأ|لاحظ|استرجع|استدل|عدد|استعين)(?=\s|$)/,
    );
    if (verbCut > 3) source = source.slice(0, verbCut).trim();
    /* نظافة المضمون من بقايا البنية */
    content = content
      .replace(/مؤشرات الكفاءة\s*[:：]?/g, " ")
      .replace(/الوضعية المشكلة( الجزئية)?( الانطلاقية)?\s*[:：]/g, " ")
      .replace(/مرحلة (الانطلاق|بناء التعلمات|التقويم)\s*[:：]?/g, " ")
      .trim();
    if (content.length > 400) content = content.slice(0, 400).trim() + "…";
    if (instruction.length >= 18) {
      blocks.push({ label: h.label, instruction, source, content });
    }
  });

  if (!globalCompetency && !launch && blocks.length === 0) return null;
  return { globalCompetency, finalCompetency, cluster, conceptsLine, launch, blocks };
}

/* ═══════════════════════ التجميع ═══════════════════════ */

export function buildKitFacts(level: string, subject: string, topic: string, segment?: string): KitFacts {
  const memos = bestMemos(topic, subject, level, segment, 2);
  const memo = memos[0] ?? null;
  const refs = matchingRefs(topic, subject, level);
  const bem = matchingBem(topic, subject);
  const subjectKey = subjectKeyOf(subject);
  const levelShort = levelShortOf(level);

  const fixedMemo = memo ? fixedOf(memo).fixed : "";
  const refsText = refs.map((r) => cleanOcrNoise(fixMemoOcr(r.text))).join("\n");
  const contextAll = `${fixedMemo} ${refsText} ${bem.map((b) => b.context).join(" ")}`;

  const concepts = extractConcepts(fixedMemo, refsText, topic);
  /* الأعلام: من مذكرة الوضعية أو وضعيات BEM المطابقة حصرًا —
     (المراجع قد تنتمي لوضعية مجاورة: بولينياك لا يجلس في حصة الثورة!) */
  const bemText = bem.map((b) => `${b.context} ${b.instruction}`).join(" ");
  const exactRefText = refs.filter((r) => r.topic === topic).map((r) => r.text).join(" ");
  const figures = [
    ...new Set([
      ...scanBank(fixedMemo, FIGURES_BANK, 6),
      ...scanBank(bemText, FIGURES_BANK, 4),
      ...scanBank(exactRefText, FIGURES_BANK, 4),
    ]),
  ].slice(0, 6);
  const memoPlaces = scanBank(fixedMemo, PLACES_BANK, 8);
  const places =
    memoPlaces.length >= 3
      ? memoPlaces
      : [...new Set([...memoPlaces, ...scanBank(refsText, PLACES_BANK, 8)])].slice(0, 8);
  const instructions = extractInstructions(fixedMemo, refsText);
  const definitions = extractDefinitions(fixedMemo, concepts);
  const keyPoints = extractKeyPoints(fixedMemo, refsText, concepts, figures, places);
  /* إثراء: نقاط من ثاني أفضل مذكرة مطابقة إذا شحّت الأولى */
  if (keyPoints.length < 3 && memos[1]) {
    const alt = fixedOf(memos[1]).fixed;
    const extra = extractKeyPoints(alt, "", concepts, figures, places);
    for (const p of extra) {
      if (keyPoints.length >= 5) break;
      if (!keyPoints.some((k) => normalizeAr(k).slice(0, 20) === normalizeAr(p).slice(0, 20))) keyPoints.push(p);
    }
  }
  const dates = matchingDates(topic, contextAll, subjectKey);
  const questions = extractQuestions(refsText, fixedMemo, concepts);
  const source = extractSourceExcerpt(refs, fixedMemo, bem);
  const memoBody = memo ? extractMemoBody(fixedMemo) : null;

  const sourceLabel = memo
    ? `مذكرة رقم ${memo.memoNum} (${memo.subject}) + الوضعيات المرجعية`
    : refs.length > 0
      ? "الوضعيات المرجعية المطابقة"
      : bem.length > 0
        ? "وضعيات BEM الرسمية"
        : "";

  return {
    found: memo !== null || refs.length > 0 || bem.length > 0,
    sourceLabel,
    topic,
    subjectKey,
    levelShort,
    competency: memo ? fixMemoOcr(memo.competency).slice(0, 140) : "",
    concepts,
    instructions,
    definitions,
    keyPoints,
    dates,
    figures,
    places,
    questions,
    sourceExcerpt: source.text,
    bem,
    memoBody,
  };
}

/** قسم موجّهات: بنية المذكرة الأصلية — ليقلدها الـAI بحذافيرها */
export function memoBodyPromptSection(input: {
  topic: string;
  subject: string;
  level: string;
  segment?: string;
}): string {
  const facts = buildKitFacts(input.level, input.subject, input.topic, input.segment);
  const b = facts.memoBody;
  if (!b || (!b.launch && b.blocks.length === 0)) return "";
  const lines: string[] = ["\n## ═══ البنية الرسمية من مذكرة الميدان المطابقة — قلّدها بحذافيرها ═══"];
  if (b.globalCompetency) lines.push(`الكفاءة الشاملة: ${b.globalCompetency}`);
  const finalComp = b.finalCompetency || facts.competency;
  if (finalComp) lines.push(`الكفاءة الختامية: ${finalComp}`);
  if (b.cluster) lines.push(`مركب الكفاءة: ${b.cluster}`);
  if (b.conceptsLine) lines.push(`المفاهيم الأساسية: ${b.conceptsLine}`);
  const launch = b.launch || facts.sourceExcerpt;
  if (launch) lines.push(`\nالوضعية المشكلة الانطلاقية (الأصلية — لا تعد عليها بديلًا إلا بتطوير أدق):\n${launch.slice(0, 400)}`);
  if (b.blocks.length > 0) {
    lines.push("\nالتعليمات الجزئية بسندها ومضامينها المعرفية (الأصلية — عمّقها ولا تلغها):");
    for (const blk of b.blocks) {
      lines.push(`- ${blk.instruction}${blk.source ? ` [السند: ${blk.source}]` : ""}`);
      if (blk.content) lines.push(`  المضمون المعرفي: ${blk.content}`);
    }
  }
  return lines.join("\n") + "\n";
}
