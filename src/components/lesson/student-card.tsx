"use client";

import * as React from "react";
import {
  Award,
  ChevronUp,
  ChevronDown,
  Minus,
  Clipboard,
  X,
  TrendingUp,
  TrendingDown,
  Share2,
} from "lucide-react";
import {
  MARK_KIND_LABELS,
  continuousScore,
  monthlyContinuous,
  SEMESTER_MONTHS,
  monthKeyFor,
  round2,
  type GradebookContent,
  type MarkColumn,
  type StudentRow,
} from "@/schemas/gradebook";

/* ============================================================
 * بطاقة التلميذ — قراءة شاملة لأداء تلميذ بنقرة واحدة
 * المعايير الأربعة + الفروض + الاختبار + الاستيفائي الشهري
 * ============================================================ */

interface Props {
  student: StudentRow;
  columns: MarkColumn[];
  months: GradebookContent["months"];
  semester: number;
  onClose: () => void;
  /** للغيابات في تقرير الولي */
  attendance?: Record<string, Record<string, string>>;
  /** اسم القسم */
  className?: string;
}

/* ألوان الأداء */
const perfColor = (v: number | null, max: number) => {
  if (v === null) return { bg: "bg-gray-50", text: "text-gray-400", label: "—" };
  const ratio = v / max;
  if (ratio >= 0.75) return { bg: "bg-emerald-50", text: "text-emerald-700", label: "ممتاز" };
  if (ratio >= 0.5) return { bg: "bg-amber-50", text: "text-amber-700", label: "مقبول" };
  return { bg: "bg-red-50", text: "text-red-600", label: "يحتاج دعمًا" };
};

/* شارات تحفيزية */
function studentBadges(student: StudentRow, columns: MarkColumn[], classAvg: number | null) {
  const cont = continuousScore(student, columns);
  const badges: { icon: string; label: string; color: string }[] = [];
  if (cont !== null && cont >= 16) badges.push({ icon: "🌟", label: "متفوق", color: "bg-emerald-100 text-emerald-800" });
  else if (cont !== null && cont < 8) badges.push({ icon: "⚠️", label: "يحتاج دعمًا", color: "bg-red-100 text-red-700" });
  if (classAvg !== null && cont !== null && cont > classAvg + 3) {
    badges.push({ icon: "🚀", label: "أعلى من معدل القسم", color: "bg-violet-100 text-violet-700" });
  }
  return badges;
}

export function StudentCard({ student, columns, months, semester, onClose, attendance, className }: Props) {
  const cont = continuousScore(student, columns);
  const contAvg = cont !== null ? round2(cont) : null;

  /* فروض واختبار */
  const devoirCols = columns.filter((c) => c.kind === "devoir");
  const examCol = columns.find((c) => c.kind === "assessment");
  const devoirs = devoirCols.map((c) => ({ label: c.label, value: student.marks[c.id] ?? null }));
  const examScore = examCol ? student.marks[examCol.id] ?? null : null;

  /* المعايير الأربعة */
  const criteria = (["discipline", "tools", "participation", "homework"] as const).map((kind) => {
    const col = columns.find((c) => c.kind === kind);
    return {
      kind,
      label: MARK_KIND_LABELS[kind],
      value: col ? student.marks[col.id] ?? null : null,
      max: 5,
    };
  });

  /* غيابات وتأخرات — لتقرير الولي */
  const attendanceRecords = Object.values(attendance ?? {});
  const absences = attendanceRecords.filter((day) => day[student.id] === "absent").length;
  const lates = attendanceRecords.filter((day) => day[student.id] === "late").length;

  /** تقرير الولي — نص منسق يُشارك مباشرة عبر واتساب */
  async function shareParentReport() {
    const lines = [
      `📋 تقرير متابعة التلميذ(ة): ${student.name}`,
      className ? `الفصل: ${className}` : "",
      "─────────────",
      `✅ التقويم المستمر: ${contAvg !== null ? `${contAvg}/20` : "لم يُنقّط بعد"}`,
      ...devoirs.map((d) => `📝 ${d.label}: ${d.value !== null ? `${d.value}/20` : "—"}`),
      `🗓 الاختبار الفصلي: ${examScore !== null ? `${examScore}/20` : "—"}`,
      absences > 0 || lates > 0
        ? `⚠️ الغيابات: ${absences} · التأخرات: ${lates}`
        : "✨ الحضور: منتظم تمامًا",
      student.note ? `💬 ملاحظة الأستاذ: ${student.note}` : "",
      "─────────────",
      contAvg !== null && contAvg >= 16
        ? "🌟 أداء ممتاز — نشكر متابعتكم"
        : contAvg !== null && contAvg < 10
          ? "🤝 يحتاج متابعة مشتركة منزلًا وقسمًا"
          : "🙏 نرجو المواصلة في المتابعة والتشجيع",
      "",
      "— أستاذ(ة) الاجتماعيات · بواسطة منصة نبراس",
    ].filter(Boolean);
    const text = lines.join("\n");
    try {
      if (navigator.share) {
        await navigator.share({ title: `تقرير ${student.name}`, text });
      } else {
        await navigator.clipboard.writeText(text);
        alert("✓ نُسخ التقرير — الصقه في محادثة الولي");
      }
    } catch {
      /* أُلغيت المشاركة */
    }
  }

  /* الاستيفائي الشهري */
  const semesterMonths = SEMESTER_MONTHS[semester] ?? SEMESTER_MONTHS[1]!;
  const monthlyData = semesterMonths.map((m) => {
    const key = monthKeyFor(semester, m.key);
    const entry = months?.[key]?.entries?.[student.id];
    return { label: m.label, key, entry, continuous: monthlyContinuous(entry) };
  });
  const monthsWithData = monthlyData.filter((m) => m.continuous !== null);

  /* الاتجاه: آخر شهر مقارنة بما قبله */
  let trend: "up" | "down" | "flat" | null = null;
  if (monthsWithData.length >= 2) {
    const last = monthsWithData[monthsWithData.length - 1]!.continuous!;
    const prev = monthsWithData[monthsWithData.length - 2]!.continuous!;
    trend = last > prev + 0.5 ? "up" : last < prev - 0.5 ? "down" : "flat";
  }

  /* معدل القسم (تقريبي من التقويم المستمر) */

  const perf = perfColor(cont, 20);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-soft sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
      >
        {/* الرأس */}
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-black text-ink-900">{student.name}</h2>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {studentBadges(student, columns, null).map((b) => (
                <span key={b.label} className={`rounded-full px-2.5 py-0.5 text-[11px] font-black ${b.color}`}>
                  {b.icon} {b.label}
                </span>
              ))}
            </div>
          </div>
          <div className="flex shrink-0 flex-col gap-1.5">
            <button
              type="button"
              onClick={() => void shareParentReport()}
              className="flex items-center gap-1.5 rounded-lg bg-brand-700 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-sm transition-colors hover:bg-brand-800"
              title="مشاركة تقرير الولي عبر واتساب أو نسخه"
            >
              <Share2 className="size-3.5" aria-hidden />
              تقرير الولي
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-ink-400 hover:bg-sand-100"
              aria-label="إغلاق البطاقة"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
        </div>

        {/* التقويم المستمر — دائرة كبيرة */}
        <div className={`mb-4 rounded-2xl border-2 p-4 text-center ${perf.bg}`}>
          <p className="text-[11px] font-bold text-ink-500">التقويم المستمر</p>
          <p className={`mt-1 text-4xl font-black ${perf.text}`}>
            {contAvg ?? "—"}
            <span className="text-lg"> /20</span>
          </p>
          <p className={`mt-0.5 text-xs font-bold ${perf.text}`}>{perf.label}</p>
          {trend ? (
            <p className="mt-1.5 flex items-center justify-center gap-1 text-xs font-bold">
              {trend === "up" ? (
                <>
                  <TrendingUp className="size-4 text-emerald-600" aria-hidden />
                  <span className="text-emerald-600">يتحسن عبر الأشهر</span>
                </>
              ) : trend === "down" ? (
                <>
                  <TrendingDown className="size-4 text-red-500" aria-hidden />
                  <span className="text-red-500">يحتاج متابعة</span>
                </>
              ) : (
                <>
                  <Minus className="size-4 text-ink-400" aria-hidden />
                  <span className="text-ink-500">مستقر</span>
                </>
              )}
            </p>
          ) : null}
        </div>

        {/* المعايير الأربعة — أشرطة */}
        <div className="mb-4">
          <p className="mb-2 text-xs font-black text-ink-700">المعايير الأربعة</p>
          <div className="space-y-2">
            {criteria.map((c) => {
              const pct = c.value !== null ? (c.value / c.max) * 100 : 0;
              const color =
                c.value === null
                  ? "bg-gray-200"
                  : c.value >= 4
                    ? "bg-emerald-500"
                    : c.value >= 3
                      ? "bg-amber-400"
                      : "bg-red-400";
              return (
                <div key={c.kind} className="flex items-center gap-2">
                  <span className="w-20 shrink-0 text-[11px] font-bold text-ink-600">{c.label}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className={`h-full rounded-full transition-all ${color}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span
                    className={`w-10 shrink-0 text-center text-xs font-black ${
                      c.value === null ? "text-gray-300" : c.value >= 4 ? "text-emerald-700" : c.value >= 3 ? "text-amber-700" : "text-red-600"
                    }`}
                  >
                    {c.value ?? "—"}/5
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* الفروض والاختبار */}
        <div className="mb-4">
          <p className="mb-2 text-xs font-black text-ink-700">التقويمات</p>
          <div className="grid grid-cols-2 gap-2">
            {devoirs.map((d) => {
              const p = perfColor(d.value, 20);
              return (
                <div key={d.label} className={`rounded-xl p-2.5 text-center ${p.bg}`}>
                  <p className="text-[10px] font-bold text-ink-500">{d.label}</p>
                  <p className={`text-lg font-black ${p.text}`}>{d.value ?? "—"}/20</p>
                </div>
              );
            })}
            {examScore !== null || examCol ? (
              <div className={`rounded-xl p-2.5 text-center ${perfColor(examScore, 20).bg}`}>
                <p className="text-[10px] font-bold text-ink-500">الاختبار الفصلي</p>
                <p className={`text-lg font-black ${perfColor(examScore, 20).text}`}>{examScore ?? "—"}/20</p>
              </div>
            ) : null}
          </div>
        </div>

        {/* الاستيفائي الشهري */}
        {monthsWithData.length > 0 ? (
          <div className="mb-4">
            <p className="mb-2 text-xs font-black text-ink-700">الاستيفائي الشهري</p>
            <div className="flex items-end justify-center gap-3">
              {monthlyData.map((m, i) => {
                const height = m.continuous !== null ? Math.max(8, (m.continuous / 20) * 60) : 4;
                const prev = i > 0 ? monthlyData[i - 1]!.continuous : null;
                const improving =
                  m.continuous !== null && prev !== null && m.continuous > prev + 0.5;
                const declining =
                  m.continuous !== null && prev !== null && m.continuous < prev - 0.5;
                return (
                  <div key={m.key} className="flex flex-col items-center gap-1">
                    {improving ? <ChevronUp className="size-3 text-emerald-600" aria-hidden /> : null}
                    {declining ? <ChevronDown className="size-3 text-red-500" aria-hidden /> : null}
                    <div
                      className={`w-10 rounded-t-lg ${
                        m.continuous === null
                          ? "bg-gray-200"
                          : m.continuous >= 15
                            ? "bg-emerald-500"
                            : m.continuous >= 10
                              ? "bg-amber-400"
                              : "bg-red-400"
                      }`}
                      style={{ height: `${height}px` }}
                      title={`${m.label}: ${m.continuous ?? "لا نقطة"}`}
                    />
                    <span className="text-[10px] font-black text-ink-600">
                      {m.continuous ?? "—"}
                    </span>
                    <span className="text-[9px] text-ink-400">{m.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* الملاحظات */}
        {student.note ? (
          <div className="rounded-xl border border-sand-200 bg-sand-50 p-3">
            <p className="flex items-center gap-1 text-xs font-black text-ink-700">
              <Clipboard className="size-3.5" aria-hidden />
              ملاحظة نوعية
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink-800">{student.note}</p>
          </div>
        ) : null}

        {/* خلاصة تربوية */}
        {contAvg !== null ? (
          <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50 p-3 text-xs leading-relaxed text-brand-900">
            <Award className="me-1 inline size-4" aria-hidden />
            {contAvg >= 16
              ? "أداء ممتاز — يمكن إشراكه في دعم زملائه (دعم الأقران)."
              : contAvg >= 12
                ? "أداء جيد — يحتاج تعزيزًا في المعايير الأدنى."
                : contAvg >= 8
                  ? "أداء متوسط — يحتاج متابعة وأنشطة علاجية مستهدفة."
                  : "يحتاج خطة دعم فورية — ركّز على المعيار الأضعف وأنشئ مذكرة معالجة."}
          </div>
        ) : (
          <p className="mt-4 text-center text-xs text-ink-400">لا نقاط بعد — أدخل نقاط المعايير لترى القراءة التربوية</p>
        )}
      </div>
    </div>
  );
}
