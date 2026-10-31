import { thisWeekForSubject, type LevelCal, type SubjectCal } from "@/data/annual-calendar-2026";

/** الدخول المدرسي التقديري 2026/2027 — نفس مرجع ميزان التقدم */
export const RENTREE = new Date("2026-09-21");
export const SCHOOL_WEEKS = 32;

export function schoolWeek(now = new Date()): number {
  const diff = Math.floor((now.getTime() - RENTREE.getTime()) / (7 * 86_400_000));
  return Math.max(0, Math.min(SCHOOL_WEEKS, diff + 1));
}

/** ترتيب الوضعية المقترحة: دروس مسجّلة أولًا، وإلا أسبوع الدراسة (تقريبًا وضعية كل أسبوعين). */
export function suggestedSituationIndex(opts: {
  total: number;
  taughtCount: number;
  week?: number;
}): number {
  if (opts.total <= 0) return 0;
  if (opts.taughtCount > 0) return Math.min(opts.total - 1, opts.taughtCount);
  const week = opts.week ?? schoolWeek();
  const byCalendar = Math.min(opts.total - 1, Math.max(0, Math.ceil(week / 2) - 1));
  return byCalendar;
}

export function officialThisWeek(level: string, subjectCode: string, now = new Date()) {
  const lv = (level === "1AM" || level === "2AM" || level === "3AM" || level === "4AM" ? level : null) as LevelCal | null;
  const sj: SubjectCal | null =
    subjectCode === "sub-hist" || subjectCode === "hist" ? "hist" :
    subjectCode === "sub-geo" || subjectCode === "geo" ? "geo" :
    subjectCode === "sub-civ" || subjectCode === "civ" ? "civ" : null;
  if (!lv || !sj) return null;
  return thisWeekForSubject(lv, sj, now);
}

/** مطابقة عنوان خانة التدرج مع قائمة وضعيات المقطع. */
export function matchOfficialSituation<T extends { title: string }>(
  officialTitle: string | undefined,
  situations: T[],
): T | undefined {
  if (!officialTitle) return undefined;
  const exact = situations.find((s) => s.title === officialTitle);
  if (exact) return exact;
  return situations.find(
    (s) => officialTitle.includes(s.title) || s.title.includes(officialTitle.replace(/^ال/, "")),
  );
}
