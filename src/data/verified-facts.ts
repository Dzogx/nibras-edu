/**
 * ═════════════════════════════════════════════════════════
 * بنك الحقائق الموثقة — صمام أمان ضد أخطاء الذكاء الاصطناعي
 *
 * المبدأ: كل تاريخ أو حدث جوهري في منهاج الاجتماعيات
 * الجزائري يجب أن يكون هنا. يُحقن في كل موجّه توليد
 * بوصفه "الحقيقة الوحيدة المعتمدة" — فلا يخترع الـAI
 * تواريخ من ذاكرته العامة.
 *
 * المصدر: المخطط السنوي الرسمي 2022 + الكتاب المدرسي
 * + وضعيات BEM الرسمية (2007-2024).
 * ═════════════════════════════════════════════════════════
 */

export interface VerifiedFact {
  /** التاريخ أو الرقم الدقيق */
  value: string;
  /** الحدث أو المفهوم */
  event: string;
  /** الفترة الدراسية */
  era: string;
  /** أخطاء شائعة يجب رفضها */
  commonErrors?: string[];
}

export const VERIFIED_FACTS: VerifiedFact[] = [
  /* ═══ التاريخ الوطني الجزائري ═══ */
  { value: "1830", event: "الاحتلال الفرنسي للجزائر (5 جويلية 1830)", era: "المقاومات الشعبية", commonErrors: ["1831", "1848", "1930"] },
  { value: "1954", event: "اندلاع الثورة التحريرية — بيان أول نوفمبر 1954", era: "الثورة التحريرية", commonErrors: ["1919", "1953", "1962", "1924", "1945"] },
  { value: "1956", event: "مؤتمر الصومام (20 أوت 1956)", era: "الثورة التحريرية", commonErrors: ["1954", "1957", "1962"] },
  { value: "1945", event: "مجازر 8 ماي 1945 (سطيف، قالمة، خراطة)", era: "الحركة الوطنية", commonErrors: ["1944", "1954", "1946"] },
  { value: "1962", event: "استرجاع الاستقلال — 5 جويلية 1962", era: "الثورة التحريرية", commonErrors: ["1961", "1963", "1954"] },
  { value: "1962", event: "اتفاقيات إيفيان ووقف القتال — 19 مارس 1962", era: "الثورة التحريرية", commonErrors: ["1961", "1960"] },
  { value: "1954-1962", event: "مدة الثورة التحريرية (7 سنوات ونصف)", era: "الثورة التحريرية", commonErrors: ["1954-1960", "1950-1962"] },
  { value: "1830-1962", event: "مدة الاحتلال الفرنسي (132 سنة)", era: "الاحتلال والمقاومة", commonErrors: ["130 سنة", "140 سنة"] },

  /* ═══ الحركة الوطنية ═══ */
  { value: "1926", event: "تأسيس نجم شمال إفريقيا (باريس)", era: "الحركة الوطنية", commonErrors: ["1924", "1937", "1946"] },
  { value: "1937", event: "تأسيس حزب الشعب الجزائري (PPA)", era: "الحركة الوطنية", commonErrors: ["1926", "1946", "1936"] },
  { value: "1947", event: "منظمة خاصة (OS) — تأسيسها السري", era: "الحركة الوطنية", commonErrors: ["1945", "1950", "1946"] },
  { value: "1954", event: "تأسيس اللجنة الثورية للوحدة والعمل (CRUA) وتقسيم الجزائر إلى مناطق", era: "الثورة التحريرية", commonErrors: ["1953", "1955"] },

  /* ═══ التاريخ العام ═══ */
  { value: "1914-1918", event: "الحرب العالمية الأولى", era: "التاريخ العام", commonErrors: ["1914-1919", "1915-1918", "1914-1917"] },
  { value: "1939-1945", event: "الحرب العالمية الثانية", era: "التاريخ العام", commonErrors: ["1939-1944", "1940-1945", "1939-1946"] },
  { value: "1945", event: "تأسيس هيئة الأمم المتحدة (الأمم المتحدة)", era: "ما بعد الحرب", commonErrors: ["1944", "1946", "1919"] },
  { value: "1947", event: "تقسيم فلسطين (قرار 181)", era: "القضية الفلسطينية", commonErrors: ["1945", "1948", "1946"] },
  { value: "1948", event: "إعلان قيام دولة إسرائيل والنكبة الفلسطينية", era: "القضية الفلسطينية", commonErrors: ["1947", "1949", "1945"] },
  { value: "1917", event: "وعد بلفور", era: "القضية الفلسطينية", commonErrors: ["1916", "1918", "1920"] },
  { value: "1947-1991", event: "الحرب الباردة", era: "التاريخ المعاصر", commonErrors: ["1945-1991", "1950-1991", "1947-1989"] },
  { value: "1949", event: "تأسيس حلف شمال الأطلسي (الناتو)", era: "الحرب الباردة", commonErrors: ["1948", "1950", "1945"] },
  { value: "1955", event: "مؤتمر باندونغ", era: "الحرب الباردة", commonErrors: ["1954", "1956", "1960"] },
  { value: "1955", event: "انضمام الجزائر للأمم المتحدة", era: "الجزائر المستقلة", commonErrors: ["1962", "1954", "1963"] },
  { value: "1963", event: "أول دستور جزائري", era: "الجزائر المستقلة", commonErrors: ["1962", "1964", "1965"] },
  { value: "1963", event: "تأسيس منظمة الوحدة الإفريقية (أديس أبابا)", era: "التاريخ المعاصر", commonErrors: ["1962", "1964", "1965"] },
  { value: "1969", event: "تأسيس منظمة المؤتمر الإسلامي", era: "التاريخ المعاصر", commonErrors: ["1968", "1970", "1971"] },
  { value: "1962", event: "تأسيس منظمة الأقطار العربية المصدرة للبترول (أوابك)", era: "التاريخ المعاصر", commonErrors: ["1960", "1963"] },
  { value: "1960", event: "تأسيس منظمة الأقطار العربية المصدرة للبترول (أوابك الدولية)", era: "التاريخ المعاصر", commonErrors: ["1962", "1961"] },

  /* ═══ التاريخ القديم والإسلامي ═══ */
  { value: "632", event: "وفاة الرسول ﷺ", era: "التاريخ الإسلامي", commonErrors: ["630", "633", "634"] },
  { value: "647", event: "أول حملة إسلامية على شمال إفريقيا", era: "الفتوحات", commonErrors: ["640", "650", "655"] },
  { value: "670", event: "تأسيس القيروان (عقبة بن نافع)", era: "الفتوحات", commonErrors: ["668", "672", "675"] },
  { value: "711", event: "الفتح الإسلامي للأندلس (طارق بن زياد)", era: "الفتوحات", commonErrors: ["710", "712", "720"] },
  { value: "756", event: "تأسيس الإمارة الأموية بالأندلس (عبد الرحمن الداخل)", era: "التاريخ الإسلامي", commonErrors: ["755", "760", "750"] },
  { value: "909", event: "تأسيس الدولة الفاطمية", era: "التاريخ الإسلامي", commonErrors: ["908", "910", "893"] },
  { value: "972", event: "تأسيس الدولة الزيرية (بلكين بن زيري)", era: "التاريخ الإسلامي", commonErrors: ["970", "973", "975"] },
  { value: "1014", event: "تأسيس الدولة الحمادية", era: "التاريخ الإسلامي", commonErrors: ["1015", "1010", "1007"] },
  { value: "1516", event: "تأسيس الدولة الجزائرية الحديثة (الأخوين بربروس)", era: "التاريخ الحديث", commonErrors: ["1515", "1517", "1520"] },
  { value: "1518", event: "انضمام الجزائر للدولة العثمانية", era: "التاريخ الحديث", commonErrors: ["1516", "1520", "1525"] },

  /* ═══ الجغرافيا ═══ */
  { value: "2.381.741 كم²", event: "مساحة الجزائر", era: "الجغرافيا الوطنية", commonErrors: ["2.381.000", "2.4 مليون كم²"] },
  { value: "48 ولاية", event: "عدد ولايات الجزائر", era: "الجغرافيا الوطنية", commonErrors: ["45", "50", "58"] },
  { value: "1541 كم", event: "طول الساحل الجزائري", era: "الجغرافيا الوطنية", commonErrors: ["1200 كم", "1600 كم"] },
  { value: "6 دول", event: "الدول المجاورة للجزائر برًّا", era: "الجغرافيا الوطنية", commonErrors: ["5 دول", "7 دول"] },
  { value: "3002 م", event: "أعلى قمة في الجزائر (طهرات الجبال، الأهقار)", era: "التضاريس", commonErrors: ["2900 م", "3100 م"] },
  { value: "20% و80%", event: "القسم الشمالي يمثل 20% والقسم الجنوبي 80% من مساحة الجزائر", era: "الجغرافيا الوطنية" },
  { value: "3.1%", event: "نسبة الأراضي الصالحة للزراعة من إجمالي مساحة الجزائر", era: "الجغرافيا الوطنية" },
  { value: "46 مليون نسمة", event: "عدد سكان الجزائر سنة 2023 (ارتفع من 40 مليون سنة 2016)", era: "الجغرافيا الوطنية" },
  { value: "1300 كم", event: "الطريق السيار شرق–غرب ومسافته 1300 كم بغلاف مالي يتجاوز 1300 مليار دج", era: "الجغرافيا الوطنية" },
  { value: "110 سدود", event: "المواقع الملائمة لبناء السدود في الجزائر — منها 50 سدًا كبيرًا", era: "الجغرافيا الوطنية" },
  { value: "5 جوان", event: "اليوم العالمي للبيئة المصادف لـ 5 جوان من كل سنة", era: "الجغرافيا الوطنية" },

  /* ═══ التربية المدنية ═══ */
  { value: "2020", event: "التعديل الدستوري الأخير في الجزائر", era: "التربية المدنية", commonErrors: ["2019", "2021", "2016"] },
  { value: "1963", event: "أول دستور جزائري (بعد الاستقلال)", era: "التربية المدنية", commonErrors: ["1962", "1964"] },
  { value: "1948", event: "الإعلان العالمي لحقوق الإنسان (10 ديسمبر)", era: "التربية المدنية", commonErrors: ["1945", "1946", "1950"] },
  { value: "1989", event: "اتفاقية حقوق الطفل", era: "التربية المدنية", commonErrors: ["1988", "1990"] },
  { value: "6 درجات", event: "درجات القانون في الجزائر: الدستور، المعاهدات، القوانين، الأوامر، المراسيم، التعليمات", era: "التربية المدنية" },
  { value: "3 حقوق", event: "حقوق التلميذ في المدرسة: التعليم المجاني والرعاية الصحية والنقل", era: "التربية المدنية" },
];

/** بناء قسم الحقائق الموثقة للموجّهات — يُحقن في كل توليد */
export function verifiedFactsPromptSection(subject?: string): string {
  const isHistory = /تاريخ/.test(subject ?? "");
  const isCivics = /مدني/.test(subject ?? "");
  const relevant = isHistory
    ? VERIFIED_FACTS.filter((f) => /التاريخ|الثورة|الحركة|الفتوح|الإسلامي|الحديث|القديم|معاصر|عام|الحرب|الحرب الباردة|ما بعد|القضية|الجزائر المستقلة/.test(f.era))
    : isCivics
      ? VERIFIED_FACTS.filter((f) => /المدنية|الجزائر المستقلة|ما بعد/.test(f.era))
      : VERIFIED_FACTS; /* الجغرافيا: كل الحقائق (قد يحتاجها للسياق) */

  if (relevant.length === 0) return "";

  const lines = relevant
    .map((f) => `- ${f.event}: **${f.value}**${f.commonErrors ? ` (ليس: ${f.commonErrors.join("، ")})` : ""}`)
    .join("\n");

  return `
## ═══ حقائق موثقة — الحقيقة الوحيدة المعتمدة (لا تجانبها إطلاقًا) ═══
هذه التواريخ والأرقام موثقة من المخطط السنوي الرسمي 2022 وكتب وزارة التربية الوطنية.
أي تاريخ أو رقم تكتبه يجب أن يطابق هذه القائمة حرفيًا:
${lines}

⚠️ ممنوع منعًا باتًا اختراع أي تاريخ أو رقم غير مذكور أعلاه — إن لم تكن متأكدًا من تاريخ، اكتب "…" بدلًا من رقم خاطئ.
`;
}

/**
 * فاحص الحقائق — يفحص نصًّا مولَّدًا ضد البنك ويعيد الأخطاء
 * (للاستعمال في التحقق بعد التوليد أو في تحذير الأستاذ)
 */
export function checkFacts(text: string): { event: string; expected: string; found: string }[] {
  const errors: { event: string; expected: string; found: string }[] = [];
  for (const fact of VERIFIED_FACTS) {
    if (!fact.commonErrors) continue;
    for (const wrong of fact.commonErrors) {
      /* هل يرد التاريخ الخاطئ ملاصقًا لكلمة من الحدث؟ */
      const keywords = fact.event
        .split(/[\s()\-—،]/)
        .filter((w) => w.length > 3)
        .slice(0, 4)
        .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("|");
      if (!keywords) continue;
      const pattern = new RegExp(`${wrong}[^.]{0,80}(${keywords})`, "u");
      const reverse = new RegExp(`(${keywords})[^.]{0,80}${wrong}`, "u");
      if (pattern.test(text) || reverse.test(text)) {
        errors.push({ event: fact.event, expected: fact.value, found: wrong });
        break;
      }
    }
  }
  return errors;
}

/* ============================================================
 * الأساس المعرفي من مراجع الأستاذ — لا اختراع خارجها
 *
 * المبدأ: كل توليد يستمد حقائقه من:
 * 1. وضعيات BEM الرسمية المطابقة للموضوع (تواريخ موثقة)
 * 2. المذكرات المرجعية الـ179 المطابقة (محتوى حقيقي)
 * 3. قائمة الحقائق الحرجة (صمام الأمان الأخير فقط)
 * ============================================================ */

import { BEM_SITUATIONS } from "./bem-exams";
import { REFERENCE_SITUATIONS } from "./reference-situations";
import { contentWords, normalizeAr } from "@/lib/arabic";

/** استخراج التواريخ والأرقام من نص */
function extractDates(text: string): string[] {
  const matches = text.match(/\b(1[0-9]\d{2}|20[0-2]\d)\b/g);
  return matches ? [...new Set(matches)] : [];
}

/** وضعيات BEM المطابقة للموضوع — تواريخها موثقة رسميًا */
function matchingBem(topic: string, subject?: string): { year: number; context: string; sources: string; dates: string[] }[] {
  const words = contentWords(topic);
  if (words.length === 0) return [];
  /* (unused: kept for future matching) */
  return BEM_SITUATIONS
    .filter((b) => {
      if (subject && !subject.includes(b.subject)) return false;
      const bNorm = normalizeAr(`${b.topics.join(" ")} ${b.context}`);
      return words.some((w) => bNorm.includes(w));
    })
    .slice(0, 3)
    .map((b) => ({
      year: b.year,
      context: b.context.slice(0, 200),
      sources: b.sources.slice(0, 200),
      dates: extractDates(`${b.context} ${b.sources} ${b.instruction}`),
    }));
}

/** مذكرات مرجعية مطابقة — محتواها حقيقي من الميدان */
function matchingReferences(topic: string, subject: string, level: string): string[] {
  const words = contentWords(topic);
  const subjectKey = /جغراف/.test(subject) ? "geography" : /مدني/.test(subject) ? "civics" : "history";
  const levelShort = /أولى|1/.test(level) ? "1AM" : /ثانية|2/.test(level) ? "2AM" : /ثالثة|3/.test(level) ? "3AM" : /الرابعة|4/.test(level) ? "4AM" : "";
  return REFERENCE_SITUATIONS
    .filter((r) => r.subject === subjectKey && r.level === levelShort)
    .filter((r) => {
      const rNorm = normalizeAr(r.text);
      return words.some((w) => rNorm.includes(w));
    })
    .slice(0, 2)
    .map((r) => r.text.slice(0, 250));
}

/**
 * الأساس المعرفي الكامل للوضعية — من مراجع الأستاذ حصرًا:
 * وضعيات BEM المطابقة (تواريخ رسمية) + مذكرات مطابقة (محتوى ميداني)
 * + صمام الحقائق الحرجة (التواريخ التي لا تحتمل الخطأ أبدًا).
 */
export function knowledgeGrounding(input: {
  topic: string;
  subject: string;
  level: string;
}): string {
  const { topic, subject, level } = input;
  const bems = matchingBem(topic, subject);
  const refs = matchingReferences(topic, subject, level);
  const isHistory = /تاريخ/.test(subject);

  const parts: string[] = [];

  if (bems.length > 0) {
    const bemText = bems
      .map((b) => `  دورة ${b.year}: ${b.context}... (التواريخ الموثقة في هذه الوضعية: ${b.dates.join("، ") || "—"})`)
      .join("\n");
    parts.push(`### وضعيات BEM الرسمية المطابقة (تواريخها موثقة — استعملها حصرًا):\n${bemText}`);
  }

  if (refs.length > 0) {
    parts.push(`### مذكرات مرجعية مطابقة من الميدان:\n${refs.map((r) => `  «${r}...`).join("\n")}`);
  }

  /* صمام الحقائق الحرجة — فقط للتواريخ التي لا تحتمل الخطأ */
  const critical = isHistory
    ? VERIFIED_FACTS.filter((f) =>
        /الثورة التحريرية|الاحتلال|الاستقلال|الحرب العالمية|بيان أول نوفمبر|مؤتمر الصومام|إيفيان|مجازر|الحركة الوطنية|بلفور|فلسطين/.test(f.event),
      )
    : [];
  if (critical.length > 0) {
    parts.push(
      `### تواريخ حرجة (لا تحتمل الخطأ — راجعها دائمًا):\n${critical
        .map((f) => `  ${f.event}: ${f.value}`)
        .join("\n")}`,
    );
  }

  if (parts.length === 0) return "";

  return `\n## ═══ الأساس المعرفي من مراجعك — لا تخترع خارجها ═══\nكل تاريخ أو حدث أو رقم تكتبه يجب أن يكون من المصادر أدناه حصرًا:\n\n${parts.join("\n\n")}\n\n⚠️ إن لم تجد التاريخ في هذه المراجع: اكتب "…" أو أحِل إلى الكتاب المدرسي — لا تخترع رقمًا من ذاكرتك.\n`;
}

/** جدول السكان الحقيقي من PDF التقويم الميداني (الجغرافيا 4AM — الوضعية الثانية):
 *  «إليك جدولًا يمثل تطور عدد السكان» — القيم كما تُطبع في النموذج حرفيًا (2018=41 كما يطبعه). */
export const POPULATION_SERIES_TABLE = {
  years: ["2016", "2017", "2018", "2019", "2020", "2021", "2022", "2023"],
  values: ["40", "41", "41", "42.7", "43", "44", "45", "46"],
  origin: "التقويم التحصيلي الثاني — الجغرافيا 4م (PDF الميدان)",
} as const;
