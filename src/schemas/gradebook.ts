import { z } from "zod";

/* ============================================================
 * دفتر التنقيط — وفق الوثيقة الوزارية 2025-2026 (نفس بنية Nibras_dz)
 * الانضباط والمواظبة /10 + إنجاز الأنشطة /10 = التقويم المستمر /20
 * (محسوبة تلقائيًا) + الفرض الكتابي /20 + التقويم التحصيلي
 * (الاختبار الفصلي) /20 + ملاحظات نوعية لدفتر المراسلة.
 * المعدلات الفصلية والسنوية تُحسب في الرقمنة الرسمية — الدفتر حيادي.
 * ============================================================ */

/** نوع العمود في الدفتر — التقويم المستمر مقسم إلى 4 معايير × 5 نقاط */
export const markKindSchema = z.enum([
  "discipline", // الانضباط /5
  "tools", // الأدوات /5
  "participation", // المشاركة /5
  "homework", // الواجبات /5
  "devoir", // الفرض /20
  "assessment", // الاختبار الفصلي /20
]);
export type MarkKind = z.infer<typeof markKindSchema>;

export const MARK_KIND_LABELS: Record<MarkKind, string> = {
  discipline: "الانضباط",
  tools: "الأدوات",
  participation: "المشاركة",
  homework: "الواجبات",
  devoir: "الفرض",
  assessment: "الاختبار الفصلي",
};

/** سلم التنقيط لكل صنف: معايير التقويم المستمر من 5 والباقي من 20 */
export const MARK_KIND_MAX: Record<MarkKind, number> = {
  discipline: 5,
  tools: 5,
  participation: 5,
  homework: 5,
  devoir: 20,
  assessment: 20,
};

/** المعايير الأربعة مجمّعة في مجموعتين وزاريتين */
export const CONTINUOUS_GROUPS: { label: string; kinds: MarkKind[] }[] = [
  { label: "الانضباط والمواظبة /10", kinds: ["discipline", "tools"] },
  { label: "إنجاز الأنشطة /10", kinds: ["participation", "homework"] },
];

/** الأصناف القابلة للتكرار (الباقي عمود واحد رسمي لكل فصل) */
export const REPEATABLE_KINDS: MarkKind[] = ["devoir"];

export const markColumnSchema = z.object({
  id: z.string().min(1),
  kind: markKindSchema,
  /** عنوان العمود: «الفرض الكتابي»، «فرض 2»… */
  label: z.string().min(1),
  /** تاريخ العمود (اختياري — يظهر في الطباعة) */
  date: z.string().optional(),
  /**
   * P4.2: ربط العمود بالتقويم المصدر (معرف مورد assessment)
   * — يُضبط عند التسجيل الجماعي من مساعد التصحيح للأعمدة
   * ذات المصدر الواحد (الفرض/الاختبار الفصلي). أعمدة التقويم
   * المستمر تجميعية (مصادر متعددة) فلا تُربط.
   */
  assessmentId: z.string().min(1).optional(),
});
export type MarkColumn = z.infer<typeof markColumnSchema>;

export const studentRowSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  /** معرّف العمود ← العلامة (غياب المفتاح = لا نقطة بعد) */
  marks: z.record(z.string(), z.coerce.number().min(0).max(20)).default({}),
  /** ملاحظة نوعية (دفتر المراسلة) */
  note: z.string().max(300).optional(),
  /** الجنس (للتوزيع الذكي للمقاعد: ذكر مع ذكر، أنثى مع أنثى) */
  gender: z.enum(["m", "f"]).optional(),
});
export type StudentRow = z.infer<typeof studentRowSchema>;

/** مدخل الاستيفائي الشهري لتلميذ: المعايير الأربعة × 5 + ملاحظة */
export const monthlyEntrySchema = z.object({
  discipline: z.coerce.number().min(0).max(5).optional(),
  tools: z.coerce.number().min(0).max(5).optional(),
  participation: z.coerce.number().min(0).max(5).optional(),
  homework: z.coerce.number().min(0).max(5).optional(),
  note: z.string().max(300).optional(),
});
export type MonthlyEntry = z.infer<typeof monthlyEntrySchema>;

export const monthRecordSchema = z.object({
  /** studentId ← مدخل الشهر */
  entries: z.record(z.string(), monthlyEntrySchema).default({}),
  updatedAt: z.string().optional(),
});
export type MonthRecord = z.infer<typeof monthRecordSchema>;

/* --- التذكيرات المجدولة («ذكّرني») --- */

export const reminderSchema = z.object({
  id: z.string().min(1),
  studentId: z.string().min(1),
  note: z.string().min(1).max(300),
  /** تاريخ الاستحقاق YYYY-MM-DD */
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["open", "done"]).default("open"),
  createdAt: z.string().optional(),
});
export type Reminder = z.infer<typeof reminderSchema>;

/* --- سجل الحضور والغياب --- */

export const attendanceStatusSchema = z.enum(["present", "absent", "late"]);
export type AttendanceStatus = z.infer<typeof attendanceStatusSchema>;

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  present: "حاضر",
  absent: "غائب",
  late: "متأخر",
};

/* --- مخطط المقاعد --- */

export const seatingSchema = z.object({
  rows: z.number().int().min(1).max(12).default(4),
  cols: z.number().int().min(1).max(10).default(5),
  /** مقعد «r-c» ← معرف التلميذ (غياب المفتاح = مقعد فارغ) */
  seats: z.record(z.string(), z.string()).default({}),
});
export type Seating = z.infer<typeof seatingSchema>;

/** جلسة قراءة الأوراق بالضوء (OMR): مفتاح الأستاذ + إعدادات الورقة */
export const omrSessionSchema = z.object({
  title: z.string().min(1).max(80),
  questions: z.number().int().min(1).max(12),
  key: z.array(z.enum(["أ", "ب", "ج", "د"])).min(1).max(12),
  createdAt: z.string(),
  /** عمود الدفتر الذي كُتبت فيه العلامة بعد التأكيد */
  columnId: z.string().optional(),
});
export type OmrSession = z.infer<typeof omrSessionSchema>;

export const gradebookContentSchema = z.object({
  /** قارئ الأوراق: مسودة قيد الاستعمال + سجل الجلسات المؤكدة */
  omr: z
    .object({
      draft: omrSessionSchema.optional(),
      history: z.array(omrSessionSchema).default([]),
    })
    .optional(),
  columns: z.array(markColumnSchema).default([]),
  students: z.array(studentRowSchema).default([]),
  /** الاستيفائي الشهري: monthKey («2026-10») ← سجل الشهر */
  months: z.record(z.string(), monthRecordSchema).default({}),
  /** التذكيرات المجدولة على التلاميذ */
  reminders: z.array(reminderSchema).default([]),
  /** الحضور والغياب: تاريخ YYYY-MM-DD ← {studentId ← حالة} */
  attendance: z.record(z.string(), z.record(z.string(), attendanceStatusSchema)).default({}),
  /** مخطط أماكن الجلوس */
  seating: seatingSchema.default({ rows: 4, cols: 5, seats: {} }),
});
export type GradebookContent = z.infer<typeof gradebookContentSchema>;

/* --- القسم والفصل --- */

export const gradebookLevels = ["1AM", "2AM", "3AM", "4AM"] as const;
export const levelSchema = z.enum(gradebookLevels);
export type GradebookLevel = z.infer<typeof levelSchema>;

export const LEVEL_LABELS: Record<string, string> = {
  "1AM": "السنة الأولى متوسط",
  "2AM": "السنة الثانية متوسط",
  "3AM": "السنة الثالثة متوسط",
  "4AM": "السنة الرابعة متوسط",
};

export const semesterSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export type Semester = z.infer<typeof semesterSchema>;

export const SEMESTER_LABELS: Record<number, string> = {
  1: "الفصل الأول",
  2: "الفصل الثاني",
  3: "الفصل الثالث",
};

/** السنة الدراسية الجارية (تبدأ في سبتمبر) */
export function schoolYear(date = new Date()): string {
  const y = date.getFullYear();
  const start = date.getMonth() >= 8 ? y : y - 1; // الشهر 8 = سبتمبر
  return `${start}/${start + 1}`;
}

/* --- الاستيفائي الشهري --- */

/** أشهر كل فصل (لا يُنقّط في سبتمبر — شهر الاستئناف) */
export const SEMESTER_MONTHS: Record<number, { key: string; label: string }[]> = {
  1: [
    { key: "10", label: "أكتوبر" },
    { key: "11", label: "نوفمبر" },
    { key: "12", label: "ديسمبر" },
  ],
  2: [
    { key: "01", label: "جانفي" },
    { key: "02", label: "فيفري" },
    { key: "03", label: "مارس" },
  ],
  3: [
    { key: "04", label: "أفريل" },
    { key: "05", label: "ماي" },
    { key: "06", label: "جوان" },
  ],
};

/** مفتاح شهر ضمن الفصل: «2026-10» (الشهور 01-06 تخص السنة المدنية الثانية) */
export function monthKeyFor(_semester: number, monthKey: string, yearStart = Number(schoolYear().split("/")[0])): string {
  const year = ["01", "02", "03", "04", "05", "06"].includes(monthKey) ? yearStart + 1 : yearStart;
  return `${year}-${monthKey}`;
}

/** تفكيك مفتاح الشهر: التسمية + السنة الدراسية للعرض */
export function parseMonthKey(key: string): { month: string; label: string; yearLabel: string } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(key ?? "");
  if (!m) return null;
  const year = m[1]!;
  const month = m[2]!;
  const labels: Record<string, string> = {
    "10": "أكتوبر", "11": "نوفمبر", "12": "ديسمبر",
    "01": "جانفي", "02": "فيفري", "03": "مارس",
    "04": "أفريل", "05": "ماي", "06": "جوان",
  };
  if (!(month in labels)) return null;
  const y = Number(month) >= 10 ? Number(year) : Number(year) - 1;
  return { month, label: labels[month]!, yearLabel: `${y}/${y + 1}` };
}

/** تقويم الشهر /20 = مجموع المعايير الأربعة (كل مجموعة تُحدّ عند 10) */
export function monthlyContinuous(entry: MonthlyEntry | undefined): number | null {
  if (!entry) return null;
  const groups: [keyof MonthlyEntry, keyof MonthlyEntry][] = [
    ["discipline", "tools"],
    ["participation", "homework"],
  ];
  let total: number | null = null;
  for (const [a, b] of groups) {
    const va = typeof entry[a] === "number" ? (entry[a] as number) : null;
    const vb = typeof entry[b] === "number" ? (entry[b] as number) : null;
    if (va !== null || vb !== null) {
      total = (total ?? 0) + Math.min(10, (va ?? 0) + (vb ?? 0));
    }
  }
  if (total === null) return null;
  return round2(Math.min(20, total));
}

/* --- أدوات مساعدة --- */

/**
 * تطبيع اسم التلميذ — القاعدة الواحدة المعتمدة في المنصة (دفتر التنقيط
 * ومقارنة التحسن): تشذيب الأطراف وتوحيد المسافات المتعددة.
 */
export function normalizeStudentName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/** معرّف قصير للأعمدة والصفوف */
export function newMarkId(): string {
  return `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** عنوان عمود فرض جديد حسب عدد الفروض قبله */
export function nextColumnLabel(kind: MarkKind, countOfKind: number): string {
  if (kind === "devoir") return countOfKind === 0 ? "الفرض الكتابي" : `فرض ${countOfKind + 1}`;
  return MARK_KIND_LABELS[kind];
}

/**
 * الأعمدة الرسمية عند إنشاء قسم جديد:
 * الانضباط/5 + الأدوات/5 (مجموعة الانضباط والمواظبة /10)
 * + المشاركة/5 + الواجبات/5 (مجموعة إنجاز الأنشطة /10)
 * + الفرض الكتابي /20 (فرض واحد وفق الوثيقة) + الاختبار الفصلي /20.
 */
export function defaultColumns(): MarkColumn[] {
  return [
    { id: newMarkId(), kind: "discipline", label: "الانضباط" },
    { id: newMarkId(), kind: "tools", label: "الأدوات" },
    { id: newMarkId(), kind: "participation", label: "المشاركة" },
    { id: newMarkId(), kind: "homework", label: "الواجبات" },
    { id: newMarkId(), kind: "devoir", label: "الفرض الكتابي" },
    { id: newMarkId(), kind: "assessment", label: "الاختبار الفصلي" },
  ];
}

export function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

const quarter = (x: number) => Math.round(x * 4) / 4;

/**
 * التقويم المستمر /20 = (الانضباط /5 + الأدوات /5) + (المشاركة /5 + الواجبات /5)
 * — مجموعتان وزاريتان، كل مجموعة تُحدّ عند 10 والمجموع عند 20.
 */
export function continuousScore(student: StudentRow, columns: MarkColumn[]): number | null {
  let total: number | null = null;
  for (const group of CONTINUOUS_GROUPS) {
    let groupSum: number | null = null;
    for (const kind of group.kinds) {
      const vals = columns
        .filter((c) => c.kind === kind)
        .map((c) => student.marks[c.id])
        .filter((v): v is number => typeof v === "number" && !Number.isNaN(v));
      if (vals.length > 0) {
        const s2 = Math.min(MARK_KIND_MAX[kind], vals.reduce((a, b) => a + b, 0));
        groupSum = (groupSum ?? 0) + s2;
      }
    }
    if (groupSum !== null) {
      total = (total ?? 0) + Math.min(10, groupSum);
    }
  }
  if (total === null) return null;
  return round2(Math.min(20, total));
}

/** تحويل علامة من أي سلم إلى السلم المطلوب (لتغذية الدفتر من مساعد التصحيح) */
export function toScale(score: number, maxPoints: number, targetMax = 20): number {
  if (!Number.isFinite(score) || !Number.isFinite(maxPoints) || maxPoints <= 0) return 0;
  return quarter(Math.min(targetMax, (Math.max(0, score) / maxPoints) * targetMax));
}

/** تنظيف قائمة أسماء ملصوقة: سطر لكل تلميذ مع إزالة الترقيم */
export function parseRoster(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^\d+\s*[\.\-\)]\s*/, "").trim())
    .filter((line) => line.length > 0);
}

/* --- توحيد محتوى قديم (نسخة «continu» الأولى) --- */

const lenientColumnSchema = z.object({
  id: z.string(),
  kind: z.string(),
  label: z.string().default(""),
  date: z.string().optional(),
  assessmentId: z.string().optional(),
});

const lenientContentSchema = z.object({
  columns: z.array(lenientColumnSchema).default([]),
  students: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        marks: z.record(z.string(), z.coerce.number()).default({}),
        note: z.string().optional(),
      }),
    )
    .default([]),
  /** الاستيفائي الشهري يُمرَّر كما هو (يتحقق منه المخطط عند الحفظ) */
  months: z.record(z.string(), z.unknown()).default({}),
});

/**
 * توحيد أي محتوى مخزّن إلى البنية الرسمية:
 * - عمود «continu» قديم /20 يُقسم نصفين: انضباط/10 + أنشطة/10 (المجموع محفوظ)
 * - أي صنف آخر غير معروف يُعامل فرضًا كتابيًا
 * - تُستكمل الأعمدة الرسمية الناقصة
 */
/** تقسيم قيمة قديمة بالتساوي على معرفات جديدة (ربع نقطة) مع حدّ كل جزء */
function splitMark(v: number, ids: string[], cap: number): Record<string, number> {
  const out: Record<string, number> = {};
  let remaining = v;
  ids.forEach((id, i) => {
    if (i === ids.length - 1) {
      out[id] = Math.min(cap, quarter(remaining));
    } else {
      const part = Math.min(cap, quarter(v / ids.length));
      out[id] = part;
      remaining -= part;
    }
  });
  return out;
}

/**
 * توحيد أي محتوى مخزّن إلى بنية المعايير الأربعة:
 * - «continu» القديم /20 → 4 معايير × 5 (المجموع محفوظ)
 * - «attendance» /10 → انضباط/5 + أدوات/5، و«activity» /10 → مشاركة/5 + واجبات/5
 * - أي صنف آخر غير معروف يُعامل فرضًا كتابيًا
 * - تُستكمل الأعمدة الرسمية الناقصة، والاستيفائي الشهري يُرقّى بالمثل
 */
export function normalizeGradebookContent(raw: unknown): GradebookContent {
  const parsed = lenientContentSchema.safeParse(raw ?? {});
  if (!parsed.success) {
    return {
      columns: defaultColumns(),
      students: [],
      months: {},
      reminders: [],
      attendance: {},
      seating: { rows: 4, cols: 5, seats: {} },
    };
  }
  const data = parsed.data;

  const columns: MarkColumn[] = [];
  /** oldId → معرفات المعايير الجديدة التي تُقسم قيمته عليها */
  const splitTo = new Map<string, { ids: string[]; cap: number }>();

  for (const col of data.columns) {
    if (col.kind === "continu") {
      const ids = [newMarkId(), newMarkId(), newMarkId(), newMarkId()];
      splitTo.set(col.id, { ids, cap: 5 });
      columns.push(
        { id: ids[0]!, kind: "discipline", label: "الانضباط" },
        { id: ids[1]!, kind: "tools", label: "الأدوات" },
        { id: ids[2]!, kind: "participation", label: "المشاركة" },
        { id: ids[3]!, kind: "homework", label: "الواجبات" },
      );
    } else if (col.kind === "attendance") {
      const ids = [newMarkId(), newMarkId()];
      splitTo.set(col.id, { ids, cap: 5 });
      columns.push(
        { id: ids[0]!, kind: "discipline", label: "الانضباط" },
        { id: ids[1]!, kind: "tools", label: "الأدوات" },
      );
    } else if (col.kind === "activity") {
      const ids = [newMarkId(), newMarkId()];
      splitTo.set(col.id, { ids, cap: 5 });
      columns.push(
        { id: ids[0]!, kind: "participation", label: "المشاركة" },
        { id: ids[1]!, kind: "homework", label: "الواجبات" },
      );
    } else if (["discipline", "tools", "participation", "homework", "devoir", "assessment"].includes(col.kind)) {
      columns.push({
        id: col.id,
        kind: col.kind as MarkKind,
        label: col.label || MARK_KIND_LABELS[col.kind as MarkKind],
        ...(col.assessmentId ? { assessmentId: col.assessmentId } : {}),
      });
    } else {
      columns.push({ id: col.id, kind: "devoir", label: col.label || "الفرض الكتابي" });
    }
  }

  /* استكمال الأعمدة الرسمية الناقصة بالترتيب الرسمي */
  const ensure = (kind: MarkKind, label: string, after?: MarkKind) => {
    if (columns.some((c) => c.kind === kind)) return;
    const col: MarkColumn = { id: newMarkId(), kind, label };
    const idx = after ? columns.findLastIndex((c) => c.kind === after) : -1;
    if (idx >= 0) columns.splice(idx + 1, 0, col);
    else if (kind === "discipline") columns.unshift(col);
    else columns.push(col);
  };
  ensure("discipline", "الانضباط");
  ensure("tools", "الأدوات", "discipline");
  ensure("participation", "المشاركة", "tools");
  ensure("homework", "الواجبات", "participation");
  ensure("devoir", "الفرض الكتابي");
  ensure("assessment", "الاختبار الفصلي");

  /* ترقية نقاط التلاميذ: القيم القديمة تُقسم على المعايير الجديدة */
  const students: StudentRow[] = data.students.map((st) => {
    const marks = { ...st.marks };
    for (const [oldId, info] of splitTo) {
      const v = marks[oldId];
      if (typeof v === "number") {
        delete marks[oldId];
        Object.assign(marks, splitMark(v, info.ids, info.cap));
      }
    }
    return { id: st.id, name: st.name, marks, note: st.note };
  });

  /* الاستيفائي الشهري: نفس الترقية على مدخلات الأشهر */
  const months: GradebookContent["months"] = {};
  for (const [key, rec] of Object.entries(data.months ?? {})) {
    const r = rec as { entries?: Record<string, Record<string, unknown>>; updatedAt?: string };
    const entries: Record<string, MonthlyEntry> = {};
    for (const [studentId, e] of Object.entries(r.entries ?? {})) {
      const entry: Record<string, unknown> = { ...e };
      if (typeof entry.attendance === "number") {
        const parts = splitMark(entry.attendance as number, [newMarkId(), newMarkId()], 5);
        entry.discipline = parts[Object.keys(parts)[0]!];
        entry.tools = parts[Object.keys(parts)[1]!];
        delete entry.attendance;
      }
      if (typeof entry.activity === "number") {
        const parts = splitMark(entry.activity as number, [newMarkId(), newMarkId()], 5);
        entry.participation = parts[Object.keys(parts)[0]!];
        entry.homework = parts[Object.keys(parts)[1]!];
        delete entry.activity;
      }
      entries[studentId] = monthlyEntrySchema.parse(entry);
    }
    months[key] = { entries, updatedAt: r.updatedAt };
  }

  /* الحقول الجديدة تمرر كما هي (مع قيم افتراضية للمحتوى القديم) */
  const raw2 = (raw ?? {}) as {
    reminders?: Reminder[];
    attendance?: GradebookContent["attendance"];
    seating?: Seating;
    omr?: GradebookContent["omr"];
  };
  return {
    columns,
    students,
    months,
    reminders: Array.isArray(raw2.reminders) ? raw2.reminders : [],
    attendance: raw2.attendance ?? {},
    seating: raw2.seating ?? { rows: 4, cols: 5, seats: {} },
    /* جلسات قارئ الأوراق تمر كما هي (لا ترقية ولا إسقاط) */
    omr: raw2.omr,
  };
}
