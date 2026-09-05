import {
  LEVEL_LABELS,
  SEMESTER_LABELS,
  schoolYear,
  continuousScore,
  type MarkColumn,
  type StudentRow,
} from "@/schemas/gradebook";

/* ============================================================
 * ورقة طباعة دفتر التنقيط — A4 أفقي، خط أميري، وثيقة حيادية.
 * البنية وفق الوثيقة الوزارية 2025-2026 (نفس مخارج Nibras_dz):
 * انضباط/10 + أنشطة/10 = تقويم مستمر /20 (محسوبة تلقائيًا)
 * + الفروض /20 + الاختبار الفصلي /20 + ملاحظات نوعية.
 * لا معدلات فصلية هنا — الرقمنة الرسمية مسؤولة عنها.
 * ============================================================ */

interface Props {
  className: string;
  level: string;
  semester: number;
  columns: MarkColumn[];
  students: StudentRow[];
}

export function GradebookPrintSheet({ className, level, semester, columns, students }: Props) {
  const discipline = columns.filter((c) => c.kind === "discipline");
  const tools = columns.filter((c) => c.kind === "tools");
  const participation = columns.filter((c) => c.kind === "participation");
  const homework = columns.filter((c) => c.kind === "homework");
  const devoirs = columns.filter((c) => c.kind === "devoir");
  const exams = columns.filter((c) => c.kind === "assessment");
  const markCols = [...discipline, ...tools, ...participation, ...homework, ...devoirs, ...exams];
  const year = schoolYear();
  const SUBJECT = "التاريخ والجغرافيا والتربية المدنية";

  const cell = "border border-black/70 px-1 py-[3px] text-center";
  const head = `${cell} bg-black/[0.04] font-bold`;
  const fmtMark = (v: number | undefined) => (v === undefined ? "" : String(v));
  const emptyColSpan = 3 + markCols.length; // رقم + اسم + تقويم مستمر + ملاحظات + الأعمدة

  return (
    <div className="text-[11px] leading-snug text-black">
      {/* الترويسة الإدارية — ثلاث خانات كالوثيقة الرسمية */}
      <table className="mb-4 w-full border-b-2 border-black/70">
        <tbody>
          <tr className="align-top">
            <td className="w-1/3 pb-2 text-center text-[11px] font-bold">
              الجمهورية الجزائرية الديمقراطية الشعبية
              <br />
              وزارة التربية الوطنية
            </td>
            <td className="w-1/3 pb-2 text-center">
              <p className="text-[13px] font-bold">دفتر التنقيط</p>
              <p className="text-[10.5px]">
                {className || "....."} — {SUBJECT}
              </p>
              <p className="text-[10.5px]">
                {LEVEL_LABELS[level] ?? level} — {SEMESTER_LABELS[semester] ?? `الفصل ${semester}`} —{" "}
                {year}
              </p>
            </td>
            <td className="w-1/3 pb-2 text-center text-[10.5px]">
              عدد التلاميذ: {students.length}
            </td>
          </tr>
        </tbody>
      </table>

      {/* جدول النقاط */}
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th rowSpan={2} className={`${head} w-8`}>الرقم</th>
            <th rowSpan={2} className={`${head} min-w-32 text-right`}>الاسم واللقب</th>
            {discipline.length + tools.length === 1 ? (
              <th rowSpan={2} className={head}>الانضباط والمواظبة /10</th>
            ) : discipline.length + tools.length > 1 ? (
              <th colSpan={discipline.length + tools.length} className={head}>الانضباط والمواظبة /10</th>
            ) : null}
            {participation.length + homework.length === 1 ? (
              <th rowSpan={2} className={head}>إنجاز الأنشطة /10</th>
            ) : participation.length + homework.length > 1 ? (
              <th colSpan={participation.length + homework.length} className={head}>إنجاز الأنشطة /10</th>
            ) : null}
            <th rowSpan={2} className={`${head} bg-black/[0.08]`}>التقويم المستمر /20</th>
            {devoirs.length === 1 ? (
              <th rowSpan={2} className={head}>{devoirs[0]!.label} /20</th>
            ) : devoirs.length > 1 ? (
              <th colSpan={devoirs.length} className={head}>الفروض /20</th>
            ) : null}
            {exams.length === 1 ? (
              <th rowSpan={2} className={head}>التقويم التحصيلي (الاختبار الفصلي) /20</th>
            ) : exams.length > 1 ? (
              <th colSpan={exams.length} className={head}>التقويم التحصيلي (الاختبار الفصلي) /20</th>
            ) : null}
            <th rowSpan={2} className={`${head} min-w-24`}>ملاحظات نوعية</th>
          </tr>
          <tr>
            {[...discipline, ...tools].length > 1
              ? [...discipline, ...tools].map((c) => <th key={c.id} className={head}>{c.label}</th>)
              : null}
            {[...participation, ...homework].length > 1
              ? [...participation, ...homework].map((c) => <th key={c.id} className={head}>{c.label}</th>)
              : null}
            {devoirs.length > 1 ? devoirs.map((c) => <th key={c.id} className={head}>{c.label}</th>) : null}
            {exams.length > 1 ? exams.map((c) => <th key={c.id} className={head}>{c.label}</th>) : null}
          </tr>
        </thead>
        <tbody>
          {students.length === 0 ? (
            <tr>
              <td colSpan={emptyColSpan} className={`${cell} py-6`}>
                لا تلاميذ بعد
              </td>
            </tr>
          ) : (
            students.map((student, i) => {
              const continuous = continuousScore(student, columns);
              return (
                <tr key={student.id}>
                  <td className={cell}>{i + 1}</td>
                  <td className={`${cell} text-right font-semibold`}>{student.name}</td>
                  {[...discipline, ...tools].map((c) => (
                    <td key={c.id} className={cell}>{fmtMark(student.marks[c.id])}</td>
                  ))}
                  {[...participation, ...homework].map((c) => (
                    <td key={c.id} className={cell}>{fmtMark(student.marks[c.id])}</td>
                  ))}
                  <td className={`${cell} font-bold`}>
                    {continuous === null ? "" : String(continuous)}
                  </td>
                  {devoirs.map((c) => (
                    <td key={c.id} className={cell}>{fmtMark(student.marks[c.id])}</td>
                  ))}
                  {exams.map((c) => (
                    <td key={c.id} className={cell}>{fmtMark(student.marks[c.id])}</td>
                  ))}
                  <td className={`${cell} text-right text-[10px]`}>{student.note ?? ""}</td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>

      {/* التوقيعات */}
      <div className="mt-12 flex justify-between text-[11px] font-bold">
        <p>إمضاء الأستاذ(ة)</p>
        <p>إمضاء مدير(ة) المؤسسة</p>
      </div>
    </div>
  );
}
