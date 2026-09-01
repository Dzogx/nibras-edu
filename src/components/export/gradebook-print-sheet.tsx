import {
  LEVEL_LABELS,
  SEMESTER_LABELS,
  schoolYear,
  studentAverages,
  round2,
  type MarkColumn,
  type StudentRow,
} from "@/schemas/gradebook";

/* ============================================================
 * ورقة طباعة دفتر التنقيط — A4 أفقي، خط أميري، إطار رسمي بسيط
 * نقاط الفروض والتقويم المستمر + المعدلات + توقيعان
 * ============================================================ */

interface Props {
  className: string;
  level: string;
  semester: number;
  columns: MarkColumn[];
  students: StudentRow[];
}

export function GradebookPrintSheet({ className, level, semester, columns, students }: Props) {
  const continu = columns.filter((c) => c.kind === "continu");
  const devoirs = columns.filter((c) => c.kind === "devoir");
  const year = schoolYear();

  const rows = students.map((s) => ({ student: s, avg: studentAverages(s, columns) }));
  const classAvg = (pick: (r: (typeof rows)[number]) => number | null) => {
    const vals = rows.map(pick).filter((v): v is number => v !== null);
    return vals.length > 0 ? round2(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  };
  const colAvg = (colId: string) => {
    const vals = students
      .map((s) => s.marks[colId])
      .filter((v): v is number => typeof v === "number");
    return vals.length > 0 ? round2(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  };
  const fmt = (v: number | null | undefined) => (v === null || v === undefined ? "—" : String(v));

  const cell = "border border-black/70 px-1 py-[3px] text-center";
  const head = `${cell} bg-black/[0.04] font-bold`;

  return (
    <div className="text-[11px] leading-snug text-black">
      {/* الترويسة الإدارية */}
      <div className="mb-3 text-center">
        <p className="text-[13px] font-bold">الجمهورية الجزائرية الديمقراطية الشعبية</p>
        <p className="text-[12px] font-bold">وزارة التربية الوطنية</p>
        <p className="mt-1 text-[11px]">متوسطة: ..........................................</p>
      </div>

      <div className="mb-2 flex items-end justify-between gap-4 border-b-2 border-black/70 pb-2">
        <p className="text-[13px] font-bold">دفتر التنقيط</p>
        <p className="text-[11px] font-bold">المادة: التاريخ والجغرافيا والتربية المدنية</p>
      </div>

      <div className="mb-3 grid grid-cols-4 gap-2 text-center text-[10.5px] font-bold">
        <p>المستوى: {LEVEL_LABELS[level] ?? level}</p>
        <p>القسم: {className || "....."}</p>
        <p>{SEMESTER_LABELS[semester] ?? `الفصل ${semester}`}</p>
        <p>السنة الدراسية: {year}</p>
      </div>

      {/* جدول النقاط */}
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th rowSpan={2} className={`${head} w-8`}>الرقم</th>
            <th rowSpan={2} className={`${head} min-w-32 text-right`}>اللقب والاسم</th>
            <th colSpan={Math.max(1, continu.length)} className={head}>التقويم المستمر</th>
            <th colSpan={Math.max(1, devoirs.length)} className={head}>الفروض</th>
            <th rowSpan={2} className={head}>م. التقويم</th>
            <th rowSpan={2} className={head}>م. الفروض</th>
            <th rowSpan={2} className={`${head} bg-black/[0.08]`}>المعدل</th>
          </tr>
          <tr>
            {(continu.length > 0 ? continu : [null]).map((c, i) => (
              <th key={`c${i}`} className={head}>{c?.label ?? "—"}</th>
            ))}
            {(devoirs.length > 0 ? devoirs : [null]).map((c, i) => (
              <th key={`d${i}`} className={head}>{c?.label ?? "—"}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={5 + continu.length + devoirs.length} className={`${cell} py-6`}>
                لا تلاميذ بعد
              </td>
            </tr>
          ) : (
            rows.map(({ student, avg }, i) => (
              <tr key={student.id}>
                <td className={cell}>{i + 1}</td>
                <td className={`${cell} text-right font-semibold`}>{student.name}</td>
                {(continu.length > 0 ? continu : [null]).map((c, j) => (
                  <td key={`c${j}`} className={cell}>
                    {c ? (student.marks[c.id] ?? "—") : "—"}
                  </td>
                ))}
                {(devoirs.length > 0 ? devoirs : [null]).map((c, j) => (
                  <td key={`d${j}`} className={cell}>
                    {c ? (student.marks[c.id] ?? "—") : "—"}
                  </td>
                ))}
                <td className={cell}>{fmt(avg.continuAvg)}</td>
                <td className={cell}>{fmt(avg.devoirAvg)}</td>
                <td className={`${cell} font-bold`}>{fmt(avg.overall)}</td>
              </tr>
            ))
          )}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-black/70">
            <td colSpan={2} className={`${head} text-right`}>معدل القسم</td>
            {(continu.length > 0 ? continu : [null]).map((c, i) => (
              <td key={`c${i}`} className={head}>{c ? fmt(colAvg(c.id)) : "—"}</td>
            ))}
            {(devoirs.length > 0 ? devoirs : [null]).map((c, i) => (
              <td key={`d${i}`} className={head}>{c ? fmt(colAvg(c.id)) : "—"}</td>
            ))}
            <td className={head}>{fmt(classAvg((r) => r.avg.continuAvg))}</td>
            <td className={head}>{fmt(classAvg((r) => r.avg.devoirAvg))}</td>
            <td className={`${head} bg-black/[0.08]`}>{fmt(classAvg((r) => r.avg.overall))}</td>
          </tr>
        </tfoot>
      </table>

      <p className="mt-2 text-[9.5px] text-black/70">
        المعدل الفصلي = (معدل الفروض + معدل التقويم المستمر) ÷ 2 — النقاط من 20
      </p>

      {/* التوقيعات */}
      <div className="mt-10 flex justify-between text-[11px] font-bold">
        <p>توقيع الأستاذ(ة)</p>
        <p>تأشير المفتش(ة)</p>
      </div>
    </div>
  );
}
