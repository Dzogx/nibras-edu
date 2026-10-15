import { canonicalTimeRange, type BreakTimes, DEFAULT_BREAKS } from "@/schemas/timetable";

/* ============================================================
 * R4 طور 2 — مسودة المنسّق: لصق متعدد الأساتذة + ربط تلقائي حتمي
 * ------------------------------------------------------------
 * صيغة السطر: «الأستاذ اليوم الفترة القسم [القاعة] المادة»
 *   مثال: بن يوسف كريم الاثنين 08:00-09:00 4م2 ق2 التاريخ
 * الربط عند النشر: اسم الأستاذ = اسمه في حسابه (حرفيًا بعد التطبيع)،
 * والخانة = يوم+قسم+صف الورقة في جدوله الموسوم (share=true).
 * لا تخمين: سطر بلا أستاذ مطابق أو بلا خانة مطابقة يبقى «غير مرتبط»
 * ويُعرض على المنسّق صريحًا.
 * ============================================================ */

export interface DraftRow {
  teacher: string;
  day: number;
  startTime: string;
  endTime: string;
  section: string;
  subject: string;
  room?: string;
}

export interface ParsedDraft {
  rows: DraftRow[];
  skipped: number;
  normalized: string[];
}

const DAY_NAMES = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"];

/** تطبيع اسم بشري للمطابقة: بلا تشكيل وبلا فروق همزات/تاء مربوطة */
export function normalizePersonName(name: string): string {
  return name
    .replace(/[\u064B-\u0652\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseMultiTeacherPaste(text: string, breaks: BreakTimes = DEFAULT_BREAKS): ParsedDraft {
  const rows: DraftRow[] = [];
  const normalized: string[] = [];
  let skipped = 0;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(
      /^(.+?)\s+(الأحد|الاثنين|الثلاثاء|الأربعاء|الخميس|[0-4])\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})\s+(\S+)\s+(.+)$/,
    );
    if (!m) {
      skipped++;
      continue;
    }
    const teacher = m[1]!.trim();
    const dayTok = m[2]!;
    const day = /^[0-4]$/.test(dayTok) ? Number(dayTok) : DAY_NAMES.indexOf(dayTok);
    const st = m[3]!;
    const en = m[4]!;
    const section = m[5]!;
    let rest = m[6]!.trim();
    let room: string | undefined;
    const rm = rest.match(/^(ق\d+)\s+(.+)$/);
    if (rm) {
      room = rm[1];
      rest = rm[2]!.trim();
    }
    if (teacher.length < 3 || day < 0) {
      skipped++;
      continue;
    }
    const c = canonicalTimeRange(st, en, breaks);
    const rawRange = `${st.padStart(5, "0")}-${en.padStart(5, "0")}`;
    const canon = `${c.start}-${c.end}`;
    if (rawRange !== canon) normalized.push(`${teacher}: ${rawRange} ← ${canon}`);
    rows.push({ teacher, day, startTime: c.start, endTime: c.end, section, subject: rest, room });
  }
  return { rows, skipped, normalized };
}

export interface TeacherForLink {
  userId: string;
  fullName: string;
  /** حصص جدوله الموسوم (يوم/قسم/بداية/نهاية/معرف الخانة) */
  slots: { id: string; day: number; section: string; startTime: string; endTime: string }[];
}

export interface LinkResult {
  row: DraftRow;
  linkedUserId: string | null;
  linkedSlotId: string | null;
  reason: "linked" | "no-teacher" | "no-slot";
}

/** الربط الحتمي عند النشر — بلا تخمين: مطابقة اسم ثم مطابقة خانة */
export function linkDraftRows(rows: DraftRow[], teachers: TeacherForLink[]): LinkResult[] {
  const byName = new Map<string, TeacherForLink>();
  for (const t of teachers) byName.set(normalizePersonName(t.fullName), t);
  return rows.map((row) => {
    const t = byName.get(normalizePersonName(row.teacher));
    if (!t) return { row, linkedUserId: null, linkedSlotId: null, reason: "no-teacher" as const };
    const slot = t.slots.find(
      (s) => s.day === row.day && s.section === row.section && s.startTime === row.startTime && s.endTime === row.endTime,
    );
    if (!slot) return { row, linkedUserId: t.userId, linkedSlotId: null, reason: "no-slot" as const };
    return { row, linkedUserId: t.userId, linkedSlotId: slot.id, reason: "linked" as const };
  });
}
