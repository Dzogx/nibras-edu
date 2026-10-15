import { SITUATIONS } from "@/data/situations";
import { levelShortFromSection } from "@/lib/section";
import type { LessonMeta } from "@/schemas/lesson";

/* ============================================================
 * ربط تحضير الحصة بالتوزيع السنوي والجدول الأسبوعي (قرار الأستاذ 2026-10-05)
 *  - التوزيع السنوي: رتبة الوضعية داخل مستوى+مادة (ترتيب المقاطع الرسمي).
 *  - الجدول الأسبوعي: أول حصة مطابقة للمادة ومستوى القسم من جدول الأستاذ.
 * حتمي بالكامل — لا ذكاء ولا تخمين.
 * ============================================================ */

export interface LessonPlacement {
  annualIndex?: number;
  annualTotal?: number;
  segmentIndex?: number;
  segmentTitle?: string;
  section?: string;
  day?: number;
  startTime?: string;
  endTime?: string;
  room?: string;
}

const LEVEL_CODE: Record<string, string> = {
  "السنة الأولى متوسط": "1AM",
  "السنة الثانية متوسط": "2AM",
  "السنة الثالثة متوسط": "3AM",
  "السنة الرابعة متوسط": "4AM",
};

/** «4م1» و«4/4م1» → 4AM : مستوى القسم من رمزه (قارئ موحّد في lib/section) */
export function sectionLevelCode(section: string): string {
  return levelShortFromSection(section);
}

const SUBJ_CODE: Record<string, string> = { التاريخ: "sub-hist", الجغرافيا: "sub-geo", "التربية المدنية": "sub-civ" };

export function annualPosition(level: string, subject: string, unit: string, title: string) {
  const lv = LEVEL_CODE[level] ?? level;
  const bySubj = SITUATIONS[lv as keyof typeof SITUATIONS] as Record<string, Record<string, { title: string }[]>> | undefined;
  if (!bySubj) return null;
  const subjKey = SUBJ_CODE[subject] ?? Object.keys(bySubj).find((k) => k === subject) ?? subject;
  const segments = bySubj[subjKey] ?? {};
  const total = Object.values(segments).reduce((a2, l) => a2 + l.length, 0);
  let idx = 0;
  let segmentIndex = 0;
  let segmentTitle = "";
  let si = 0;
  for (const [segName, list] of Object.entries(segments)) {
    si++;
    for (const s of list) {
      idx++;
      if (s.title === title) {
        segmentIndex = si;
        segmentTitle = segName;
        return { annualIndex: idx, annualTotal: total, segmentIndex, segmentTitle };
      }
    }
  }
  return null;
}

interface TSlot {
  section: string;
  subject: string;
  day: number;
  startTime: string;
  endTime: string;
  room?: string;
}

/** حصص جدول الأستاذ المطابقة للمادة ومستوى القسم (مرتبة باليوم والساعة) */
export function matchingSlots(meta: LessonMeta, slots: TSlot[]): TSlot[] {
  const lv = LEVEL_CODE[meta.level] ?? meta.level;
  return slots
    .filter((s) => s.subject === meta.subject && sectionLevelCode(s.section) === lv)
    .sort((a, b) => a.day - b.day || a.startTime.localeCompare(b.startTime));
}

export function computePlacement(meta: LessonMeta, slots: TSlot[]): LessonPlacement | undefined {
  const annual = annualPosition(meta.level, meta.subject, meta.unit ?? "", meta.title);
  const slot = matchingSlots(meta, slots)[0];
  if (!annual && !slot) return undefined;
  return {
    ...(annual ?? {}),
    ...(slot
      ? { section: slot.section, day: slot.day, startTime: slot.startTime, endTime: slot.endTime, room: slot.room }
      : {}),
  };
}

export const DAY_NAMES = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"];

export function placementLabel(p: LessonPlacement | undefined): string {
  if (!p) return "";
  const parts: string[] = [];
  if (p.annualIndex) parts.push(`التوزيع السنوي: الوضعية ${p.annualIndex}/${p.annualTotal} (المقطع ${p.segmentIndex}: ${p.segmentTitle})`);
  if (p.section && p.startTime)
    parts.push(`الجدول الأسبوعي: ${DAY_NAMES[p.day ?? 0]} ${p.startTime}-${p.endTime} · القسم ${p.section}${p.room ? ` · ${p.room}` : ""}`);
  return parts.join(" — ");
}
