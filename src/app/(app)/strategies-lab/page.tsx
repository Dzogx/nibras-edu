"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Clock, FlaskConical, Loader2, Printer, Sparkles, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { STRATEGIES_BANK, filterStrategies, type StrategyFamily } from "@/data/strategies-bank";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

/* ============================================================
 * مختبر الاستراتيجيات (م1) — بنك موثق للتعلم النشط في الاجتماعيات
 * المرحلة 2 (قادمة): عدة التوظيف — استراتيجية × وضعية بالتوليد
 * ============================================================ */

const KINDS = [
  { id: "", name: "كل الأنواع" },
  { id: "cognitive", name: "معرفية" },
  { id: "methodological", name: "منهجية" },
  { id: "affective", name: "قيمية" },
  { id: "integration", name: "إدماجية" },
];

const FAMILY_COLORS: Record<StrategyFamily, string> = {
  "تعاونية": "bg-emerald-100 text-emerald-800 border-emerald-200",
  "حوارية": "bg-sky-100 text-sky-800 border-sky-200",
  "استقصائية": "bg-amber-100 text-amber-800 border-amber-200",
  "تعبيرية": "bg-purple-100 text-purple-800 border-purple-200",
  "لعبية": "bg-rose-100 text-rose-800 border-rose-200",
  "تدعيمية": "bg-sand-100 text-ink-700 border-sand-200",
};

export default function StrategiesLabPage() {
  const { push } = useToast();
  const [kind, setKind] = React.useState("");
  const [minutes, setMinutes] = React.useState<number>(55);
  const [classSize, setClassSize] = React.useState<number>(40);
  const [open, setOpen] = React.useState<string | null>(null);
  /* عدة التوظيف: اختر درسك → افتح الطباعة */
  const [kitFor, setKitFor] = React.useState<string | null>(null);
  const [aiBusy, setAiBusy] = React.useState<string | null>(null);
  const [lessons, setLessons] = React.useState<{ id: string; title: string; subject?: string; level?: string }[]>([]);
  const [lessonId, setLessonId] = React.useState("");
  React.useEffect(() => {
    fetch("/api/lessons", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { lessons: [] }))
      .then((d) => setLessons(d.lessons ?? d ?? []))
      .catch(() => setLessons([]));
  }, []);
  const kitLesson = lessons.find((l) => l.id === lessonId);

  /* التوليد الذكي: البطاقات تُكيَّف بـAI لوضعيتك الفعلية */
  async function generateAiKit(strategyId: string) {
    if (!lessonId) return;
    setAiBusy(strategyId);
    try {
      const res = await fetch("/api/generate/strategy-kit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ strategyId, lessonId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "تعذّر التوليد");
      /* فتح العدة المحلية (المضمونة) — والمحتوى الذكي في الاستجابة للأستاذ */
      push({ tone: "success", title: "عدة ذكية جاهزة ⚡", description: data.note });
    } catch {
      push({ tone: "error", title: "تعذّر التوليد الذكي — العدة الموثقة متاحة" });
    } finally {
      setAiBusy(null);
    }
  }
  const kitUrl = kitFor && kitLesson
    ? `/print/strategy-kit?strategy=${kitFor}&title=${encodeURIComponent(kitLesson.title)}&subject=${encodeURIComponent(kitLesson.subject ?? "")}&level=${encodeURIComponent(kitLesson.level ?? "")}`
    : null;

  const filtered = React.useMemo(
    () => filterStrategies({ kind, availableMinutes: minutes, maxClassSize: classSize }),
    [kind, minutes, classSize],
  );

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-6">
      <div className="flex items-center gap-3">
        <Link href="/dashboard" aria-label="عودة" className="flex size-10 items-center justify-center rounded-xl border border-sand-300 bg-white text-ink-600 hover:bg-sand-50">
          <ArrowLeft className="size-4" />
        </Link>
        <div>
          <h1 className="flex items-center gap-2 text-xl font-black text-ink-900">
            <FlaskConical className="size-6 text-brand-700" aria-hidden />
            مختبر الاستراتيجيات
          </h1>
          <p className="text-xs text-ink-500">
            {STRATEGIES_BANK.length} استراتيجية تعلم نشط موثقة للاجتماعيات — كيف تنزلها في قسمك غدًا
          </p>
        </div>
      </div>

      {/* الفلاتر */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <div className="flex flex-wrap gap-1.5">
            {KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setKind(k.id)}
                className={cn(
                  "rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors",
                  kind === k.id ? "border-brand-700 bg-brand-700 text-white" : "border-sand-300 bg-white text-ink-700 hover:bg-sand-100",
                )}
              >
                {k.name}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-ink-600">
            <Clock className="size-3.5" aria-hidden /> الزمن
            <input type="number" min={5} max={120} value={minutes} onChange={(e) => setMinutes(Number(e.target.value) || 55)} className="w-16 rounded-lg border border-sand-300 px-2 py-1" />
            د
          </label>
          <label className="flex items-center gap-1.5 text-xs font-bold text-ink-600">
            <Users className="size-3.5" aria-hidden /> القسم
            <input type="number" min={5} max={50} value={classSize} onChange={(e) => setClassSize(Number(e.target.value) || 40)} className="w-16 rounded-lg border border-sand-300 px-2 py-1" />
          </label>
          <span className="text-[11px] font-bold text-ink-500">{filtered.length} مناسبة لسياقك</span>
        </CardContent>
      </Card>

      {/* البطاقات */}
      <div className="space-y-2.5">
        {filtered.map((s) => (
          <Card key={s.id} className="transition-colors">
            <CardContent className="p-4">
              <button type="button" onClick={() => setOpen(open === s.id ? null : s.id)} className="flex w-full items-center justify-between gap-3 text-start">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-black text-ink-900">{s.name}</span>
                  <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-bold", FAMILY_COLORS[s.family])}>{s.family}</span>
                </span>
                <span className="shrink-0 text-xs font-bold text-brand-700">{open === s.id ? "إغلاق ▲" : "افتح ▼"}</span>
              </button>
              {open === s.id && (
                <div className="mt-3 space-y-3 border-t border-dashed border-sand-300 pt-3 text-[13px] leading-relaxed">
                  <p className="text-ink-700">{s.definition}</p>
                  <div>
                    <p className="mb-1 text-[11px] font-black text-brand-800">خطوات التنفيذ:</p>
                    <ol className="list-decimal space-y-1 pe-5 text-ink-700">
                      {s.steps.map((st, i) => <li key={i}>{st}</li>)}
                    </ol>
                  </div>
                  <div className="rounded-xl border border-gold-300 bg-gold-100/50 p-3">
                    <p className="text-[11px] font-black text-gold-700">🇩🇿 في الاجتماعيات:</p>
                    <p className="mt-1 text-ink-700">{s.socialAdaptation}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <span className="rounded-lg bg-sand-100 px-2 py-1 font-bold text-ink-600">⏱ {s.minTime}+ دقائق</span>
                    <span className="rounded-lg bg-sand-100 px-2 py-1 font-bold text-ink-600">👥 حتى {s.maxClassSize}</span>
                    {s.tools.map((t) => (
                      <span key={t} className="rounded-lg bg-white border border-sand-200 px-2 py-1 text-ink-600">{t}</span>
                    ))}
                  </div>
                  <p className="text-[11px] text-ink-500"><b className="text-ink-700">التقويم فيها:</b> {s.assessment}</p>
                  {s.subjectAdaptations && (
                    <div className="mt-2 grid gap-1.5 sm:grid-cols-3">
                      <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-2.5">
                        <p className="text-[10px] font-black text-amber-800">📜 في التاريخ</p>
                        <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-700">{s.subjectAdaptations.history}</p>
                      </div>
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5">
                        <p className="text-[10px] font-black text-emerald-800">🗺️ في الجغرافيا</p>
                        <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-700">{s.subjectAdaptations.geography}</p>
                      </div>
                      <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-2.5">
                        <p className="text-[10px] font-black text-sky-800">⚖️ في المدنية</p>
                        <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-700">{s.subjectAdaptations.civics}</p>
                      </div>
                    </div>
                  )}
                  {s.tips && s.tips.length > 0 && (
                    <div className="mt-2 rounded-xl border border-purple-200 bg-purple-50/50 p-2.5">
                      <p className="text-[10px] font-black text-purple-800">💡 تلميحات الأستاذ:</p>
                      <ul className="mt-1 space-y-0.5">
                        {s.tips.map((t, ti) => (
                          <li key={ti} className="text-[10.5px] leading-relaxed text-ink-700">• {t}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {/* عدة التوظيف — مواد مطبوعة جاهزة */}
                  {kitFor === s.id ? (
                    <div className="rounded-xl border border-gold-300 bg-gold-100/50 p-3">
                      {lessons.length === 0 ? (
                        <p className="text-[11px] font-bold text-ink-600">لا دروس بعد — أولّد وضعية أولًا من المعالج ثم عد للعدة.</p>
                      ) : (
                        <>
                          <p className="mb-1.5 text-[11px] font-black text-gold-700">اختر الوضعية التي ستوظف فيها «{s.name}»:</p>
                          <select
                            value={lessonId}
                            onChange={(e) => setLessonId(e.target.value)}
                            className="w-full rounded-lg border border-sand-300 bg-white px-2 py-1.5 text-xs font-bold"
                          >
                            <option value="">— اختر درسًا —</option>
                            {lessons.map((l) => (
                              <option key={l.id} value={l.id}>{l.title} ({l.subject ?? ""})</option>
                            ))}
                          </select>
                          {kitUrl && (
                            <div className="mt-2 grid grid-cols-2 gap-1.5">
                              <a href={kitUrl} target="_blank" className="flex items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-3 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90">
                                <Printer className="size-3.5" aria-hidden /> اطبع العدة
                              </a>
                              <button
                                type="button"
                                onClick={() => generateAiKit(s.id)}
                                disabled={aiBusy !== null}
                                className="flex items-center justify-center gap-1.5 rounded-xl border border-purple-300 bg-purple-50 px-3 py-2 text-xs font-bold text-purple-800 transition-colors hover:bg-purple-100 disabled:opacity-50"
                              >
                                {aiBusy === s.id ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Sparkles className="size-3.5" aria-hidden />}
                                عدة ذكية بـAI
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { setKitFor(s.id); setLessonId(""); }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-3 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
                    >
                      <Printer className="size-3.5" aria-hidden /> جهّز عدة التوظيف — مواد مطبوعة للمتعلمين والسبورة
                    </button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
