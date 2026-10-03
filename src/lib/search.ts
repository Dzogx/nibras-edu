/** أدوات البحث الشامل — تطبيع عربي وأنواع النتائج */

const DIACRITICS = /[\u064B-\u065F\u0670\u0640]/g; // تشكيل + تطويل

/** تطبيع نص للبحث الفوري (عربي + لاتيني) */
export function normalizeArabic(text: string): string {
  return text
    .replace(DIACRITICS, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .toLowerCase()
    .trim();
}

export function searchMatches(haystack: string, needle: string): boolean {
  return normalizeArabic(haystack).includes(needle);
}

export interface SearchResults {
  query: string;
  lessons: { id: string; title: string; unit: string; subject: string; level: string }[];
  resources: { id: string; type: string; title: string; lessonId: string | null; lessonTitle: string | null }[];
  students: { gradebookId: string; className: string; studentId: string; name: string }[];
  bankTexts: { id: string; title: string; subject: string; level: string }[];
  /** T1: الوضعيات الرسمية من الخريطة 144 — بحث مباشر بالعنوان */
  situations: {
    levelId: string;
    level: string;
    subjectKey: string;
    subject: string;
    segment: string;
    title: string;
  }[];
  total: number;
}
