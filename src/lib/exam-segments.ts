import { SITUATIONS } from "@/data/situations";

type LevelKey = keyof typeof SITUATIONS;
type SubjectKey = "sub-hist" | "sub-geo" | "sub-civ";

export function examLevelShort(level: string): LevelKey | "" {
  if (/الأولى|الاولى|1AM/.test(level)) return "1AM";
  if (/الثانية|2AM/.test(level)) return "2AM";
  if (/الثالثة|3AM/.test(level)) return "3AM";
  if (/الرابعة|4AM/.test(level)) return "4AM";
  return "";
}

function subjectKey(subject: string): SubjectKey | "" {
  if (/تاريخ/.test(subject)) return "sub-hist";
  if (/جغراف/.test(subject)) return "sub-geo";
  if (/مدني/.test(subject)) return "sub-civ";
  return "";
}

function arabicOrdinal(value: string): number {
  const s = value.trim();
  if (/^(?:الأول|الاول|1|١)$/.test(s)) return 0;
  if (/^(?:الثاني|الثانى|2|٢)$/.test(s)) return 1;
  if (/^(?:الثالث|3|٣)$/.test(s)) return 2;
  return -1;
}

/**
 * يطابق اسم المقطع المطبع مطابقة تامة داخل مفتاح المستوى + المادة.
 * لا يستخدم includes للانتماء؛ الاسم الجزئي/المجهول يعود -1 ليُعرض
 * كمقطع غير مصنف بدل نسخه خطأً إلى الفصول الثلاثة.
 */
export interface CustomExamConcept {
  title: string;
  subject: "التاريخ" | "الجغرافيا" | "التربية المدنية";
}

/**
 * سطر المفهوم المخصص يُوسم بمادة صريحة في الورقة المشتركة.
 * لا نستنتج المادة من contains/كلمة داخل العنوان ولا نوزع الأسطر بالتناوب.
 */
export function parseCustomExamConcepts(
  lines: string[],
  combined: boolean,
  singleSubject: string,
): { concepts: CustomExamConcept[]; error?: string } {
  const concepts: CustomExamConcept[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const split = line.match(/^(التاريخ|الجغرافيا|التربية المدنية)\s*[:：—-]\s*(.+)$/);
    if (split) {
      const subject = split[1] as CustomExamConcept["subject"];
      const title = split[2]!.trim();
      if (!title) return { concepts: [], error: `اكتب المفهوم بعد اسم المادة في السطر «${line}».` };
      if (combined && subject === "التربية المدنية") return { concepts: [], error: "الورقة المشتركة تقبل التاريخ والجغرافيا فقط؛ التربية المدنية لها اختبار مستقل." };
      if (!combined && subject !== singleSubject) return { concepts: [], error: `السطر «${line}» لمادة مختلفة عن الاختيار (${singleSubject}).` };
      concepts.push({ title, subject });
      continue;
    }
    if (combined) {
      return { concepts: [], error: `حدّد مادة كل سطر هكذا: «التاريخ: ${line}» أو «الجغرافيا: ${line}»؛ لا أوزّعها بالتخمين.` };
    }
    concepts.push({ title: line, subject: singleSubject as CustomExamConcept["subject"] });
  }
  if (concepts.length === 0) return { concepts: [], error: "أدخل مفهومًا واحدًا على الأقل." };
  if (combined) {
    const missing = (["التاريخ", "الجغرافيا"] as const).filter((subject) => !concepts.some((c) => c.subject === subject));
    if (missing.length) return { concepts: [], error: `الاختبار مشترك؛ أضف مفهومًا واحدًا على الأقل من ${missing.join(" و")}.` };
  }
  const seen = new Set<string>();
  for (const item of concepts) {
    const key = `${item.subject}\\u0000${item.title}`;
    if (seen.has(key)) return { concepts: [], error: `المفهوم «${item.title}» مكرر في مادة ${item.subject}.` };
    seen.add(key);
  }
  return { concepts };
}

export function segmentOrderForLesson(unit: string, subject: string, level: string): number {
  const short = examLevelShort(level);
  const sid = subjectKey(subject);
  if (!short || !sid || !unit.trim()) return -1;

  const names = Object.keys(SITUATIONS[short]?.[sid] ?? {});
  const raw = unit.trim().replace(/\s+/g, " ");
  const ordinalOnly = raw.match(/^المقطع\s+(الأول|الاول|الثاني|الثانى|الثالث|[1-3١-٣])$/);
  if (ordinalOnly) return arabicOrdinal(ordinalOnly[1]!);

  const withoutPrefix = raw.replace(/^المقطع\s+(?:الأول|الاول|الثاني|الثانى|الثالث|[1-3١-٣])\s*[:：—-]\s*/, "");
  const normalized = withoutPrefix
    .replace(/\s*\(\s*\d+\s*(?:سا|ساعات|ساعة)\s*\)\s*$/u, "")
    .trim()
    .replace(/\s+/g, " ");
  return names.findIndex((officialName) => officialName === normalized);
}
