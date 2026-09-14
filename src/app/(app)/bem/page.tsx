"use client";

import * as React from "react";
import { Award, BarChart3, CalendarDays, FileSearch, Hourglass, Layers, MapPinned, MessageSquareQuote, Printer, Target, TrendingUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  BEM_SITUATIONS,
  BEM_TOPIC_STATS,
  BEM_OPENERS,
  bemCoverageYears,
  type BemSubject,
} from "@/data/bem-exams";
import { useRouter } from "next/navigation";
import { getAvailableSegments } from "@/data/situations";

/* ═══ الرفيق: عدّاد الشهادة ═══
   الموعد التقديري: أول أسبوع من جوان — يُضبط سنويًا */
function bemCountdown(): { days: number; week: number | null; year: number } {
  const now = new Date();
  const targetYear = now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
  const bemDate = new Date(targetYear, 5, 7); // 7 جوان (تقديري)
  const days = Math.max(0, Math.ceil((bemDate.getTime() - now.getTime()) / 86_400_000));
  /* الأسبوع الدراسي: منذ الدخول التقديري (20 سبتمبر) — من 32 */
  const rentree = new Date(targetYear - 1, 8, 20);
  const weeksSince = Math.floor((now.getTime() - rentree.getTime()) / (7 * 86_400_000)) + 1;
  const week = weeksSince >= 1 && weeksSince <= 32 ? weeksSince : null;
  return { days, week, year: targetYear };
}

interface LessonLite { id: string; title: string; meta: { level: string; subject: string; unit: string } | null }

/* ═══ خطة مقاطع الرابعة — من دروس الأستاذ الفعلية ═══ */
function useSegmentPlan(lessons: LessonLite[]) {
  return React.useMemo(() => {
    const bem4 = lessons.filter((l) => /الرابعة|4AM/.test(l.meta?.level ?? ""));
    return ["sub-hist", "sub-geo", "sub-civ"].map((key) => {
      const subject = key === "sub-hist" ? "التاريخ" : key === "sub-geo" ? "الجغرافيا" : "التربية المدنية";
      const segments = getAvailableSegments("4AM", key).map((name) => {
        const inSegment = bem4.filter(
          (l) => l.meta?.subject === subject && (l.meta?.unit ?? "").includes(name),
        );
        const hasIntegration = inSegment.some((l) => /إدماج/.test(l.title));
        const status = inSegment.length === 0 ? "empty" : hasIntegration ? "done" : "partial";
        return { name, count: inSegment.length, status };
      });
      return { key, subject, segments };
    });
  }, [lessons]);
}

/* ============================================================
 * مختبر BEM — تحليل 18 سنة من امتحانات الشهادة (2007-2024)
 * الإحصاءات + الوضعيات الرسمية الحقيقية + دليل البنية
 * ============================================================ */

const SUBJECTS: { id: BemSubject | "all"; name: string; color: string }[] = [
  { id: "all", name: "كل المواد", color: "#0c2b33" },
  { id: "التاريخ", name: "التاريخ", color: "#8b5e3c" },
  { id: "الجغرافيا", name: "الجغرافيا", color: "#2d6a4f" },
  { id: "التربية المدنية", name: "المدنية", color: "#7c3aed" },
];

export default function BemLabPage() {
  const router = useRouter();
  const [subject, setSubject] = React.useState<BemSubject | "all">("all");
  const coverage = bemCoverageYears();
  const countdown = bemCountdown();
  const [lessons, setLessons] = React.useState<LessonLite[]>([]);
  React.useEffect(() => {
    fetch("/api/lessons", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { lessons: [] }))
      .then((d) => setLessons(d.lessons ?? d ?? []))
      .catch(() => setLessons([]));
  }, []);
  const plan = useSegmentPlan(lessons);

  const filtered = React.useMemo(
    () =>
      BEM_SITUATIONS.map((s, globalIndex) => ({ ...s, globalIndex })).filter(
        (s) => subject === "all" || s.subject === subject,
      ),
    [subject],
  );

  const maxCount = Math.max(...BEM_TOPIC_STATS.map((t) => t.count));

  return (
    <div className="space-y-6">
      {/* الترويسة */}
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <h1 className="flex items-center gap-2 text-xl font-black text-ink-900">
          <Award className="size-6 text-brand-700" aria-hidden />
          مختبر BEM — تحليل امتحانات الشهادة
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-600">
          تحليل {coverage.count} سنة من امتحانات شهادة التعليم المتوسط الرسمية ({coverage.from}-{coverage.to})
          بالحلول وسلالم التنقيط: الوضعيات الإدماجية الحقيقية، المواضيع الأكثر تكرارًا، والبنية
          الرسمية الثابتة — يستعملها المحرك لتوليد وضعيات بنفس قلم لجنة الامتحانات.
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <span className="rounded-lg bg-white border border-sand-300 px-3 py-1 font-bold text-ink-700">
            {BEM_SITUATIONS.length} وضعية إدماجية رسمية موثقة
          </span>
          <span className="rounded-lg bg-white border border-sand-300 px-3 py-1 font-bold text-ink-700">
            {BEM_TOPIC_STATS.length} موضوعًا مرصودًا
          </span>
          <span className="rounded-lg bg-white border border-sand-300 px-3 py-1 font-bold text-ink-700">
            {BEM_OPENERS.length} صيغة افتتاحية رسمية
          </span>
        </div>
      </div>

      {/* ═══ الرفيق: عدّاد + خطة المقاطع ═══ */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-brand-300 bg-gradient-to-b from-brand-50 to-white md:col-span-1">
          <CardContent className="p-5 text-center">
            <Hourglass className="mx-auto size-6 text-brand-700" aria-hidden />
            <p className="mt-1 text-xs font-bold text-ink-500">متبقٍ لشهادة {countdown.year} (تقديري)</p>
            <p className="text-4xl font-black text-brand-800" style={{ fontFamily: "var(--font-cairo)" }}>
              {countdown.days}
            </p>
            <p className="text-xs font-bold text-ink-600">يومًا</p>
            <p className="mt-2 flex items-center justify-center gap-1 text-[11px] font-bold text-gold-700">
              <CalendarDays className="size-3.5" aria-hidden />
              {countdown.week ? `الأسبوع الدراسي ${countdown.week} من 32` : "قبل انطلاق السنة الدراسية"}
            </p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-sand-200">
              <div
                className="h-full rounded-full bg-gradient-to-l from-brand-600 to-brand-800"
                style={{ width: `${Math.min(100, Math.max(2, ((32 - (countdown.week ?? 0)) / 32) * 100))}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardContent className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
                <MapPinned className="size-5 text-brand-700" aria-hidden />
                خطة مقاطع السنة الرابعة — من دروسك الفعلية
              </h2>
              <button
                type="button"
                onClick={() => router.push("/generate/segment")}
                className="flex items-center gap-1.5 rounded-xl bg-brand-700 px-3 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
              >
                <Layers className="size-3.5" aria-hidden />
                أكمل الناقص بسلسلة المقطع
              </button>
            </div>
            <div className="space-y-3">
              {plan.map((p) => (
                <div key={p.key}>
                  <p className="mb-1 text-xs font-black text-ink-700">{p.subject}</p>
                  <div className="grid gap-1.5 sm:grid-cols-3">
                    {p.segments.map((seg) => (
                      <div
                        key={seg.name}
                        className={`flex items-center justify-between gap-1 rounded-xl border px-2.5 py-2 text-[11px] font-bold ${
                          seg.status === "done"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : seg.status === "partial"
                              ? "border-amber-200 bg-amber-50 text-amber-800"
                              : "border-sand-200 bg-sand-50 text-ink-500"
                        }`}
                      >
                        <span className="truncate">{seg.name}</span>
                        <span>{seg.status === "done" ? "✓ مكتمل" : seg.status === "partial" ? `${seg.count} وضعيات` : "—"}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2.5 text-[10.5px] leading-relaxed text-ink-500">
              «مكتمل» = درس إدماج موجود للمقطع في دروسك · الأرقام = عدد دروس المقطع — البيانات من حسابك فقط.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* المواضيع الأكثر تكرارًا */}
      <Card>
        <CardContent className="p-5">
          <h2 className="mb-1 flex items-center gap-2 text-base font-black text-ink-900">
            <TrendingUp className="size-5 text-brand-700" aria-hidden />
            المواضيع الأكثر ورودًا في امتحانات BEM
          </h2>
          <p className="mb-4 text-xs text-ink-500">
            رصد عبر 18 سنة (2007-2024) — كلما زاد العدد زادت احتمالية الورود: وجّه مراجعة تلاميذك
            بناءً عليها
          </p>
          <div className="space-y-2.5">
            {BEM_TOPIC_STATS.map((t, i) => (
              <div key={t.topic} className="flex items-center gap-3">
                <span className="w-7 shrink-0 text-center text-sm font-black text-ink-400">{i + 1}</span>
                <div className="flex-1">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-ink-900">{t.topic}</p>
                    <span className="text-xs font-black text-brand-700">{t.count} مرة</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-sand-100">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(8, (t.count / maxCount) * 100)}%`,
                        background:
                          t.subjects[0] === "التاريخ"
                            ? "linear-gradient(to left, #8b5e3c, #b4794f)"
                            : t.subjects[0] === "الجغرافيا"
                              ? "linear-gradient(to left, #2d6a4f, #4c9a72)"
                              : "linear-gradient(to left, #7c3aed, #a78bfa)",
                      }}
                    />
                  </div>
                </div>
                <span
                  className="w-14 shrink-0 rounded-md px-1.5 py-0.5 text-center text-[10px] font-bold text-white"
                  style={{
                    background:
                      t.subjects[0] === "التاريخ" ? "#8b5e3c" : t.subjects[0] === "الجغرافيا" ? "#2d6a4f" : "#7c3aed",
                  }}
                >
                  {t.subjects[0] === "التربية المدنية" ? "مدنية" : t.subjects[0]}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* الصيغ الافتتاحية */}
      <Card className="border-amber-300 bg-amber-50/40">
        <CardContent className="p-5">
          <h2 className="mb-1 flex items-center gap-2 text-base font-black text-ink-900">
            <MessageSquareQuote className="size-5 text-amber-700" aria-hidden />
            الصيغ الافتتاحية الرسمية للوضعيات الإدماجية
          </h2>
          <p className="mb-3 text-xs text-ink-500">
            القالب الثابت الذي تفتتح به لجنة الامتحانات وضعياتها — تدرب عليها تلاميذك
          </p>
          <div className="flex flex-wrap gap-2">
            {BEM_OPENERS.map((o, i) => (
              <span
                key={i}
                className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-ink-700"
              >
                «{o}…»
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* الوضعيات الرسمية */}
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
            <FileSearch className="size-5 text-brand-700" aria-hidden />
            الوضعيات الإدماجية الرسمية ({filtered.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            {SUBJECTS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSubject(s.id)}
                aria-pressed={subject === s.id}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  subject === s.id
                    ? "border-brand-700 bg-brand-700 text-white"
                    : "border-sand-300 bg-white text-ink-700 hover:bg-sand-100"
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          {filtered.map((s, i) => (
            <Card key={i}>
              <CardContent className="p-5">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-brand-700 px-2.5 py-1 text-xs font-black text-white">
                    دورة {s.year}
                  </span>
                  <span
                    className="rounded-lg px-2.5 py-1 text-xs font-bold text-white"
                    style={{
                      background:
                        s.subject === "التاريخ" ? "#8b5e3c" : s.subject === "الجغرافيا" ? "#2d6a4f" : "#7c3aed",
                    }}
                  >
                    {s.subject}
                  </span>
                  {s.topics.map((t) => (
                    <span
                      key={t}
                      className="rounded-md bg-sand-100 border border-sand-200 px-2 py-0.5 text-[10px] font-bold text-ink-600"
                    >
                      {t}
                    </span>
                  ))}
                </div>
                <p className="text-sm font-semibold leading-relaxed text-ink-800">{s.context}</p>
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                  <p className="text-[11px] font-black text-amber-900">📜 السندات:</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-700">{s.sources}</p>
                </div>
                <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                  <p className="text-[11px] font-black text-emerald-900">✍️ التعليمة:</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-700">{s.instruction}</p>
                </div>
                <a
                  href={`/print/bem/${s.globalIndex}`}
                  target="_blank"
                  className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-bold text-white shadow-soft transition-opacity hover:opacity-90"
                >
                  <Printer className="size-4" aria-hidden />
                  ورقة تدريب — تُطبع بالترويسة الرسمية وشبكة التصحيح
                </a>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* بطاقة التوليد */}
      <Card className="border-brand-300">
        <CardContent className="p-5">
          <h2 className="mb-2 flex items-center gap-2 text-base font-black text-ink-900">
            <Target className="size-5 text-brand-700" aria-hidden />
            ولّد وضعية BEM الآن
          </h2>
          <p className="mb-3 text-sm leading-relaxed text-ink-600">
            عند توليد اختبار في السنة الرابعة متوسط، يحقن المحرك هذه الوضعيات الحقيقية والبنية
            الرسمية في المطالبة — فيولّد الذكاء الاصطناعي وضعيات بنفس أسلوب لجنة الامتحانات:
            السياق الحياتي + السندات بمراجعها + التعليمة بعدد الأسطر.
          </p>
          <Button onClick={() => router.push("/generate")}>
            <BarChart3 className="size-4" aria-hidden />
            إنشاء اختبار بمواصفات BEM
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 text-xs leading-relaxed text-ink-600">
          <p className="font-bold text-ink-800">📎 المصدر</p>
          <p className="mt-1">
            امتحانات شهادة التعليم المتوسط الرسمية مع الحلول (2007-2024) من بنك سندات الزملاء —
            استخراج آلي (OCR) وتنقيح يدوي. الوثيقة الأصلية متاحة في صفحة «بنك السندات».
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
