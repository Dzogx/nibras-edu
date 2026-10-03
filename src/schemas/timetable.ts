import { z } from "zod";

/* ============================================================
 * الجدول الأسبوعي للأستاذ — توزيع الحصص على أيام الأسبوع
 * الأحد إلى الخميس، كل حصة بقسمها ومادتها
 * ============================================================ */

export const DAYS = [
  { id: 0, name: "الأحد", short: "أحد" },
  { id: 1, name: "الاثنين", short: "إثن" },
  { id: 2, name: "الثلاثاء", short: "ثلا" },
  { id: 3, name: "الأربعاء", short: "أرب" },
  { id: 4, name: "الخميس", short: "خمي" },
] as const;

export const TIMETABLE_SUBJECTS = ["التاريخ", "الجغرافيا", "التربية المدنية"] as const;

/** حصة في الجدول */
export const slotSchema = z.object({
  id: z.string().min(1),
  /** 0=الأحد … 4=الخميس */
  day: z.coerce.number().int().min(0).max(4),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  /** اسم القسم: 4/1 مثلاً */
  section: z.string().min(1).max(20),
  /** المادة */
  subject: z.string().min(1).max(40),
  /** القاعة (اختياري — من جدول المؤسسة الورقي) */
  room: z.string().max(10).optional(),
  /** لون اختياري */
  color: z.string().optional(),
});
export type Slot = z.infer<typeof slotSchema>;

export const timetableSchema = z.object({
  slots: z.array(slotSchema).default([]),
  schoolName: z.string().max(120).default(""),
  /** الأقسام المسندة للأستاذ — تُعلن مرة واحدة وتُستعمل في المحرر واللصق الجماعي */
  assignedSections: z.array(z.string().min(1).max(20)).max(60).default([]),
});

/** محلل اللصق الجماعي: سطر لكل حصة — «الأحد 08:00-09:00 4/1 تاريخ» */
export function parsePastedSlots(text: string): { slots: Omit<Slot, "id">[]; skipped: number } {
  const dayByName = new Map<string, number>(DAYS.map((d) => [d.name, d.id]));
  const slots: Omit<Slot, "id">[] = [];
  let skipped = 0;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^(\S+)\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})\s+(\S+)\s+(.+)$/);
    if (!m) { skipped++; continue; }
    const dayTok = m[1]!, st = m[2]!, en = m[3]!, section = m[4]!;
    let rest = m[5]!.trim();
    let room: string | undefined;
    const rm = rest.match(/^(ق\d+)\s+(.+)$/);
    if (rm) { room = rm[1]; rest = rm[2]!.trim(); }
    const day = /^\d$/.test(dayTok) ? Number(dayTok) : dayByName.get(dayTok);
    const known = TIMETABLE_SUBJECTS.find((t) => rest.includes(t) || t.includes(rest));
    if (day === undefined || Number.isNaN(day) || day < 0 || day > 4) { skipped++; continue; }
    /* جرس المدرسة 55 دقيقة = نفس حصة الشبكة الساعةية (9:00-9:55 ≡ 9:00-10:00) */
    let endNorm = en.padStart(5, "0");
    const [sh, sm] = st.split(":").map(Number);
    const [eh, em] = en.split(":").map(Number);
    if (eh !== undefined && em === 55 && sh !== undefined && sm !== undefined && eh * 60 + em - (sh * 60 + sm) === 55) {
      endNorm = `${String(eh + 1).padStart(2, "0")}:00`;
    }
    slots.push({ day, startTime: st.padStart(5, "0"), endTime: endNorm, section, subject: known ?? rest, room });
  }
  return { slots, skipped };
}
export type Timetable = z.infer<typeof timetableSchema>;

/** ألوان تلقائية للمواد */
export const SUBJECT_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  "التاريخ": {
    bg: "bg-brand-50",
    border: "border-brand-300",
    text: "text-brand-800",
  },
  "الجغرافيا": {
    bg: "bg-blue-50",
    border: "border-blue-300",
    text: "text-blue-800",
  },
  "التربية المدنية": {
    bg: "bg-violet-50",
    border: "border-violet-300",
    text: "text-violet-800",
  },
};

export function subjectColor(subject: string) {
  return SUBJECT_COLORS[subject] ?? { bg: "bg-sand-50", border: "border-sand-300", text: "text-ink-700" };
}

/**
 * التوقيت الرسمي للتعليم المتوسط في الجزائر:
 * صباحًا: 4 حصص (8:00 → 12:00) مع راحة 9:55-10:05
 * مساءً: 3 حصص (14:00 → 17:00) مع راحة 15:55-16:05
 */
export const TIME_SLOTS = [
  "08:00-09:00",
  "09:00-09:55",
  "10:05-11:00",
  "11:00-12:00",
  "14:00-15:00",
  "15:00-15:55",
  "16:05-17:00",
] as const;

/** فترات الراحة (تُعرض كصف مميز) */
export const BREAKS = [
  { after: "09:00-09:55", label: "راحة 9:55 ← 10:05" },
  { after: "11:00-12:00", label: "استراحة الغداء" },
  { after: "15:00-15:55", label: "راحة 15:55 ← 16:05" },
] as const;

/** فكّ فترة زمنية إلى بداية ونهاية */
export function parseTimeRange(range: string): { start: string; end: string } {
  const [start, end] = range.split("-");
  return { start: start ?? "08:00", end: end ?? "09:00" };
}

/** توليد معرف فريد للحصة */
export function newSlotId(): string {
  return `slot-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
