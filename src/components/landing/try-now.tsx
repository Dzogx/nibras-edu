"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2, Sparkles, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

/* ============================================================
 * «جرّب الآن» — توليد مذكرة حقيقية للزائر بلا حساب
 * المحرك المحلي (بلا ذكاء اصطناعي مدفوع) عبر /api/demo/generate
 * ============================================================ */

const SUBJECTS = [
  { id: "history", emoji: "📜", name: "التاريخ" },
  { id: "geography", emoji: "🗺️", name: "الجغرافيا" },
  { id: "civics", emoji: "🏛️", name: "التربية المدنية" },
];

interface DemoResult {
  title: string;
  subject: string;
  level: string;
  unit: string;
  durationMin: number;
  strategy: string;
  competency: string;
  objectives: string[];
  dailyMemo: {
    entrySituation: string;
    instructions: { text: string; sources: string }[];
    integrationSituation: string;
  };
  phases: { title: string; durationMin: number }[];
  pedagogicalScore: number;
  note: string;
}

export function TryNowSection() {
  const [subject, setSubject] = React.useState("history");
  const [result, setResult] = React.useState<DemoResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  async function generate() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/demo/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject }),
      });
      const data = (await res.json()) as DemoResult & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "تعذّر التوليد — أعد المحاولة.");
        setResult(null);
      } else {
        setResult(data);
      }
    } catch {
      setError("تعذّر الاتصال — تحقق من الشبكة وأعد المحاولة.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="try" className="relative overflow-hidden py-16">
      <div className="glow glow-amber" style={{ width: 480, height: 480, top: "20%", left: "5%" }} aria-hidden />
      <div className="glow glow-teal" style={{ width: 420, height: 420, bottom: 0, right: "-6%" }} aria-hidden />

      <div className="relative mx-auto max-w-4xl px-4">
        <h2 className="text-center text-3xl font-black text-ink-900">
          جرّب <span className="bg-gradient-to-l from-brand-500 to-amber-500 bg-clip-text text-transparent">الآن</span> — بلا حساب
        </h2>
        <div className="mx-auto mt-4 flex max-w-xs items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-brand-400" />
          <svg viewBox="0 0 26 26" className="size-3.5">
            <g fill="#0d9488">
              <rect x="5.5" y="5.5" width="15" height="15" />
              <rect x="5.5" y="5.5" width="15" height="15" transform="rotate(45 13 13)" />
            </g>
          </svg>
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-amber-400" />
        </div>
        <p className="mx-auto mt-4 max-w-2xl text-center text-ink-500">
          اختر مادتك وولّد مذكرة حقيقية في ثوانٍ — محرك نبراس المحلي، بلا تسجيل وبلا انتظار
        </p>

        {/* الاختيار + زر التوليد */}
        <div className="glass-bar mx-auto mt-8 flex w-fit max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl p-1.5">
          {SUBJECTS.map((s) => {
            const selected = s.id === subject;
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setSubject(s.id)}
                className={cn(
                  "flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all",
                  selected
                    ? "bg-brand-700 text-white shadow-soft"
                    : "text-ink-700 hover:bg-sand-100 hover:text-brand-700",
                )}
              >
                <span aria-hidden>{s.emoji}</span>
                {s.name}
              </button>
            );
          })}
        </div>

        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={() => void generate()}
            disabled={loading}
            className="btn-shimmer inline-flex items-center gap-2 rounded-xl bg-brand-700 px-8 py-3.5 text-base font-bold text-white shadow-soft transition-all hover:-translate-y-0.5 hover:bg-brand-800 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="size-5 animate-spin" aria-hidden />
                يولّد المذكرة…
              </>
            ) : (
              <>
                <Zap className="size-5" aria-hidden />
                ولّد المذكرة الآن
              </>
            )}
          </button>
          {error && <p className="mt-3 text-sm font-semibold text-red-600">{error}</p>}
        </div>

        {/* النتيجة */}
        {result && (
          <div className="polish-card glass mt-8 rounded-2xl p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full border border-amber-200/70 bg-amber-50/80 px-2.5 py-0.5 text-xs font-semibold text-amber-800 backdrop-blur-sm">
                ✨ مذكرة مولّدة الآن — نسخة تجريبية
              </span>
              <span className="text-xs font-bold text-ink-500">
                {result.level} — {result.unit}
              </span>
            </div>
            <h3 className="text-xl font-black text-ink-900">{result.title}</h3>
            <p className="mt-1.5 text-xs font-semibold text-brand-700">
              الاستراتيجية: {result.strategy} · الكفاءة: {result.competency}
            </p>

            <div className="mt-4 rounded-xl border border-sand-200 bg-sand-50 p-3.5">
              <p className="mb-1.5 text-[11px] font-black text-brand-700">الوضعية الانطلاقية</p>
              <p className="text-[13px] leading-relaxed text-ink-700">{result.dailyMemo.entrySituation}</p>
            </div>

            <div className="mt-3 space-y-2">
              {result.dailyMemo.instructions.slice(0, 3).map((ins, i) => (
                <div key={i} className="rounded-xl border border-sand-200 bg-sand-50 p-3">
                  <p className="text-[13px] font-bold text-ink-900">التعليمة {i + 1}: {ins.text}</p>
                  <p className="mt-1 text-[11px] font-semibold text-ink-500">السندات: {ins.sources}</p>
                </div>
              ))}
              <div className="rounded-xl border border-amber-200/70 bg-amber-50/70 p-3">
                <p className="text-[11px] font-black text-amber-600">الإدماج الجزئي (مضمّن في المذكرة)</p>
                <p className="mt-1 text-[13px] leading-relaxed text-amber-900">
                  {result.dailyMemo.integrationSituation}
                </p>
              </div>
            </div>

            {/* سير الحصة */}
            <div className="mt-4 rounded-xl border border-sand-200 bg-sand-50 p-3">
              <p className="mb-2 text-xs font-bold text-ink-900">
                سير الحصة ({result.durationMin} دقيقة) — المؤشر التربوي: {result.pedagogicalScore}/100
              </p>
              <div className="flex gap-1">
                {result.phases.map((p, i) => (
                  <div key={i} className="flex flex-col items-center gap-1" style={{ width: `${(p.durationMin / result.durationMin) * 100}%` }}>
                    <div
                      className={cn(
                        "h-2 w-full rounded-full",
                        i % 2 === 0 ? "bg-gradient-to-l from-brand-500 to-brand-700" : "bg-gradient-to-l from-amber-400 to-amber-600",
                      )}
                    />
                    <span className="text-[9px] font-bold text-ink-500">{p.durationMin}د</span>
                  </div>
                ))}
              </div>
            </div>

            <p className="mt-4 text-center text-xs text-ink-500">{result.note}</p>
            <div className="mt-4 text-center">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-brand-700 to-brand-600 px-7 py-3 text-sm font-bold text-white shadow-soft transition-opacity hover:opacity-90"
              >
                <Sparkles className="size-4" aria-hidden />
                أنشئ حسابك المجاني — 13 موردًا لكل درس
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
