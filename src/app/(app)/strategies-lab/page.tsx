"use client";

import * as React from "react";
import Link from "next/link";
import {
  FlaskConical, GraduationCap, Landmark, Layers, Loader2, MapPin,
  Printer, Search, Sparkles, Timer, Users, LayoutGrid, ChevronRight, BookOpen
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import {
  STRATEGIES_BANK, filterStrategies, type StrategyFamily,
} from "@/data/strategies-bank";
import { getAvailableSegments, getSituations } from "@/data/situations";
import { cn } from "@/lib/utils";

/* ============================================================
 * 🧪 بوابة مختبر نبراس — مدموجة بالمنهاج الرسمي
 *
 * المستوى ← المادة ← المقطع ← الوضعية ← الاستراتيجيات الملائمة
 * 144 وضعية رسمية × 34 استراتيجية = تكامل بيداغوجي كامل
 * ============================================================ */

const LEVELS = [
  { id: "1AM", name: "السنة الأولى متوسط", short: "1AM" },
  { id: "2AM", name: "السنة الثانية متوسط", short: "2AM" },
  { id: "3AM", name: "السنة الثالثة متوسط", short: "3AM" },
  { id: "4AM", name: "السنة الرابعة متوسط", short: "4AM" },
];

const SUBJECTS = [
  { id: "sub-hist", name: "التاريخ", icon: Landmark },
  { id: "sub-geo", name: "الجغرافيا", icon: MapPin },
  { id: "sub-civ", name: "التربية المدنية", icon: GraduationCap },
];

const FAMILIES: { id: StrategyFamily; icon: string; color: string; bg: string; border: string }[] = [
  { id: "تعاونية", icon: "🤝", color: "#2d6a4f", bg: "#e0f5e8", border: "#95d5b2" },
  { id: "حوارية", icon: "💬", color: "#3a6ea5", bg: "#e3f0ff", border: "#a9d2ff" },
  { id: "استقصائية", icon: "🔍", color: "#8a6915", bg: "#fff3cc", border: "#ffe08a" },
  { id: "تعبيرية", icon: "🎭", color: "#7c3aed", bg: "#f3e8ff", border: "#d8b4fe" },
  { id: "لعبية", icon: "🎮", color: "#e8613c", bg: "#ffe8de", border: "#ffd166" },
  { id: "تدعيمية", icon: "📝", color: "#b08d2e", bg: "#fdf6e0", border: "#e9d28a" },
];

const familyOf = (f: string) => FAMILIES.find((x) => x.id === f);

/** نوع الوضعية ← الاستراتيجيات الملائمة */
function strategiesForSituation(kind: "cognitive" | "methodological" | "affective" | "integration") {
  return filterStrategies({ kind });
}

/** استنتاج نوع الوضعية من عنوانها وموقعها في المقطع */
function inferKind(situationTitle: string, index: number, isIntegration: boolean): "cognitive" | "methodological" | "affective" | "integration" {
  if (isIntegration) return "integration";
  const cycle = ["cognitive", "methodological", "affective"];
  return cycle[index % 3] as "cognitive" | "methodological" | "affective";
}

const KIND_LABELS: Record<string, string> = {
  cognitive: "معرفية",
  methodological: "منهجية",
  affective: "قيمية",
  integration: "إدماجية",
};

export default function StrategiesLabPage() {
  const { push } = useToast();
  const [mode, setMode] = React.useState<"curriculum" | "browse">("curriculum");
  const [query, setQuery] = React.useState("");
  const [level, setLevel] = React.useState("1AM");
  const [subject, setSubject] = React.useState("sub-hist");
  const [segment, setSegment] = React.useState("");
  const [selectedSituation, setSelectedSituation] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState<string | null>(null);

  /* بيانات المنهاج */
  const segments = React.useMemo(
    () => getAvailableSegments(level, subject),
    [level, subject],
  );

  React.useEffect(() => { setSegment(""); setSelectedSituation(null); }, [level, subject]);

  const subjectName = SUBJECTS.find((s) => s.id === subject)?.name ?? "";
  const levelName = LEVELS.find((l) => l.id === level)?.name ?? "";

  /* وضعيات المقطع المحدد أو كل المقاطع */
  const allSituations = React.useMemo(() => {
    const result: {
      segment: string;
      title: string;
      integration: boolean;
      kind: "cognitive" | "methodological" | "affective" | "integration";
      index: number;
    }[] = [];
    for (const seg of segments) {
      const sits = getSituations(level, subject, seg);
      let learningIdx = 0;
      sits.forEach((s) => {
        result.push({
          segment: seg,
          title: s.title,
          integration: Boolean(s.integration),
          kind: inferKind(s.title, learningIdx, Boolean(s.integration)),
          index: learningIdx,
        });
        if (!s.integration) learningIdx++;
      });
    }
    return result;
  }, [level, subject, segments]);

  const filtered = segment
    ? allSituations.filter((s) => s.segment === segment)
    : allSituations;

  /* البحث في الاستراتيجيات (وضع التصفح) */
  const searchResults = React.useMemo(() => {
    if (!query.trim()) return STRATEGIES_BANK;
    const q = query.trim();
    return STRATEGIES_BANK.filter((s) =>
      s.name.includes(q) || s.definition.includes(q) || s.family.includes(q) ||
      s.tools.some((t) => t.includes(q)) ||
      (s.subjectAdaptations && (s.subjectAdaptations.history.includes(q) || s.subjectAdaptations.geography.includes(q) || s.subjectAdaptations.civics.includes(q)))
    );
  }, [query]);

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6">
      {/* ═══ الترويسة ═══ */}
      <div className="relative overflow-hidden rounded-3xl border border-brand-200 bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 p-6 shadow-warm-lg">
        <div className="pointer-events-none absolute -top-16 -left-16 h-48 w-48 rounded-full bg-gold-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-brand-400/10 blur-3xl" />
        <div className="relative z-10">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 text-[11px] font-black tracking-widest text-gold-300">
                <FlaskConical className="size-4" aria-hidden />
                مختبر نبراس — مدموج بالمنهاج
              </p>
              <h1 className="mt-1.5 text-3xl font-black text-white" style={{ fontFamily: "var(--font-cairo)" }}>
                الاستراتيجيات × الوضعيات
              </h1>
              <p className="mt-1.5 text-sm text-brand-100/80">
                144 وضعية رسمية × 34 استراتيجية — اختر وضعيتك ونبراس يقترح عدتها
              </p>
            </div>
            <div className="hidden gap-2 sm:flex">
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-center backdrop-blur-sm">
                <p className="text-2xl font-black text-gold-300">144</p>
                <p className="text-[9px] font-bold text-brand-100/60">وضعية رسمية</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-center backdrop-blur-sm">
                <p className="text-2xl font-black text-gold-300">34</p>
                <p className="text-[9px] font-bold text-brand-100/60">استراتيجية</p>
              </div>
            </div>
          </div>

          {/* تبديل الوضع */}
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => setMode("curriculum")}
              className={cn(
                "rounded-xl px-4 py-2 text-xs font-black transition-all",
                mode === "curriculum" ? "bg-gold-500/20 text-gold-200 shadow-soft" : "bg-white/5 text-brand-100/70 hover:bg-white/10",
              )}
            >
              📚 حسب المنهاج (مستوى ← مادة ← مقطع ← وضعية)
            </button>
            <button
              type="button"
              onClick={() => setMode("browse")}
              className={cn(
                "rounded-xl px-4 py-2 text-xs font-black transition-all",
                mode === "browse" ? "bg-gold-500/20 text-gold-200 shadow-soft" : "bg-white/5 text-brand-100/70 hover:bg-white/10",
              )}
            >
              🔍 تصفح الاستراتيجيات
            </button>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════
          وضع 1: حسب المنهاج
       ═══════════════════════════════════════════ */}
      {mode === "curriculum" && (
        <>
          {/* اختيار المستوى والمادة */}
          <Card className="shadow-soft">
            <CardContent className="p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-[11px] font-black text-ink-500">المستوى</p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {LEVELS.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setLevel(l.id)}
                        className={cn(
                          "rounded-xl border py-2.5 text-xs font-black transition-all",
                          level === l.id
                            ? "scale-105 border-brand-600 bg-brand-700 text-white shadow-soft"
                            : "border-sand-200 bg-white text-ink-600 hover:bg-sand-50",
                        )}
                      >
                        {l.short}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-[11px] font-black text-ink-500">المادة</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SUBJECTS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSubject(s.id)}
                        className={cn(
                          "flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-black transition-all",
                          subject === s.id
                            ? "scale-105 border-brand-600 bg-brand-700 text-white shadow-soft"
                            : "border-sand-200 bg-white text-ink-600 hover:bg-sand-50",
                        )}
                      >
                        <s.icon className="size-4" aria-hidden />
                        {s.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {/* المقاطع */}
              <div className="mt-3">
                <p className="mb-1.5 text-[11px] font-black text-ink-500">
                  المقطع {segment ? `(محدد: ${segment})` : "(كل المقاطع)"}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => { setSegment(""); setSelectedSituation(null); }}
                    className={cn(
                      "rounded-xl border px-3 py-2 text-[11px] font-bold transition-colors",
                      !segment ? "border-brand-600 bg-brand-50 text-brand-800" : "border-sand-200 bg-white text-ink-600 hover:bg-sand-50",
                    )}
                  >
                    الكل
                  </button>
                  {segments.map((seg) => (
                    <button
                      key={seg}
                      type="button"
                      onClick={() => { setSegment(seg); setSelectedSituation(null); }}
                      className={cn(
                        "rounded-xl border px-3 py-2 text-[11px] font-bold transition-colors",
                        segment === seg ? "border-brand-600 bg-brand-50 text-brand-800" : "border-sand-200 bg-white text-ink-600 hover:bg-sand-50",
                      )}
                    >
                      {seg}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* الوضعيات مع استراتيجياتها */}
          <div className="space-y-3">
            {filtered.map((sit, idx) => {
              const recs = strategiesForSituation(sit.kind);
              const isSel = selectedSituation === sit.title;
              return (
                <Card
                  key={`${sit.segment}-${idx}`}
                  className={cn(
                    "cursor-pointer shadow-soft transition-all",
                    isSel ? "ring-2 ring-brand-600" : "hover:shadow-warm-lg",
                    sit.integration && "border-purple-200 bg-purple-50/30",
                  )}
                >
                  <CardContent
                    className="p-4"
                    onClick={() => { setSelectedSituation(isSel ? null : sit.title); setOpen(null); }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={cn(
                            "rounded-lg px-2 py-0.5 text-[10px] font-black",
                            sit.integration ? "bg-purple-100 text-purple-800" : "bg-sand-100 text-ink-600",
                          )}>
                            {sit.integration ? "⚡ إدماج كلي" : KIND_LABELS[sit.kind]}
                          </span>
                          <span className="text-[10px] font-bold text-ink-400">{sit.segment}</span>
                        </div>
                        <h3 className="mt-1.5 text-sm font-black text-ink-900">{sit.title}</h3>
                      </div>
                      <ChevronRight className={cn("size-5 shrink-0 text-ink-400 transition-transform", isSel && "rotate-90")} aria-hidden />
                    </div>

                    {/* الاستراتيجيات الملائمة */}
                    {isSel && (
                      <div className="mt-4 border-t border-dashed border-sand-300 pt-3">
                        <p className="mb-2 text-[11px] font-black text-brand-800">
                          🎯 الاستراتيجيات الملائمة لهذه الوضعية ({KIND_LABELS[sit.kind]}):
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {recs.map((s) => {
                            const f = familyOf(s.family);
                            return (
                              <div
                                key={s.id}
                                className="rounded-2xl border-2 p-3 transition-transform hover:scale-105"
                                style={{ borderColor: f?.border, background: f?.bg }}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <p className="text-xs font-black" style={{ color: f?.color }}>
                                    {f?.icon} {s.name}
                                  </p>
                                  <span className="text-[9px] font-bold text-ink-400">⏱{s.minTime}د</span>
                                </div>
                                <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-ink-600">{s.definition}</p>
                                {s.subjectAdaptations && (
                                  <p className="mt-1.5 text-[9px] font-bold text-ink-400">
                                    {subject === "sub-hist" ? "📜" : subject === "sub-geo" ? "🗺️" : "⚖️"} {" "}
                                    {subject === "sub-hist" ? s.subjectAdaptations.history.slice(0, 80) :
                                     subject === "sub-geo" ? s.subjectAdaptations.geography.slice(0, 80) :
                                     s.subjectAdaptations.civics.slice(0, 80)}…
                                  </p>
                                )}
                                {/* زر الطباعة المباشر */}
                                <a
                                  href={`/print/strategy-kit?strategy=${s.id}&title=${encodeURIComponent(sit.title)}&subject=${encodeURIComponent(subjectName)}&level=${encodeURIComponent(levelName)}`}
                                  target="_blank"
                                  onClick={(e) => e.stopPropagation()}
                                  className="mt-2 flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-black text-white shadow-soft transition-opacity hover:opacity-90"
                                  style={{ background: f?.color }}
                                >
                                  <Printer className="size-3" aria-hidden />
                                  اطبع العدة لوضعية «{sit.title.length > 20 ? sit.title.slice(0, 20) + "…" : sit.title}»
                                </a>
                              </div>
                            );
                          })}
                        </div>
                        {/* رابط للمعالج */}
                        <Link
                          href={`/generate`}
                          className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-brand-300 bg-white px-4 py-2.5 text-xs font-bold text-brand-800 transition-colors hover:bg-brand-50"
                        >
                          <Sparkles className="size-3.5" aria-hidden />
                          أولّد مذكرة كاملة لهذه الوضعية من المعالج
                        </Link>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* ═══════════════════════════════════════════
          وضع 2: تصفح الاستراتيجيات
       ═══════════════════════════════════════════ */}
      {mode === "browse" && (
        <>
          <div className="relative">
            <Search className="absolute right-4 top-1/2 size-5 -translate-y-1/2 text-ink-300" aria-hidden />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث... (جيكسو، تعاون، ألعاب، خرائط، أدوار...)"
              className="w-full rounded-2xl border border-sand-300 bg-white py-4 pe-12 ps-4 text-sm font-bold text-ink-900 shadow-soft placeholder:text-ink-300 focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {FAMILIES.map((f) => (
              <span
                key={f.id}
                className="rounded-xl border px-3 py-1.5 text-xs font-bold"
                style={{ background: f.bg, borderColor: f.border, color: f.color }}
              >
                {f.icon} {f.id} ({STRATEGIES_BANK.filter((s) => s.family === f.id).length})
              </span>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {searchResults.map((s) => {
              const f = familyOf(s.family);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setOpen(open === s.id ? null : s.id)}
                  className="group relative overflow-hidden rounded-2xl border bg-white p-5 text-start shadow-soft transition-all hover:-translate-y-1 hover:shadow-warm-lg"
                  style={{ borderColor: f?.border }}
                >
                  <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: f?.color }} />
                  <p className="text-[10px] font-black" style={{ color: f?.color }}>{f?.icon} {s.family}</p>
                  <h3 className="mt-1 text-base font-black text-ink-900" style={{ fontFamily: "var(--font-cairo)" }}>{s.name}</h3>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-600">{s.definition}</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px] font-bold">
                    <span className="rounded-lg bg-sand-100 px-2 py-1 text-ink-600">⏱ {s.minTime}+ د</span>
                    <span className="rounded-lg bg-sand-100 px-2 py-1 text-ink-600">👥 ≤{s.maxClassSize}</span>
                    {s.subjectAdaptations && <span className="rounded-lg bg-brand-50 px-2 py-1 text-brand-700">📜🗺️⚖️</span>}
                  </div>
                  {open === s.id && (
                    <div className="mt-3 space-y-2 border-t border-dashed border-sand-300 pt-3">
                      <div>
                        <p className="text-[10px] font-black text-ink-700">📋 الخطوات</p>
                        <ol className="mt-1 list-decimal space-y-0.5 pe-4 text-[11px] leading-relaxed text-ink-700">
                          {s.steps.map((st, i) => <li key={i}>{st}</li>)}
                        </ol>
                      </div>
                      {s.subjectAdaptations && (
                        <div className="grid gap-1">
                          <p className="rounded-lg bg-amber-50 p-2 text-[10px] leading-relaxed text-ink-700">
                            <b className="text-amber-800">📜 تاريخ:</b> {s.subjectAdaptations.history}
                          </p>
                          <p className="rounded-lg bg-emerald-50 p-2 text-[10px] leading-relaxed text-ink-700">
                            <b className="text-emerald-800">🗺️ جغرافيا:</b> {s.subjectAdaptations.geography}
                          </p>
                          <p className="rounded-lg bg-sky-50 p-2 text-[10px] leading-relaxed text-ink-700">
                            <b className="text-sky-800">⚖️ مدنية:</b> {s.subjectAdaptations.civics}
                          </p>
                        </div>
                      )}
                      {s.tips && (
                        <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-2.5">
                          <p className="text-[10px] font-black text-purple-800">💡 تلميحات</p>
                          {s.tips.map((t, i) => <p key={i} className="mt-0.5 text-[10px] text-ink-700">• {t}</p>)}
                        </div>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}

      <p className="pb-4 text-center text-[10px] text-ink-400">
        مختبر نبراس — 144 وضعية رسمية × 34 استراتيجية × 3 مواد · مدموج بالمخطط السنوي الرسمي 2022
      </p>
    </div>
  );
}
