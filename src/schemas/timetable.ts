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

export const TIMETABLE_SUBJECTS = ["التاريخ والجغرافيا", "التربية المدنية"] as const;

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
  /** لون اختياري */
  color: z.string().optional(),
});
export type Slot = z.infer<typeof slotSchema>;

export const timetableSchema = z.object({
  slots: z.array(slotSchema).default([]),
  schoolName: z.string().max(120).default(""),
});
export type Timetable = z.infer<typeof timetableSchema>;

/** ألوان تلقائية للمواد */
export const SUBJECT_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  "التاريخ والجغرافيا": {
    bg: "bg-brand-50",
    border: "border-brand-300",
    text: "text-brand-800",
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

/** ساعات الفترات الشائعة في المتوسط */
export const TIME_SLOTS = [
  "08:00-09:00",
  "09:00-10:00",
  "10:00-11:00",
  "11:00-12:00",
  "13:00-14:00",
  "14:00-15:00",
  "15:00-16:00",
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
