"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/lib/api-client";
import type { ClassTrends } from "@/services/class-trends";

/* ============================================================
 * P4.5 — اتجاهات القسم من التصحيحات الأصلية
 * (مساعد التصحيح عبر كل الدروس) — حتمية، والإحصاء نافذة
 * على البيانات الأصلية لا بديل عنها.
 * ============================================================ */

interface TrendsResponse {
  trends: ClassTrends | null;
  source: "corrections-table" | "lessons-meta";
}

export function CorrectionsTrendsSection() {
  const { data } = useQuery<TrendsResponse>({
    queryKey: ["insights-trends"],
    queryFn: () => api("/api/insights/trends"),
  });
  const t = data?.trends;
  if (!t || t.papers === 0) {
    return (
      <Card>
        <CardContent className="p-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink-900">
            <Activity className="size-5 text-brand-700" aria-hidden />
            اتجاهات القسم من التصحيحات
          </h2>
          <p className="mt-2 text-sm text-ink-500">
            لا تصحيحات محفوظة بعد — صحّح أوراقًا بـ«مساعد التصحيح» (من أي درس) وستظهر هنا
            الاتجاهات الشهرية وتقدم كل تلميذ عبر الدروس.
          </p>
        </CardContent>
      </Card>
    );
  }
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink-900">
            <Activity className="size-5 text-brand-700" aria-hidden />
            اتجاهات القسم من التصحيحات ({t.papers} ورقة · {t.students} تلميذًا)
          </h2>
          {t.overall && (
            <span
              className={`rounded-xl border px-3 py-1 text-xs font-bold ${
                t.overall.delta >= 1
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : t.overall.delta <= -1
                    ? "border-red-300 bg-red-50 text-red-700"
                    : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              {t.monthly[0]!.label}: {t.overall.firstAvg20}/20 ← {t.monthly[t.monthly.length - 1]!.label}:{" "}
              {t.overall.lastAvg20}/20 ({t.overall.delta >= 0 ? "+" : ""}
              {t.overall.delta})
            </span>
          )}
          {t.weakest && (
            <span
              className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800"
              title="أدنى معيار متوسطًا عبر كل التصحيحات — مرشح هدف المعالجة"
            >
              أضعف معيار عام: {t.weakest.label} ({t.weakest.avg5}/5)
            </span>
          )}
        </div>

        {/* الأعمدة الشهرية */}
        <div className="mt-4 flex items-end gap-3 overflow-x-auto pb-2">
          {t.monthly.map((m) => (
            <div key={m.month} className="flex w-24 shrink-0 flex-col items-center gap-1">
              <span className="text-xs font-bold text-ink-800">{m.avg20}/20</span>
              <div
                className="w-14 rounded-t-lg bg-gradient-to-t from-brand-600 to-brand-400"
                style={{ height: `${Math.max(8, (m.avg20 / 20) * 120)}px` }}
                title={`${m.papers} ورقة — ${m.weakRate}% متعثرة`}
              />
              <span className="text-[10px] font-bold text-ink-500">{m.label}</span>
              <span className="text-[10px] text-ink-400">{m.papers} ورقة</span>
              {m.weakRate > 0 && (
                <span className={`text-[10px] font-bold ${m.weakRate >= 50 ? "text-red-600" : "text-amber-600"}`}>
                  ⚠ {m.weakRate}%
                </span>
              )}
            </div>
          ))}
        </div>

        {/* المعايير: أول شهر ← آخر شهر */}
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {t.criteria.map((c) => (
            <div key={c.key} className="flex items-center justify-between gap-2 rounded-xl border border-sand-200 bg-sand-50/60 px-3 py-2">
              <span className="text-xs font-bold text-ink-700">{c.label}</span>
              <span className="text-xs font-bold text-ink-800">
                {c.first}/5 ← {c.last}/5{" "}
                <span className={c.delta >= 0.5 ? "text-emerald-700" : c.delta <= -0.5 ? "text-red-600" : "text-ink-400"}>
                  ({c.delta >= 0 ? "+" : ""}
                  {c.delta})
                </span>
              </span>
            </div>
          ))}
        </div>

        {/* التلاميذ */}
        <details className="group mt-4">
          <summary className="cursor-pointer list-none text-sm font-bold text-brand-700">
            ▸ تقدم كل تلميذ عبر الدروس ({t.studentsTrend.length})
          </summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="border-b border-sand-200 text-right text-xs text-ink-400">
                  <th className="pb-2 pr-2 font-bold">التلميذ</th>
                  <th className="pb-2 font-bold">أول شهر /20</th>
                  <th className="pb-2 font-bold">آخر شهر /20</th>
                  <th className="pb-2 font-bold">الفرق</th>
                  <th className="pb-2 font-bold">الأوراق</th>
                  <th className="pb-2 font-bold">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {t.studentsTrend.map((s) => (
                  <tr key={s.name} className="border-b border-sand-100">
                    <td className="py-2 pr-2 text-xs font-semibold text-ink-800">{s.name}</td>
                    <td className="py-2 text-xs">{s.firstAvg20}</td>
                    <td className="py-2 text-xs font-bold">{s.lastAvg20}</td>
                    <td className={`py-2 text-xs font-bold ${s.delta >= 0 ? "text-emerald-700" : "text-red-600"}`}>
                      {s.delta >= 0 ? "+" : ""}
                      {s.delta}
                    </td>
                    <td className="py-2 text-xs text-ink-500">{s.papers}</td>
                    <td className="py-2 text-xs">
                      {s.needsSupport ? (
                        <span className="font-bold text-red-600">يحتاج دعمًا</span>
                      ) : (
                        <span className="text-emerald-600">✓</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        <p className="mt-3 text-[10px] text-ink-400">
          محسوبة حتميًا من التصحيحات الأصلية ({data?.source === "corrections-table" ? "جدول التصحيحات" : "ذاكرة الدروس"})
          — البيانات الأصلية تبقى المصدر في كل درس.
        </p>
      </CardContent>
    </Card>
  );
}
