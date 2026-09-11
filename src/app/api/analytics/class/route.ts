import { handleRoute, ok } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import type { GradebookContent } from "@/schemas/gradebook";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/* ============================================================
 * تحليلات الفصل — GET /api/analytics/class
 * يجمع إحصاءات كل دفاتر التنقيط: معدلات، حضور، توزيع، اتجاه
 * ============================================================ */

interface StudentStat {
  name: string;
  avg: number;
  absences: number;
}

function analyzeGradebook(content: GradebookContent) {
  const students = content.students ?? [];
  const columns = content.columns ?? [];
  const markColumns = columns.filter((c: { kind?: string }) => c.kind === "mark" || c.kind === "monthly");

  // إحصاء كل تلميذ
  const stats: StudentStat[] = students.map((st: { id: string; name: string; marks?: Record<string, number> }) => {
    const marks = st.marks ?? {};
    const values = markColumns
      .map((c: { id: string }) => marks[c.id])
      .filter((v: unknown): v is number => typeof v === "number" && v >= 0);
    const avg = values.length > 0 ? values.reduce((a: number, b: number) => a + b, 0) / values.length : 0;
    const att = content.attendance?.[st.id] ?? {};
    const absences = Object.values(att).filter((s: unknown) => s === "absent").length;
    return { name: st.name, avg, absences };
  });

  // المعدل العام
  const withMarks = stats.filter((s) => s.avg > 0);
  const overallAvg = withMarks.length > 0
    ? withMarks.reduce((a, b) => a + b.avg, 0) / withMarks.length
    : 0;

  // توزيع العلامات
  const ranges = [
    { range: "0-5", min: 0, max: 5 },
    { range: "6-9", min: 5, max: 10 },
    { range: "10-14", min: 10, max: 15 },
    { range: "15-20", min: 15, max: 21 },
  ];
  const distribution = ranges.map((r) => ({
    range: r.range,
    count: withMarks.filter((s) => s.avg >= r.min && s.avg < r.max).length,
  }));

  // لوحة الشرف + قائمة الدعم
  const sorted = [...withMarks].sort((a, b) => b.avg - a.avg);
  const top = sorted[0] ?? null;
  const struggling = sorted.filter((s) => s.avg < 8).slice(-5).reverse();

  // نسبة الحضور
  const totalRecords = students.reduce((acc: number, st: { id: string }) => {
    const att = content.attendance?.[st.id] ?? {};
    return acc + Object.keys(att).length;
  }, 0);
  const totalPresent = students.reduce((acc: number, st: { id: string }) => {
    const att = content.attendance?.[st.id] ?? {};
    return acc + Object.values(att).filter((s: unknown) => s === "present").length;
  }, 0);
  const attendanceRate = totalRecords > 0 ? Math.round((totalPresent / totalRecords) * 100) : 0;

  // الاتجاه الشهري (تقريبي — حسب ترتيب الأعمدة)
  const monthlyTrend: { month: string; avg: number }[] = [];
  const monthlyCols = markColumns.slice(0, 6);
  monthlyCols.forEach((col: { title?: string; id: string }, idx: number) => {
    const vals = students
      .map((st: { marks?: Record<string, number> }) => st.marks?.[col.id])
      .filter((v: unknown): v is number => typeof v === "number" && v >= 0);
    if (vals.length > 0) {
      monthlyTrend.push({
        month: col.title ?? `ع${idx + 1}`,
        avg: vals.reduce((a: number, b: number) => a + b, 0) / vals.length,
      });
    }
  });

  return {
    studentCount: students.length,
    average: overallAvg,
    topStudent: top ? { name: top.name, avg: top.avg } : null,
    strugglingStudents: struggling.map((s) => ({ name: s.name, avg: s.avg })),
    attendanceRate,
    marksDistribution: distribution,
    monthlyTrend,
  };
}

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();
    const gradebooks = await repo.listGradebooks(user.id);

    const summaries = gradebooks.map((gb) => {
      const analysis = analyzeGradebook(gb.content);
      return {
        id: gb.id,
        className: gb.className,
        level: gb.level,
        ...analysis,
      };
    });

    const allStudents = summaries.reduce((a, s) => a + s.studentCount, 0);
    const withAvg = summaries.filter((s) => s.average > 0);
    const overallAvg = withAvg.length > 0
      ? withAvg.reduce((a, s) => a + s.average, 0) / withAvg.length
      : 0;
    const overallAttendance = summaries.length > 0
      ? Math.round(summaries.reduce((a, s) => a + s.attendanceRate, 0) / summaries.length)
      : 0;
    const honorRoll = summaries
      .flatMap((s) => (s.topStudent ? [`${s.topStudent.name} (${s.className})`] : []));
    const supportList = summaries.flatMap((s) =>
      s.strugglingStudents.map((st) => `${st.name} (${s.className})`),
    );

    return ok({
      gradebooks: summaries,
      totals: {
        totalStudents: allStudents,
        overallAverage: Math.round(overallAvg * 10) / 10,
        overallAttendance,
        honorRoll,
        supportList,
      },
    });
  });
}
