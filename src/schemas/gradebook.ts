import { z } from "zod";

/* ============================================================
 * دفتر التنقيط — وفق الوثيقة الوزارية 2025-2026 (نفس بنية Nibras_dz)
 * الانضباط والمواظبة /10 + إنجاز الأنشطة /10 = التقويم المستمر /20
 * (محسوبة تلقائيًا) + الفرض الكتابي /20 + التقويم التحصيلي
 * (الاختبار الفصلي) /20 + ملاحظات نوعية لدفتر المراسلة.
 * المعدلات الفصلية والسنوية تُحسب في الرقمنة الرسمية — الدفتر حيادي.
 * ============================================================ */

/** نوع العمود في الدفتر */
export const markKindSchema = z.enum(["attendance", "activity", "devoir", "assessment"]);
export type MarkKind = z.infer<typeof markKindSchema>;

export const MARK_KIND_LABELS: Record<MarkKind, string> = {
  attendance: "الانضباط والمواظبة",
  activity: "إنجاز الأنشطة",
  devoir: "الفرض",
  assessment: "الاختبار الفصلي",
};

/** سلم التنقيط لكل صنف: انضباط/أنشطة من 10 والباقي من 20 */
export const MARK_KIND_MAX: Record<MarkKind, number> = {
  attendance: 10,
  activity: 10,
  devoir: 20,
  assessment: 20,
};

/** الأصناف القابلة للتكرار (الباقي عمود واحد رسمي لكل فصل) */
export const REPEATABLE_KINDS: MarkKind[] = ["devoir"];

export const markColumnSchema = z.object({
  id: z.string().min(1),
  kind: markKindSchema,
  /** عنوان العمود: «الفرض الكتابي»، «فرض 2»… */
  label: z.string().min(1),
  /** تاريخ العمود (اختياري — يظهر في الطباعة) */
  date: z.string().optional(),
});
export type MarkColumn = z.infer<typeof markColumnSchema>;

export const studentRowSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  /** معرّف العمود ← العلامة (غياب المفتاح = لا نقطة بعد) */
  marks: z.record(z.string(), z.coerce.number().min(0).max(20)).default({}),
  /** ملاحظة نوعية (دفتر المراسلة) */
  note: z.string().max(300).optional(),
});
export type StudentRow = z.infer<typeof studentRowSchema>;

/** مدخل الاستيفائي الشهري لتلميذ: انضباط/10 + أنشطة/10 + ملاحظة */
export const monthlyEntrySchema = z.object({
  attendance: z.coerce.number().min(0).max(10).optional(),
  activity: z.coerce.number().min(0).max(10).optional(),
  note: z.string().max(300).optional(),
});
export type MonthlyEntry = z.infer<typeof monthlyEntrySchema>;

export const monthRecordSchema = z.object({
  /** studentId ← مدخل الشهر */
  entries: z.record(z.string(), monthlyEntrySchema).default({}),
  updatedAt: z.string().optional(),
});
export type MonthRecord = z.infer<typeof monthRecordSchema>;

export const gradebookContentSchema = z.object({
  columns: z.array(markColumnSchema).default([]),
  students: z.array(studentRowSchema).default([]),
  /** الاستيفائي الشهري: monthKey («2026-10») ← سجل الشهر */
  months: z.record(z.string(), monthRecordSchema).default({}),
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

/** تقويم الشهر /20 = انضباطه + أنشطته */
export function monthlyContinuous(entry: MonthlyEntry | undefined): number | null {
  if (!entry) return null;
  const a = typeof entry.attendance === "number" ? entry.attendance : null;
  const t = typeof entry.activity === "number" ? entry.activity : null;
  if (a === null && t === null) return null;
  return round2(Math.min(20, (a ?? 0) + (t ?? 0)));
}

/* --- أدوات مساعدة --- */

/** معرّف قصير للأعمدة والصفوف */
export function newMarkId(): string {
  return `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** عنوان عمود فرض جديد حسب عدد الفروض قبله */
export function nextColumnLabel(kind: MarkKind, countOfKind: number): string {
  if (kind === "devoir") return countOfKind === 0 ? "الفرض الكتابي" : `فرض ${countOfKind + 1}`;
  if (kind === "assessment") return "الاختبار الفصلي";
  if (kind === "attendance") return "الانضباط والمواظبة";
  return countOfKind === 0 ? "إنجاز الأنشطة" : `إنجاز الأنشطة ${countOfKind + 1}`;
}

/** الأعمدة الرسمية عند إنشاء قسم جديد (فرض واحد في الفصل — وفق الوثيقة) */
export function defaultColumns(): MarkColumn[] {
  return [
    { id: newMarkId(), kind: "attendance", label: "الانضباط والمواظبة" },
    { id: newMarkId(), kind: "activity", label: "إنجاز الأنشطة" },
    { id: newMarkId(), kind: "devoir", label: "الفرض الكتابي" },
    { id: newMarkId(), kind: "assessment", label: "الاختبار الفصلي" },
  ];
}

export function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

const quarter = (x: number) => Math.round(x * 4) / 4;

/** التقويم المستمر /20 = الانضباط والمواظبة /10 + إنجاز الأنشطة /10 */
export function continuousScore(student: StudentRow, columns: MarkColumn[]): number | null {
  const sum = (kind: MarkKind): number | null => {
    const vals = columns
      .filter((c) => c.kind === kind)
      .map((c) => student.marks[c.id])
      .filter((v): v is number => typeof v === "number" && !Number.isNaN(v));
    if (vals.length === 0) return null;
    return Math.min(MARK_KIND_MAX[kind], vals.reduce((a, b) => a + b, 0));
  };
  const attendance = sum("attendance");
  const activity = sum("activity");
  if (attendance === null && activity === null) return null;
  return round2(Math.min(20, (attendance ?? 0) + (activity ?? 0)));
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
export function normalizeGradebookContent(raw: unknown): GradebookContent {
  const parsed = lenientContentSchema.safeParse(raw ?? {});
  if (!parsed.success) return { columns: defaultColumns(), students: [], months: {} };
  const data = parsed.data;

  const columns: MarkColumn[] = [];
  /** oldId → عمود الأنشطة المقابل (لتقسيم نقاط continu القديمة) */
  const splitMap = new Map<string, string>();

  for (const col of data.columns) {
    if (col.kind === "continu") {
      const activityId = newMarkId();
      splitMap.set(col.id, activityId);
      columns.push({
        id: col.id,
        kind: "attendance",
        label: "الانضباط والمواظبة",
        date: col.date,
      });
      columns.push({ id: activityId, kind: "activity", label: "إنجاز الأنشطة" });
    } else if (["attendance", "activity", "devoir", "assessment"].includes(col.kind)) {
      columns.push({
        id: col.id,
        kind: col.kind as MarkKind,
        label: col.label || MARK_KIND_LABELS[col.kind as MarkKind],
        date: col.date,
      });
    } else {
      // «exam»/«integration» وأي صنف قديم آخر ← فرض
      columns.push({ id: col.id, kind: "devoir", label: col.label || "الفرض الكتابي", date: col.date });
    }
  }

  /* استكمال الأعمدة الرسمية الناقصة بالترتيب الرسمي */
  const has = (kind: MarkKind) => columns.some((c) => c.kind === kind);
  if (!has("attendance")) {
    columns.unshift({ id: newMarkId(), kind: "attendance", label: "الانضباط والمواظبة" });
  }
  if (!has("activity")) {
    const idx = columns.findIndex((c) => c.kind === "attendance");
    columns.splice(idx + 1, 0, { id: newMarkId(), kind: "activity", label: "إنجاز الأنشطة" });
  }
  if (!has("devoir")) {
    columns.push({ id: newMarkId(), kind: "devoir", label: "الفرض الكتابي" });
  }
  if (!has("assessment")) {
    columns.push({ id: newMarkId(), kind: "assessment", label: "الاختبار الفصلي" });
  }

  const students: StudentRow[] = data.students.map((s) => {
    const marks = { ...s.marks };
    for (const [oldId, activityId] of splitMap) {
      const m = marks[oldId];
      if (typeof m === "number") {
        const attendance = Math.min(10, quarter(m / 2));
        marks[oldId] = attendance;
        marks[activityId] = Math.min(10, quarter(m - attendance));
      }
    }
    return { id: s.id, name: s.name, marks, note: s.note };
  });

  return { columns, students, months: data.months as GradebookContent["months"] };
}
