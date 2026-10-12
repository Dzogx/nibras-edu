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

/** أجراس الاستراحتين — تُشتق منها صفوف الجرس 55د وتصريحات اللصق */
export const breaksSchema = z.object({
  morningStart: z.string().regex(/^\d{2}:\d{2}$/).default("09:55"),
  morningEnd: z.string().regex(/^\d{2}:\d{2}$/).default("10:05"),
  eveningStart: z.string().regex(/^\d{2}:\d{2}$/).default("15:55"),
  eveningEnd: z.string().regex(/^\d{2}:\d{2}$/).default("16:05"),
});
export type BreakTimes = z.infer<typeof breaksSchema>;

export const DEFAULT_BREAKS: BreakTimes = {
  morningStart: "09:55",
  morningEnd: "10:05",
  eveningStart: "15:55",
  eveningEnd: "16:05",
};

export const timetableSchema = z.object({
  slots: z.array(slotSchema).default([]),
  schoolName: z.string().max(120).default(""),
  /** R4 طور1: مشاركة طوعية لجدولي مع منسّق المؤسسة */
  share: z.boolean().default(false),
  /** الأقسام المسندة للأستاذ — تُعلن مرة واحدة وتُستعمل في المحرر واللصق الجماعي */
  assignedSections: z.array(z.string().min(1).max(20)).max(60).default([]),
  /** أجراس استراحة مدرستك (قرار الأستاذ 2026-10-12: الافتراضي ورقلة 9:55/10:05 و15:55/16:05
   *  فرضٌ لا يُفرض — كل مؤسسة تضبط أجراسها فيظهر التطبيع والتصريح بها) */
  breaks: breaksSchema.optional(),
  /** من أي ساعة تعتبر يومك منتهيًا فتنتقل الشاشة لتحضير الغد؟ (غائب = تلقائي: نهاية آخر حصة، واحتياط 17:00) */
  dayEndHour: z.number().int().min(12).max(23).optional(),
});

/** محلل اللصق الجماعي: سطر لكل حصة — «الأحد 08:00-09:00 4/1 تاريخ»
 *  يُصرّح بكل سطر طبّعناه على صف الورقة (normalized) لي يرى الأستاذ الافتراض بدل أن يُفرض عليه. */
export function parsePastedSlots(
  text: string,
  breaks: BreakTimes = DEFAULT_BREAKS,
): { slots: Omit<Slot, "id">[]; skipped: number; normalized: string[] } {
  const dayByName = new Map<string, number>(DAYS.map((d) => [d.name, d.id]));
  const slots: Omit<Slot, "id">[] = [];
  const normalized: string[] = [];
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
    /* الجرس الفعلي 55 دقيقة فقط للحصص قبل/بعد الاستراحة → تُردّ إلى صف الورقة؛ وما عداها يبقى كما كُتب */
    const norm = canonicalTimeRange(st, en, breaks);
    const rawRange = `${st.padStart(5, "0")}-${en.padStart(5, "0")}`;
    const canonRange = `${norm.start}-${norm.end}`;
    if (rawRange !== canonRange) normalized.push(`${rawRange} ← ${canonRange} (صف الورقة)`);
    slots.push({ day, startTime: norm.start, endTime: norm.end, section, subject: known ?? rest, room });
  }
  return { slots, skipped, normalized };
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
 * صفوف الشبكة = توقيت ورقة المؤسسة بالساعة الكاملة (كما في الجدول الورقي: 08←09، 09←10 …).
 * الجرس الفعلي 55 دقيقة يقتصر على الحصص قبل الاستراحة وبعدها (قاعدة الأستاذ):
 * استراحة الصباح 9:55←10:05 واستراحة المساء 15:55←16:05 تقتطع 5 دقائق من الحصة قبلها والحصة بعدها،
 * وبقية الحصص ساعة كاملة (60 د).
 */
export const TIME_SLOTS = [
  "08:00-09:00",
  "09:00-10:00",
  "10:00-11:00",
  "11:00-12:00",
  "14:00-15:00",
  "15:00-16:00",
  "16:00-17:00",
] as const;

/** صفوف الجرس 55د تُشتق من أجراس استراحة المؤسسة (لا ثوابت مفروضة) */
export function bellMap(b: BreakTimes = DEFAULT_BREAKS): Record<string, string> {
  return {
    [`09:00-${b.morningStart}`]: "09:00-10:00",
    [`${b.morningEnd}-11:00`]: "10:00-11:00",
    [`15:00-${b.eveningStart}`]: "15:00-16:00",
    [`${b.eveningEnd}-17:00`]: "16:00-17:00",
  };
}

/** كل جرس فعلي (55 د) mapped إلى صف الورقة المقابل — وما عداه ليس جرسًا رسميًا ويُترك كما كُتب */
export const BELL_TO_ROW: Record<string, string> = bellMap(DEFAULT_BREAKS);

/** الجرس الفعلي لكل صف مجاور للاستراحة (يُعرض تحت الساعة في الشبكة والطباعة) */
export function rowBells(b: BreakTimes = DEFAULT_BREAKS): Record<string, string> {
  return {
    "09:00-10:00": `الجرس 09:00 ← ${b.morningStart}`,
    "10:00-11:00": `الجرس ${b.morningEnd} ← 11:00`,
    "15:00-16:00": `الجرس 15:00 ← ${b.eveningStart}`,
    "16:00-17:00": `الجرس ${b.eveningEnd} ← 17:00`,
  };
}
export const ROW_BELLS: Record<string, string> = rowBells(DEFAULT_BREAKS);

/** توحيد أي فترة إلى صف ورقتها؛ الفترة التي ليست جرسًا فعليًا تبقى كما كُتبت */
export function canonicalTimeRange(
  start: string,
  end: string,
  breaks: BreakTimes = DEFAULT_BREAKS,
): { start: string; end: string } {
  const key = `${start.padStart(5, "0")}-${end.padStart(5, "0")}`;
  const row = bellMap(breaks)[key];
  if (row) {
    const [s, e] = row.split("-");
    return { start: s ?? "08:00", end: e ?? "09:00" };
  }
  return { start: start.padStart(5, "0"), end: end.padStart(5, "0") };
}

/** فترات الراحة (تُعرض كصف مميز) — المفاتيح صفوف الورقة، والأجراس من إعداد المؤسسة */
export function breaksRows(b: BreakTimes = DEFAULT_BREAKS): { after: string; label: string }[] {
  return [
    { after: "09:00-10:00", label: `استراحة ${b.morningStart} ← ${b.morningEnd}` },
    { after: "11:00-12:00", label: "استراحة الغداء" },
    { after: "15:00-16:00", label: `استراحة ${b.eveningStart} ← ${b.eveningEnd}` },
  ];
}
export const BREAKS: { after: string; label: string }[] = breaksRows(DEFAULT_BREAKS);

/** فكّ فترة زمنية إلى بداية ونهاية */
export function parseTimeRange(range: string): { start: string; end: string } {
  const [start, end] = range.split("-");
  return { start: start ?? "08:00", end: end ?? "09:00" };
}

/** توليد معرف فريد للحصة */
export function newSlotId(): string {
  return `slot-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
