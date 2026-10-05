import { canonicalTimeRange } from "@/schemas/timetable";

/* ============================================================
 * R4 طور 1: جدول المؤسسة المجمّع + كشف التعارضات (حتمي)
 * تعارض = قاعة واحدة أو قسم واحد في نفس اليوم والخانة لأستاذين
 * ============================================================ */

export interface SharedSlot {
  teacher: string;
  day: number;
  startTime: string;
  endTime: string;
  section: string;
  subject: string;
  room?: string;
}

export interface InstitutionConflict {
  day: number;
  startTime: string;
  endTime: string;
  kind: "room" | "section";
  key: string;
  teachers: string[];
}

export function computeConflicts(slots: SharedSlot[]): InstitutionConflict[] {
  const byCell = new Map<string, SharedSlot[]>();
  for (const s of slots) {
    const c = canonicalTimeRange(s.startTime, s.endTime);
    const k = `${s.day}|${c.start}|${c.end}`;
    byCell.set(k, [...(byCell.get(k) ?? []), s]);
  }
  const out: InstitutionConflict[] = [];
  for (const [k, list] of byCell) {
    const [day = "0", startTime = "08:00", endTime = "09:00"] = k.split("|");
    const rooms = new Map<string, string[]>();
    const sections = new Map<string, string[]>();
    for (const s of list) {
      if (s.room) rooms.set(s.room, [...(rooms.get(s.room) ?? []), s.teacher]);
      sections.set(s.section, [...(sections.get(s.section) ?? []), s.teacher]);
    }
    for (const [room, teachers] of rooms) {
      if (new Set(teachers).size > 1)
        out.push({ day: Number(day), startTime, endTime, kind: "room", key: room, teachers: [...new Set(teachers)] });
    }
    for (const [section, teachers] of sections) {
      if (new Set(teachers).size > 1)
        out.push({ day: Number(day), startTime, endTime, kind: "section", key: section, teachers: [...new Set(teachers)] });
    }
  }
  return out.sort((a, b) => a.day - b.day || a.startTime.localeCompare(b.startTime));
}
