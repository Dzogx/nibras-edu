"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";
import {
  TrendingUp,
  Users,
  CalendarCheck,
  GraduationCap,
  Award,
  AlertTriangle,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/lib/api-client";
import { CorrectionsTrendsSection } from "@/components/analytics/corrections-trends";

/* ============================================================
 * لوحة تحليلات الفصل — إحصاءات الأداء والحضور
 * تعمل على بيانات دفتر التنقيط الفعلية
 * ============================================================ */

interface GradebookSummary {
  id: string;
  className: string;
  level: string;
  studentCount: number;
  average: number;
  topStudent: { name: string; avg: number } | null;
  strugglingStudents: { name: string; avg: number }[];
  attendanceRate: number;
  marksDistribution: { range: string; count: number }[];
  monthlyTrend: { month: string; avg: number }[];
}

interface AnalyticsResponse {
  gradebooks: GradebookSummary[];
  totals: {
    totalStudents: number;
    overallAverage: number;
    overallAttendance: number;
    honorRoll: string[];
    supportList: string[];
  };
}



export default function AnalyticsPage() {
  const { data, isLoading } = useQuery<AnalyticsResponse>({
    queryKey: ["analytics"],
    queryFn: () => api("/api/analytics/class"),
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-brand-200 border-t-brand-700" />
          <p className="mt-3 text-sm text-ink-500">جاري تحميل التحليلات…</p>
        </div>
      </div>
    );
  }

  if (!data || data.gradebooks.length === 0) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
        <GraduationCap className="size-14 text-brand-300" aria-hidden />
        <h2 className="text-xl font-bold text-ink-900">لا توجد بيانات بعد</h2>
        <p className="max-w-md text-sm leading-relaxed text-ink-500">
          التحليلات تُبنى على بيانات دفتر التنقيط الفعلية. أنشئ دفترًا وأدخل
          علامات وحضور تلاميذك، ثم عد هنا لترى الصورة كاملة.
        </p>
      </div>
    );
  }

  const t = data.totals;

  return (
    <div className="page-enter space-y-6">
      {/* الترويسة */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900 md:text-3xl">
            لوحة تحليلات <span className="text-brand-700">الفصل</span>
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            صورة شاملة لأداء تلاميذك — معدلات، حضور، واتجاهات
          </p>
        </div>
      </div>

      {/* البطاقات الرقمية */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard
          icon={<Users className="size-5 text-brand-700" />}
          value={t.totalStudents}
          label="تلميذًا"
        />
        <StatCard
          icon={<TrendingUp className="size-5 text-brand-700" />}
          value={`${t.overallAverage.toFixed(1)}/20`}
          label="المعدل العام"
          tone={t.overallAverage >= 10 ? "good" : t.overallAverage >= 8 ? "ok" : "warn"}
        />
        <StatCard
          icon={<CalendarCheck className="size-5 text-brand-700" />}
          value={`${t.overallAttendance}%`}
          label="نسبة الحضور"
          tone={t.overallAttendance >= 85 ? "good" : "warn"}
        />
        <StatCard
          icon={<Award className="size-5 text-amber-600" />}
          value={t.honorRoll.length}
          label="لوحة الشرف"
          tone="good"
        />
      </div>

      {/* لكل دفتر: الرسوم البيانية */}
      {data.gradebooks.map((gb) => (
        <Card key={gb.id}>
          <CardContent className="p-6">
            <h2 className="mb-1 text-lg font-bold text-ink-900">
              {gb.className}
              <span className="ms-2 text-xs font-bold text-ink-400">{gb.level}</span>
            </h2>
            <p className="mb-4 text-xs text-ink-500">
              {gb.studentCount} تلميذًا · معدل {gb.average.toFixed(1)}/20 · حضور {gb.attendanceRate}%
            </p>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* توزيع العلامات */}
              <div>
                <h3 className="mb-2 text-sm font-bold text-ink-700">توزيع العلامات</h3>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={gb.marksDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="range" tick={{ fontSize: 12 }} reversed />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{ direction: "rtl", fontFamily: "inherit" }}
                      formatter={(v) => [`${v} تلميذ`, ""]}
                    />
                    <Bar dataKey="count" fill="#1f7060" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* الاتجاه الشهري */}
              <div>
                <h3 className="mb-2 text-sm font-bold text-ink-700">تطور المعدل</h3>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={gb.monthlyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} reversed />
                    <YAxis domain={[0, 20]} tick={{ fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{ direction: "rtl", fontFamily: "inherit" }}
                      formatter={(v) => [`${Number(v).toFixed(1)}/20`, "المعدل"]}
                    />
                    <Line
                      type="monotone"
                      dataKey="avg"
                      stroke="#1f7060"
                      strokeWidth={2.5}
                      dot={{ fill: "#c9a227", r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* لوحة الشرف + قائمة الدعم */}
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {gb.topStudent && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <p className="mb-1 flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                    <Award className="size-4" aria-hidden /> لوحة الشرف
                  </p>
                  <p className="text-sm font-bold text-emerald-900">
                    {gb.topStudent.name} — {gb.topStudent.avg.toFixed(1)}/20
                  </p>
                </div>
              )}
              {gb.strugglingStudents.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <p className="mb-1 flex items-center gap-1.5 text-xs font-bold text-amber-700">
                    <AlertTriangle className="size-4" aria-hidden /> قائمة الدعم
                  </p>
                  <ul className="text-xs leading-relaxed text-amber-900">
                    {gb.strugglingStudents.map((s, i) => (
                      <li key={i}>
                        {s.name} — {s.avg.toFixed(1)}/20
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ))}

      {/* P4.5: اتجاهات القسم من التصحيحات الأصلية (عبر الدروس) */}
      <CorrectionsTrendsSection />
    </div>
  );
}

function StatCard({
  icon,
  value,
  label,
  tone = "neutral",
}: {
  icon: React.ReactNode;
  value: string | number;
  label: string;
  tone?: "neutral" | "good" | "ok" | "warn";
}) {
  const colors = {
    neutral: "text-ink-900",
    good: "text-emerald-700",
    ok: "text-amber-600",
    warn: "text-red-600",
  };
  return (
    <div className="flex items-center gap-3 rounded-xl border border-sand-200 bg-white p-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50">
        {icon}
      </span>
      <div>
        <p className={`font-['Cairo'] text-xl font-extrabold ${colors[tone]}`}>{value}</p>
        <p className="text-xs font-bold text-ink-500">{label}</p>
      </div>
    </div>
  );
}
