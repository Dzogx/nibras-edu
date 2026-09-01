"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  Minus,
  Printer,
  Plus,
  TrendingUp,
  Users,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";

/* ============================================================
 * كشف التنقيط — المراقبة المستمرة الرقمية
 * يتغذى من مساعد التصحيح + إدخال يدوي + إحصاءات + تصدير
 * ============================================================ */

interface StudentRow {
  name: string;
  count: number;
  average: number;
  lastScore: number;
  trend: "up" | "down" | "flat";
  weakest?: string;
  entries: { title: string; score: number; kind: string; date: string }[];
}

interface GradebookResponse {
  gradebook: { className: string; entries: unknown[] };
  students: StudentRow[];
  classAvg: number;
  distribution: { excellent: number; good: number; average: number; weak: number; veryWeak: number };
  totalEntries: number;
}

const KIND_LABELS: Record<string, string> = {
  formative: "تكويني",
  exam: "اختبار",
  integration: "إدماجي",
};

export default function GradebookPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { push } = useToast();

  const [studentName, setStudentName] = React.useState("");
  const [score, setScore] = React.useState("");
  const [kind, setKind] = React.useState<"formative" | "exam" | "integration">("formative");
  const [assessmentTitle, setAssessmentTitle] = React.useState("");
  const [adding, setAdding] = React.useState(false);
  const [className, setClassName] = React.useState("");

  const { data } = useQuery({
    queryKey: ["gradebook", params.id],
    queryFn: () => api<GradebookResponse>(`/api/gradebook?lessonId=${params.id}`),
  });

  React.useEffect(() => {
    if (data?.gradebook?.className) setClassName(data.gradebook.className);
  }, [data?.gradebook?.className]);

  async function addEntry() {
    if (!studentName.trim() || !score) {
      push({ tone: "warning", title: "أكمل البيانات", description: "اسم التلميذ والعلامة" });
      return;
    }
    setAdding(true);
    try {
      await api("/api/gradebook", {
        method: "POST",
        body: JSON.stringify({
          lessonId: params.id,
          studentName: studentName.trim(),
          score: Number(score),
          kind,
          assessmentTitle: assessmentTitle.trim() || "تقويم",
        }),
      });
      push({ tone: "success", title: "سُجّلت العلامة ✓" });
      setStudentName("");
      setScore("");
      setAssessmentTitle("");
      await queryClient.invalidateQueries({ queryKey: ["gradebook"] });
    } catch {
      push({ tone: "error", title: "تعذّر التسجيل" });
    } finally {
      setAdding(false);
    }
  }

  async function _deleteEntry(entryId: string) {
    try {
      await api(`/api/gradebook?lessonId=${params.id}&entryId=${entryId}`, { method: "DELETE" });
      await queryClient.invalidateQueries({ queryKey: ["gradebook"] });
    } catch {
      push({ tone: "error", title: "تعذّر الحذف" });
    }
  }

  async function exportSheet() {
    try {
      const res = await api<{ text: string }>("/api/gradebook", {
        method: "PATCH",
        body: JSON.stringify({ lessonId: params.id, className }),
      });
      // نفتح نافذة الطباعة
      const w = window.open("", "_blank");
      if (w) {
        w.document.write(`<html dir="rtl"><head><title>كشف التنقيط</title><style>body{font-family:Tahoma,Arial;padding:20px;direction:rtl;font-size:13px;line-height:1.8;white-space:pre}th{text-align:right}</style></head><body>${res.text}</body></html>`);
        w.document.close();
        w.print();
      }
      push({ tone: "success", title: "كشف الفصل جاهز للطباعة 🖨️" });
    } catch {
      push({ tone: "error", title: "تعذّر التصدير" });
    }
  }

  const students = data?.students ?? [];
  const classAvg = data?.classAvg ?? 0;
  const dist = data?.distribution;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <h1 className="flex items-center gap-2 text-xl font-black text-ink-900">
          <Users className="size-6 text-brand-700" aria-hidden />
          كشف التنقيط — المراقبة المستمرة
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-600">
          سجل علامات القسم الرقمي: يتغذى تلقائيًا من مساعد التصحيح + إدخال يدوي سريع. إحصاءات،
          تقدم فردي، توزيع مستويات، وكشف فصل رسمي قابل للطباعة.
        </p>
      </div>

      {/* إحصاءات سريعة */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: "التلاميذ", value: students.length, color: "text-violet-700 bg-violet-50 border-violet-200" },
          { label: "العلامات", value: data?.totalEntries ?? 0, color: "text-brand-700 bg-brand-50 border-brand-200" },
          { label: "متوسط القسم", value: `${classAvg}/20`, color: "text-teal-700 bg-teal-50 border-teal-200" },
          { label: "متفوقون (16+)", value: dist?.excellent ?? 0, color: "text-emerald-700 bg-emerald-50 border-emerald-200" },
          { label: "متأخرون (<8)", value: (dist?.weak ?? 0) + (dist?.veryWeak ?? 0), color: "text-red-700 bg-red-50 border-red-200" },
        ].map((s) => (
          <div key={s.label} className={`rounded-xl border p-3 text-center ${s.color}`}>
            <p className="text-xl font-black">{s.value}</p>
            <p className="text-[10px] font-bold">{s.label}</p>
          </div>
        ))}
      </div>

      {/* إدخال سريع */}
      <Card>
        <CardContent className="p-5">
          <h2 className="mb-3 text-base font-black text-ink-900">إدخال علامة</h2>
          <div className="grid gap-3 sm:grid-cols-5">
            <div className="sm:col-span-2">
              <Label>التلميذ(ة)</Label>
              <Input value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="الاسم واللقب" />
            </div>
            <div>
              <Label>النوع</Label>
              <Select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
                <option value="formative">تكويني</option>
                <option value="exam">اختبار</option>
                <option value="integration">إدماجي</option>
              </Select>
            </div>
            <div>
              <Label>التقويم</Label>
              <Input value={assessmentTitle} onChange={(e) => setAssessmentTitle(e.target.value)} placeholder="مثال: تقويم 1" />
            </div>
            <div>
              <Label>العلامة /20</Label>
              <div className="flex gap-2">
                <Input type="number" min={0} max={20} step={0.25} value={score} onChange={(e) => setScore(e.target.value)} />
                <Button size="sm" onClick={addEntry} loading={adding} disabled={adding}>
                  <Plus className="size-4" aria-hidden />
                </Button>
              </div>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-ink-500">
            💡 عند استعمال «مساعد التصحيح» تُسجّل العلامة تلقائيًا هنا — هذا الإدخال للتقويمات الورقية
          </p>
        </CardContent>
      </Card>

      {/* جدول التلاميذ */}
      <Card>
        <CardContent className="p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-black text-ink-900">تلاميذ القسم ({students.length})</h2>
            <div className="flex items-center gap-2">
              <Input
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="اسم القسم (مثال: 4/1)"
                className="!w-32"
              />
              <Button variant="outline" size="sm" onClick={exportSheet}>
                <Printer className="size-4" aria-hidden />
                كشف الفصل
              </Button>
            </div>
          </div>

          {students.length === 0 ? (
            <p className="text-sm text-ink-500">
              لا علامات بعد — أضف أول علامة فوق، أو استعمل «مساعد التصحيح» من أي تقويم
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-gray-300">
                    <th className="p-2 text-start text-xs font-black">الرقم</th>
                    <th className="p-2 text-start text-xs font-black">اللقب والاسم</th>
                    <th className="p-2 text-center text-xs font-black">التقويمات</th>
                    <th className="p-2 text-center text-xs font-black">المعدل</th>
                    <th className="p-2 text-center text-xs font-black">التقدم</th>
                    <th className="p-2 text-start text-xs font-black">أضعف معيار</th>
                    <th className="p-2 text-center text-xs font-black">تفصيل</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s, i) => (
                    <tr key={s.name} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="p-2 text-center text-xs text-gray-500">{i + 1}</td>
                      <td className="p-2 font-bold text-ink-900">{s.name}</td>
                      <td className="p-2 text-center text-xs text-gray-600">{s.count}</td>
                      <td className="p-2 text-center">
                        <span
                          className={`rounded-lg px-2.5 py-1 text-sm font-black ${
                            s.average >= 12
                              ? "bg-emerald-100 text-emerald-800"
                              : s.average >= 8
                                ? "bg-amber-100 text-amber-800"
                                : "bg-red-100 text-red-700"
                          }`}
                        >
                          {s.average}
                        </span>
                      </td>
                      <td className="p-2 text-center">
                        {s.trend === "up" ? (
                          <ArrowUp className="mx-auto size-4 text-emerald-600" aria-hidden />
                        ) : s.trend === "down" ? (
                          <ArrowDown className="mx-auto size-4 text-red-500" aria-label="نزول" />
                        ) : (
                          <Minus className="mx-auto size-4 text-gray-300" aria-label="ثبات" />
                        )}
                      </td>
                      <td className="p-2 text-xs text-gray-600">{s.weakest ?? "—"}</td>
                      <td className="p-2">
                        <details className="text-xs">
                          <summary className="cursor-pointer font-bold text-brand-700">عرض</summary>
                          <ul className="mt-1 space-y-1 text-gray-600">
                            {s.entries.map((e, j) => (
                              <li key={j} className="flex items-center justify-between gap-2">
                                <span>{e.title} ({KIND_LABELS[e.kind] ?? e.kind})</span>
                                <span className="font-bold">{e.score}</span>
                                <span className="text-[10px] text-gray-400">{new Date(e.date).toLocaleDateString("ar-DZ")}</span>
                              </li>
                            ))}
                          </ul>
                        </details>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* توزيع المستويات */}
      {dist && students.length > 0 ? (
        <Card>
          <CardContent className="p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-black text-ink-900">
              <TrendingUp className="size-5 text-brand-700" aria-hidden />
              توزيع مستويات القسم
            </h2>
            <div className="space-y-2">
              {[
                { label: "ممتاز (16-20)", count: dist.excellent, color: "bg-emerald-500" },
                { label: "جيد (12-16)", count: dist.good, color: "bg-teal-500" },
                { label: "متوسط (8-12)", count: dist.average, color: "bg-amber-400" },
                { label: "ضعيف (5-8)", count: dist.weak, color: "bg-orange-400" },
                { label: "ضعيف جدًا (0-5)", count: dist.veryWeak, color: "bg-red-500" },
              ].map((d) => {
                const total = students.length || 1;
                const pct = Math.round((d.count / total) * 100);
                return (
                  <div key={d.label} className="flex items-center gap-3">
                    <span className="w-32 text-xs font-bold text-ink-700">{d.label}</span>
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-gray-100">
                      <div className={`h-full rounded-full ${d.color}`} style={{ width: `${Math.max(2, pct)}%` }} />
                    </div>
                    <span className="w-14 text-xs font-black text-ink-700">{d.count} ({pct}%)</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
