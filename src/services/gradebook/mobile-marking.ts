import { MARK_KIND_LABELS, MARK_KIND_MAX, continuousScore, type MarkColumn, type MarkKind, type StudentRow } from "@/schemas/gradebook";

/* ============================================================
 * التنقيط الهاتفي — منطق العرض النقي (قابل للاختبار)
 * فلسفة: تلميذ واحد في كل مرة، بطاقة رأسية، لا تمرير أفقي.
 * ============================================================ */

export interface MobileField {
  /** معرف العمود في المحتوى (للكتابة) */
  columnId: string;
  kind: MarkKind;
  label: string;
  max: number;
  current: number | null;
  /** عرض أزرار سريعة 0..max (للمعايير من 5) */
  quickChips: boolean;
}

/** حقول تلميذ مرتبة رأسياً للعرض الهاتفي */
export function fieldsForStudent(student: StudentRow, columns: MarkColumn[]): MobileField[] {
  const fields: MobileField[] = [];
  /* معايير التقويم المستمر — العمود الرسمي لكل صنف (الأول) */
  for (const kind of ["discipline", "tools", "participation", "homework"] as MarkKind[]) {
    const col = columns.find((c) => c.kind === kind) ?? { id: `new-${kind}`, kind, label: MARK_KIND_LABELS[kind] };
    fields.push({
      columnId: col.id,
      kind,
      label: MARK_KIND_LABELS[kind],
      max: MARK_KIND_MAX[kind],
      current: student.marks[col.id] ?? null,
      quickChips: true,
    });
  }
  /* الفروض — كل الأعمدة الديناميكية */
  for (const col of columns.filter((c) => c.kind === "devoir")) {
    fields.push({
      columnId: col.id,
      kind: "devoir",
      label: col.label,
      max: 20,
      current: student.marks[col.id] ?? null,
      quickChips: false,
    });
  }
  /* الاختبار الفصلي */
  const assess = columns.find((c) => c.kind === "assessment");
  fields.push({
    columnId: assess?.id ?? "new-assessment",
    kind: "assessment",
    label: MARK_KIND_LABELS.assessment,
    max: 20,
    current: assess ? (student.marks[assess.id] ?? null) : null,
    quickChips: false,
  });
  return fields;
}

export interface MarkingStatus {
  filled: number;
  total: number;
  label: "لم يُنقّط" | "جزئي" | "مكتمل";
}

/** حالة تنقيط تلميذ: كم حقلاً مُدخلاً من المتاح */
export function markingStatus(student: StudentRow, columns: MarkColumn[]): MarkingStatus {
  const fields = fieldsForStudent(student, columns);
  const filled = fields.filter((f) => typeof f.current === "number").length;
  /* الفروض اختيارية العدد — العتبة: المعايير الأربعة + الاختبار */
  const coreTotal = 4 + 1 + columns.filter((c) => c.kind === "devoir").length;
  const label: MarkingStatus["label"] = filled === 0 ? "لم يُنقّط" : filled >= coreTotal ? "مكتمل" : "جزئي";
  return { filled, total: fields.length, label };
}

/** تقدم التنقيط على القسم كله */
export function classProgress(students: StudentRow[], columns: MarkColumn[]): { done: number; partial: number; untouched: number; total: number } {
  let done = 0, partial = 0, untouched = 0;
  for (const s of students) {
    const st = markingStatus(s, columns);
    if (st.label === "مكتمل") done++;
    else if (st.label === "جزئي") partial++;
    else untouched++;
  }
  return { done, partial, untouched, total: students.length };
}

/** مجموع التقويم المستمر للتلميذ (للعرض الحي) — إعادة استخدام الدالة الرسمية */
export function liveContinuous(student: StudentRow, columns: MarkColumn[]): number | null {
  return continuousScore(student, columns);
}
