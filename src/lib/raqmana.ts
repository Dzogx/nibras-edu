/* ============================================================
 * تحليل ملف الرقمنة الرسمي (حجز النقاط) — PDF متعدد الأفواج
 * البنية المكتشفة من ملف حقيقي (مديرية ورقلة 2025-2026):
 * كل مجموعة صفحات = فوج × مادة: [قائمة، تتمة، نقاط، تتمة]
 * والترويسة على صفحات النقاط: المستوى + رقم الفوج + المادة.
 * ============================================================ */

export interface RaqmanaSection {
  /** المستوى: 2AM مثلًا */
  level: string;
  levelName: string;
  fouj: number;
  /** اسم القسم: 2/1 */
  className: string;
  students: string[];
}

export interface RaqmanaResult {
  sections: RaqmanaSection[];
  /** الفصل من الترويسة (1-3) أو null */
  semester: 1 | 2 | 3 | null;
}

/* ── تنظيف الأسماء من شوائب الخط ── */

/**
 * كلمات لا تُدمج مع ما قبلها: روابط حقيقية وأسماء أولى قصيرة شائعة
 * (حتى لا يتحول «علي ياسين» إلى «عليياسين»)
 */
const NO_MERGE_BEFORE = new Set([
  "عبد", "بن", "الله", "و",
  "علي", "عمر", "حسن", "أنس", "انس", "زين", "حمو", "سعد",
]);

/**
 * تنظيف اسم من ملف الرقمنة:
 * - دمج المقطع المكسور قبل المقطع اليائي ("خو يلدات" → "خويلدات"، "عبد الرح يم" → "عبد الرحيم")
 * - يي → ي (شديية → شديدة، زكريياء → زكرياء)
 * - الء → لاء (عالء → علاء)
 * - الديين → الدين
 */
export function cleanRaqmanaName(raw: string): string {
  let name = raw.replace(/[\n\r]+/g, " ").replace(/\s+/g, " ").trim();

  /* دمج المقاطع المكسورة: مقطع قصير (≤3) يليه مقطع يبدأ بـ«ي» */
  const tokens = name.split(" ");
  const merged: string[] = [];
  for (const tok of tokens) {
    const prev = merged[merged.length - 1];
    const isFragment =
      prev !== undefined &&
      !NO_MERGE_BEFORE.has(prev) &&
      (prev.length <= 3 || (prev.startsWith("ال") && prev.length <= 5));
    if (prev !== undefined && isFragment && tok.startsWith("ي") && tok.length >= 2) {
      merged[merged.length - 1] = prev + tok;
    } else {
      merged.push(tok);
    }
  }
  name = merged.join(" ");

  /* إصلاحات خط الرقمنة الشائعة */
  name = name
    .replace(/يي/g, "ي")
    .replace(/الء/g, "لاء")
    .replace(/الديين/g, "الدين")
    .replace(/احالم/g, "آمال")
    .replace(/\s+/g, " ")
    .trim();

  return name;
}

/* ── التعرف على الترويسة ── */

const LEVELS: { pattern: RegExp; id: string; name: string }[] = [
  { pattern: /أولى|اaulى|أولي/, id: "1AM", name: "السنة الأولى متوسط" },
  { pattern: /ثان ية متوسط|الثانية/, id: "2AM", name: "السنة الثانية متوسط" },
  { pattern: /ثالثة متوسط|الثالثة/, id: "3AM", name: "السنة الثالثة متوسط" },
  { pattern: /رابعة متوسط|الرابعة/, id: "4AM", name: "السنة الرابعة متوسط" },
];

function detectLevel(text: string): string | null {
  for (const lv of LEVELS) {
    if (lv.pattern.test(text)) return lv.id;
  }
  return null;
}

function detectFouj(text: string): number | null {
  // «متوسط1» / «متوسط 4» مباشرة بعد المستوى
  const direct = /متوسط\s*:?\s*(\d)/.exec(text);
  if (direct) return Number(direct[1]);
  // أو «الفوج الرتبويي4»
  const foujLine = /الفوج الر?ت?ب?ويي?\s*:?\s*(\d)/.exec(text);
  if (foujLine) return Number(foujLine[1]);
  return null;
}

/* ── استخراج الطلاب من صفحة قائمة ── */

const STUDENT_ROW = /(1\d{14,16})\s*([\u0600-\u06FF][\u0600-\u06FF\s\u0640]*?)\s*(\d{4}-\d{2}-\d{2})/g;

function extractStudents(pageText: string): string[] {
  const out: string[] = [];
  let m: RegExpExecArray | null;
  STUDENT_ROW.lastIndex = 0;
  while ((m = STUDENT_ROW.exec(pageText)) !== null) {
    const name = cleanRaqmanaName(m[2] ?? "");
    if (name.length >= 3) out.push(name);
  }
  return out;
}

function isRosterPage(text: string): boolean {
  return text.includes("اللقب") || (text.includes("رقم التعر") && /1\d{14,16}/.test(text));
}

function isMarksPage(text: string): boolean {
  return text.includes("التقدييرات") || text.includes("التقديرات");
}

/**
 * تحليل نصوص صفحات ملف الرقمنة (PDF) إلى أقسام فريدة بقوائمها.
 * كل مجموعة [قوائم… ثم صفحات نقاط] تُغلق عند أول صفحة نقاط،
 * وكل (مستوى + فوج) يُدمج مرة واحدة (المادتان لنفس الفوج = نفس التلاميذ).
 */
export function parseRaqmanaPages(pages: string[]): RaqmanaResult {
  const bySection = new Map<string, RaqmanaSection>();
  const seenNames = new Map<string, Set<string>>();
  let pendingStudents: string[] = [];
  let semester: 1 | 2 | 3 | null = null;

  const closePending = (headerText: string) => {
    if (pendingStudents.length === 0) return;
    const level = detectLevel(headerText);
    const fouj = detectFouj(headerText);
    if (!level || !fouj) {
      pendingStudents = [];
      return;
    }
    const levelName = LEVELS.find((l) => l.id === level)?.name ?? level;
    const key = `${level}-${fouj}`;
    const section =
      bySection.get(key) ??
      ({ level, levelName, fouj, className: `${level.split("")[0]}/${fouj}`, students: [] } as RaqmanaSection);
    const seen = seenNames.get(key) ?? new Set<string>();
    for (const name of pendingStudents) {
      if (!seen.has(name)) {
        seen.add(name);
        section.students.push(name);
      }
    }
    seenNames.set(key, seen);
    bySection.set(key, section);
    pendingStudents = [];
  };

  for (const text of pages) {
    /* الفصل من أول ترويسة تذكره */
    if (semester === null) {
      const sem = /الفصل ال(أول|ثاني|ثالث)/.exec(text);
      if (sem) {
        semester = sem[1] === "أول" ? 1 : sem[1] === "ثاني" ? 2 : 3;
      }
    }

    if (isMarksPage(text)) {
      closePending(text);
    } else if (isRosterPage(text)) {
      pendingStudents.push(...extractStudents(text));
    }
  }
  /* قوائم بلا صفحة نقاط بعدها (ملف ناقص) — نغلقها بما استُخرج */
  if (pendingStudents.length > 0 && bySection.size === 0) {
    // لا ترويسة إطلاقًا: أرجعها قسمًا واحدًا بلا اسم إن أمكن
    closePending(pages[pages.length - 1] ?? "");
  }

  const sections = [...bySection.values()].sort(
    (a, b) => a.level.localeCompare(b.level) || a.fouj - b.fouj,
  );
  return { sections, semester };
}
