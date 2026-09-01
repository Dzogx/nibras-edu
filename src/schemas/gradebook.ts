import { z } from "zod";

/* ============================================================
 * دفتر التنقيط — نقاط الفروض والتقويم المستمر لكل قسم/فصل
 * بنية ورقية بسيطة: تلاميذ (صفوف) × أعمدة (تقويم مستمر/فروض)
 * ============================================================ */

/** نوع العمود في الدفتر */
export const markKindSchema = z.enum(["continu", "devoir"]);
export type MarkKind = z.infer<typeof markKindSchema>;

export const MARK_KIND_LABELS: Record<MarkKind, string> = {
  continu: "التقويم المستمر",
  devoir: "الفرض",
};

export const markColumnSchema = z.object({
  id: z.string().min(1),
  kind: markKindSchema,
  /** عنوان العمود: «الفرض الأول»، «التقويم المستمر 2»… */
  label: z.string().min(1),
  /** تاريخ العمود (اختياري — يظهر في الطباعة) */
  date: z.string().optional(),
});
export type MarkColumn = z.infer<typeof markColumnSchema>;

export const studentRowSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  /** معرّف العمود ← العلامة من 20 (غياب المفتاح = لا نقطة بعد) */
  marks: z.record(z.string(), z.coerce.number().min(0).max(20)).default({}),
});
export type StudentRow = z.infer<typeof studentRowSchema>;

export const gradebookContentSchema = z.object({
  columns: z.array(markColumnSchema).default([]),
  students: z.array(studentRowSchema).default([]),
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

/* --- أدوات مساعدة --- */

const ORDINALS = [
  "الأول",
  "الثاني",
  "الثالث",
  "الرابع",
  "الخامس",
  "السادس",
  "السابع",
  "الثامن",
  "التاسع",
  "العاشر",
];

function ordinal(n: number): string {
  return ORDINALS[n - 1] ?? String(n);
}

/** معرّف قصير للأعمدة والصفوف */
export function newMarkId(): string {
  return `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** عنوان عمود جديد حسب صنفه وعدد أعمدة نفس الصنف قبله */
export function nextColumnLabel(kind: MarkKind, countOfKind: number): string {
  const n = countOfKind + 1;
  if (kind === "devoir") return `الفرض ${ordinal(n)}`;
  return n === 1 ? "التقويم المستمر" : `التقويم المستمر ${n}`;
}

/** أعمدة البداية عند إنشاء قسم جديد: تقويم مستمر + فرضان */
export function defaultColumns(): MarkColumn[] {
  return [
    { id: newMarkId(), kind: "continu", label: "التقويم المستمر" },
    { id: newMarkId(), kind: "devoir", label: "الفرض الأول" },
    { id: newMarkId(), kind: "devoir", label: "الفرض الثاني" },
  ];
}

export function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

export interface StudentAverages {
  /** معدل نقاط التقويم المستمر (أو null إن لا نقطة) */
  continuAvg: number | null;
  /** معدل نقاط الفروض (أو null) */
  devoirAvg: number | null;
  /** المعدل الفصلي = (معدل الفروض + معدل التقويم المستمر) ÷ 2 */
  overall: number | null;
}

/** حساب معدلات تلميذ من نقاطه — الفروض والتقويم المستمر فقط */
export function studentAverages(student: StudentRow, columns: MarkColumn[]): StudentAverages {
  const avg = (kind: MarkKind): number | null => {
    const vals = columns
      .filter((c) => c.kind === kind)
      .map((c) => student.marks[c.id])
      .filter((v): v is number => typeof v === "number" && !Number.isNaN(v));
    if (vals.length === 0) return null;
    return round2(vals.reduce((a, b) => a + b, 0) / vals.length);
  };
  const continuAvg = avg("continu");
  const devoirAvg = avg("devoir");
  const overall =
    continuAvg !== null && devoirAvg !== null
      ? round2((continuAvg + devoirAvg) / 2)
      : continuAvg ?? devoirAvg;
  return { continuAvg, devoirAvg, overall };
}

/** تحويل علامة من أي سلم إلى /20 (لتغذية الدفتر من مساعد التصحيح) */
export function toScale20(score: number, maxPoints: number): number {
  if (!Number.isFinite(score) || !Number.isFinite(maxPoints) || maxPoints <= 0) return 0;
  return Math.round((Math.max(0, score) / maxPoints) * 20 * 4) / 4;
}

/** تنظيف قائمة أسماء ملصوقة: سطر لكل تلميذ مع إزالة الترقيم */
export function parseRoster(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^\d+\s*[\.\-\)]\s*/, "").trim())
    .filter((line) => line.length > 0);
}
