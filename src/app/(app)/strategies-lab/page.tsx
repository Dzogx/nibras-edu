"use client";

import * as React from "react";
import Link from "next/link";
import {
  FlaskConical, GraduationCap, Landmark,
  Layers, Loader2, MapPin, Printer, Search, Sparkles, Timer,
  Users, LayoutGrid, List
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { STRATEGIES_BANK, filterStrategies, type StrategyFamily } from "@/data/strategies-bank";
import { cn } from "@/lib/utils";

/* ============================================================
 * 🧪 بوابة مختبر نبراس للاستراتيجيات
 *
 * فضاء مستقل بهويته الخاصة — 34 استراتيجية × 3 مواد
 * بحث ذكي + تصفح متعدد الأبعاد + اقتراحات من دروسك
 * ============================================================ */

const FAMILIES: { id: StrategyFamily; label: string; color: string; bg: string; border: string; icon: string; desc: string }[] = [
  { id: "تعاونية", label: "التعاونية", color: "#2d6a4f", bg: "#e0f5e8", border: "#95d5b2", icon: "🤝", desc: "مجموعات وأدوار وخبراء" },
  { id: "حوارية", label: "الحوارية", color: "#3a6ea5", bg: "#e3f0ff", border: "#a9d2ff", icon: "💬", desc: "نقاش وعصف وأفكار" },
  { id: "استقصائية", label: "الاستقصائية", color: "#8a6915", bg: "#fff3cc", border: "#ffe08a", icon: "🔍", desc: "بحث وتحليل واستنتاج" },
  { id: "تعبيرية", label: "التعبيرية", color: "#7c3aed", bg: "#f3e8ff", border: "#d8b4fe", icon: "🎭", desc: "أدوار ومحاكاة وتمثيل" },
  { id: "لعبية", label: "اللعبية", color: "#e8613c", bg: "#ffe8de", border: "#ffd166", icon: "🎮", desc: "مسابقات وكنز وألعاب" },
  { id: "تدعيمية", label: "التدعيمية", color: "#b08d2e", bg: "#fdf6e0", border: "#e9d28a", icon: "📝", desc: "تثبيت وتلخيص وبطاقات" },
];

const SUBJECT_TABS = [
  { id: "all", label: "كل المواد", icon: LayoutGrid },
  { id: "تاريخ", label: "التاريخ", icon: Landmark },
  { id: "جغرافيا", label: "الجغرافيا", icon: MapPin },
  { id: "مدنية", label: "المدنية", icon: GraduationCap },
];

type ViewMode = "grid" | "list";
type SortMode = "family" | "time" | "name";

interface LessonLite {
  id: string; title: string; level?: string; subject?: string;
}

export default function StrategiesLabPage() {
  const { push } = useToast();

  /* ═══ الحالة ═══ */
  const [query, setQuery] = React.useState("");
  const [family, setFamily] = React.useState<StrategyFamily | "all">("all");
  const [subjectTab, setSubjectTab] = React.useState("all");
  const [maxMinutes, setMaxMinutes] = React.useState(0);
  const [classSize, setClassSize] = React.useState(0);
  const [view, setView] = React.useState<ViewMode>("grid");
  const [sort, setSort] = React.useState<SortMode>("family");
  const [open, setOpen] = React.useState<string | null>(null);
  const [lessons, setLessons] = React.useState<LessonLite[]>([]);
  const [lessonId, setLessonId] = React.useState("");
  const [aiBusy, setAiBusy] = React.useState<string | null>(null);

  /* ═══ جلب الدروس ═══ */
  React.useEffect(() => {
    fetch("/api/lessons", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { lessons: [] }))
      .then((d) => setLessons(d.lessons ?? d ?? []))
      .catch(() => setLessons([]));
  }, []);

  /* ═══ الدروس مجمعة بالمستوى ═══ */
  const lessonsByLevel = React.useMemo(() => {
    const groups: Record<string, LessonLite[]> = {};
    for (const l of lessons) {
      const key = l.level ?? "بدون مستوى";
      if (!groups[key]) groups[key] = [];
      groups[key].push(l);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [lessons]);

  /* ═══ آخر درس (للاقتراحات) ═══ */
  const latestLesson = React.useMemo(
    () => lessons.find((l) => l.level) ?? null,
    [lessons],
  );

  /* ═══ الفلترة والبحث ═══ */
  const results = React.useMemo(() => {
    let list = [...STRATEGIES_BANK];
    if (query.trim()) {
      const q = query.trim();
      list = list.filter((s) =>
        s.name.includes(q) ||
        s.definition.includes(q) ||
        s.socialAdaptation.includes(q) ||
        s.family.includes(q) ||
        s.tools.some((t) => t.includes(q)) ||
        (s.subjectAdaptations &&
          (s.subjectAdaptations.history.includes(q) ||
           s.subjectAdaptations.geography.includes(q) ||
           s.subjectAdaptations.civics.includes(q)))
      );
    }
    if (family !== "all") list = list.filter((s) => s.family === family);
    if (subjectTab !== "all") {
      list = list.filter((s) => {
        if (subjectTab === "تاريخ") return Boolean(s.subjectAdaptations?.history);
        if (subjectTab === "جغرافيا") return Boolean(s.subjectAdaptations?.geography);
        if (subjectTab === "مدنية") return Boolean(s.subjectAdaptations?.civics);
        return true;
      });
    }
    if (maxMinutes > 0) list = list.filter((s) => s.minTime <= maxMinutes);
    if (classSize > 0) list = list.filter((s) => s.maxClassSize >= classSize);
    if (sort === "time") list.sort((a, b) => a.minTime - b.minTime);
    else if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name, "ar"));
    return list;
  }, [query, family, subjectTab, maxMinutes, classSize, sort]);

  /* ═══ اقتراحات من آخر درس ═══ */
  const suggestions = React.useMemo(() => {
    if (!latestLesson) return [];
    const kind = "cognitive"; // تبسيط
    return filterStrategies({ kind }).slice(0, 3);
  }, [latestLesson]);

  const familyOf = (f: string) => FAMILIES.find((x) => x.id === f);

  /* ═══ رابط الطباعة ═══ */
  const kitLesson = lessons.find((l) => l.id === lessonId);
  const printUrl = (sid: string) => {
    if (!kitLesson) return null;
    return `/print/strategy-kit?strategy=${sid}&title=${encodeURIComponent(kitLesson.title)}&subject=${encodeURIComponent(kitLesson.subject ?? "")}&level=${encodeURIComponent(kitLesson.level ?? "")}`;
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6">
      {/* ═══════════════════════════════════════════
          🏛️ البوابة الرئيسية
       ═══════════════════════════════════════════ */}
      <div className="relative overflow-hidden rounded-[2rem] border border-brand-200 bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 p-8 shadow-warm-lg">
        {/* زخرفة خلفية */}
        <div className="pointer-events-none absolute -top-20 -left-20 h-64 w-64 rounded-full bg-gold-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -right-20 h-64 w-64 rounded-full bg-brand-400/10 blur-3xl" />
        <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[10rem] font-black text-white/5 select-none" style={{ fontFamily: "var(--font-cairo)" }}>
          34
        </div>

        <div className="relative z-10">
          <div className="flex items-start justify-between gap-6">
            <div>
              <p className="flex items-center gap-2 text-[11px] font-black tracking-[0.2em] text-gold-300">
                <FlaskConical className="size-4" aria-hidden />
                مختبر نبراس
              </p>
              <h1 className="mt-2 text-4xl font-black leading-tight text-white" style={{ fontFamily: "var(--font-cairo)" }}>
                مكتبة الاستراتيجيات
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-brand-100/90">
                34 استراتيجية للتعلم النشط، موثقة للاجتماعيات الجزائرية،
                مكيّفة لكل مادة، مع عدة قابلة للطباعة — بطاقات متعلمين وملصق سبورة وورقة عمل.
              </p>
            </div>
            <div className="hidden shrink-0 gap-3 sm:flex">
              {[
                { n: "34", l: "استراتيجية" },
                { n: "3", l: "مواد مكيّفة" },
                { n: "6", l: "عائلات" },
              ].map((s) => (
                <div key={s.l} className="rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-center backdrop-blur-sm">
                  <p className="text-3xl font-black text-gold-300" style={{ fontFamily: "var(--font-cairo)" }}>{s.n}</p>
                  <p className="text-[10px] font-bold text-brand-100/70">{s.l}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 🔍 البحث */}
          <div className="relative mt-6 max-w-2xl">
            <Search className="absolute right-4 top-1/2 size-5 -translate-y-1/2 text-brand-300" aria-hidden />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث... (جيكسو، تعاون، ألعاب، خرائط، أدوار...)"
              className="w-full rounded-2xl border border-white/20 bg-white/10 py-4 pe-12 ps-4 text-sm font-bold text-white placeholder:text-brand-200/50 backdrop-blur-md transition-colors focus:border-gold-400/50 focus:bg-white/15 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/20 px-2 py-1 text-[10px] font-bold text-white hover:bg-white/30"
              >
                مسح
              </button>
            )}
          </div>

          {/* 🏷️ العائلات */}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFamily("all")}
              className={cn(
                "rounded-xl border px-3 py-2 text-xs font-bold transition-all",
                family === "all"
                  ? "border-gold-400 bg-gold-500/20 text-gold-200 shadow-soft"
                  : "border-white/15 bg-white/5 text-brand-100/80 hover:bg-white/10",
              )}
            >
              ✨ الكل ({STRATEGIES_BANK.length})
            </button>
            {FAMILIES.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFamily(family === f.id ? "all" : f.id)}
                className={cn(
                  "rounded-xl border px-3 py-2 text-xs font-bold transition-all",
                  family === f.id
                    ? "scale-105 shadow-soft"
                    : "border-white/15 bg-white/5 text-brand-100/80 hover:bg-white/10",
                )}
                style={family === f.id ? { background: f.bg, borderColor: f.border, color: f.color } : undefined}
              >
                {f.icon} {f.label} ({STRATEGIES_BANK.filter((s) => s.family === f.id).length})
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════
          💡 اقتراحات ذكية من دروسك
       ═══════════════════════════════════════════ */}
      {latestLesson && suggestions.length > 0 && !query && family === "all" && (
        <Card className="border-gold-300 bg-gradient-to-r from-gold-100/60 via-white to-gold-100/30 shadow-soft">
          <CardContent className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex size-10 items-center justify-center rounded-2xl bg-gold-500/20 text-lg">💡</span>
                <div>
                  <p className="text-sm font-black text-ink-900">مقترحة لدرسك القادم</p>
                  <p className="text-[11px] font-bold text-ink-500">
                    {latestLesson.title} — {latestLesson.subject} ({latestLesson.level})
                  </p>
                </div>
              </div>
              <Link href="/generate" className="rounded-xl bg-brand-700 px-3 py-1.5 text-[11px] font-bold text-white transition-opacity hover:opacity-90">
                حضّر الدرس ←
              </Link>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {suggestions.map((s) => {
                const f = familyOf(s.family);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setOpen(s.id)}
                    className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-transform hover:scale-105"
                    style={{ background: f?.bg, borderColor: f?.border, color: f?.color }}
                  >
                    <span>{f?.icon}</span>
                    {s.name}
                    <span className="text-[10px] opacity-60">⏱{s.minTime}د</span>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ═══════════════════════════════════════════
          🎛️ شريط الأدوات
       ═══════════════════════════════════════════ */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sand-200 bg-white p-4 shadow-soft">
        <div className="flex flex-wrap items-center gap-2">
          {SUBJECT_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubjectTab(t.id)}
              className={cn(
                "flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors",
                subjectTab === t.id
                  ? "border-brand-600 bg-brand-50 text-brand-800"
                  : "border-sand-200 bg-white text-ink-600 hover:bg-sand-50",
              )}
            >
              <t.icon className="size-3.5" aria-hidden />
              {t.label}
            </button>
          ))}
          <span className="mx-1 h-6 w-px bg-sand-300" />
          <label className="flex items-center gap-1.5 text-xs font-bold text-ink-600">
            <Timer className="size-3.5" aria-hidden />
            <select
              value={maxMinutes}
              onChange={(e) => setMaxMinutes(Number(e.target.value))}
              className="rounded-lg border border-sand-300 bg-white px-2 py-1.5 text-xs font-bold"
            >
              <option value={0}>أي وقت</option>
              <option value={10}>≤ 10 د</option>
              <option value={15}>≤ 15 د</option>
              <option value={20}>≤ 20 د</option>
              <option value={30}>≤ 30 د</option>
              <option value={45}>≤ 45 د</option>
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-xs font-bold text-ink-600">
            <Users className="size-3.5" aria-hidden />
            <select
              value={classSize}
              onChange={(e) => setClassSize(Number(e.target.value))}
              className="rounded-lg border border-sand-300 bg-white px-2 py-1.5 text-xs font-bold"
            >
              <option value={0}>أي حجم</option>
              <option value={25}>≥ 25 تلميذًا</option>
              <option value={35}>≥ 35 تلميذًا</option>
              <option value={45}>≥ 45 تلميذًا</option>
            </select>
          </label>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-ink-500">{results.length} نتيجة</span>
          <button
            type="button"
            onClick={() => setView(view === "grid" ? "list" : "grid")}
            className="rounded-xl border border-sand-300 bg-white p-2 text-ink-500 transition-colors hover:bg-sand-50"
            aria-label={view === "grid" ? "قائمة" : "شبكة"}
          >
            {view === "grid" ? <List className="size-4" /> : <LayoutGrid className="size-4" />}
          </button>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortMode)}
            className="rounded-xl border border-sand-300 bg-white px-2.5 py-2 text-xs font-bold text-ink-600"
          >
            <option value="family">حسب العائلة</option>
            <option value="time">الأسرع أولًا</option>
            <option value="name">أبجديًا</option>
          </select>
        </div>
      </div>

      {/* ═══════════════════════════════════════════
          🃏 بطاقات الاستراتيجيات
       ═══════════════════════════════════════════ */}
      {results.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-sand-300 bg-white p-12 text-center">
          <Search className="mx-auto size-8 text-ink-300" aria-hidden />
          <p className="mt-3 text-sm font-bold text-ink-600">لا نتائج لـ«{query}»</p>
          <p className="mt-1 text-xs text-ink-400">جرّب كلمة أخرى أو امسح الفلاتر</p>
        </div>
      ) : view === "grid" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((s) => {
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
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-black tracking-wide" style={{ color: f?.color }}>
                      {f?.icon} {s.family}
                    </p>
                    <h3 className="mt-1 text-base font-black text-ink-900" style={{ fontFamily: "var(--font-cairo)" }}>
                      {s.name}
                    </h3>
                  </div>
                  <span className="shrink-0 rounded-xl px-2 py-1 text-[10px] font-black" style={{ background: f?.bg, color: f?.color }}>
                    {s.steps.length} خطوات
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-600">{s.definition}</p>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-bold">
                  <span className="rounded-lg bg-sand-100 px-2 py-1 text-ink-600">⏱ {s.minTime}+ د</span>
                  <span className="rounded-lg bg-sand-100 px-2 py-1 text-ink-600">👥 ≤{s.maxClassSize}</span>
                  {s.tips && <span className="rounded-lg bg-purple-50 px-2 py-1 text-purple-700">💡 {s.tips.length} تلميحات</span>}
                  {s.peerAssessment && <span className="rounded-lg bg-sky-50 px-2 py-1 text-sky-700">✓ أقران</span>}
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-[10px] font-bold text-ink-400">
                    {s.subjectAdaptations ? "📜🗺️⚖️ مكيّفة لـ3 مواد" : "مكيّفة للاجتماعيات"}
                  </span>
                  <span className="flex items-center gap-1 text-[10px] font-black transition-colors" style={{ color: f?.color }}>
                    {open === s.id ? "إغلاق ▲" : "افتح ▼"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2">
          {results.map((s) => {
            const f = familyOf(s.family);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setOpen(open === s.id ? null : s.id)}
                className="flex w-full items-center gap-4 rounded-2xl border bg-white p-4 text-start shadow-soft transition-colors hover:bg-sand-50"
                style={{ borderColor: f?.border }}
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl text-2xl" style={{ background: f?.bg }}>
                  {f?.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-sm font-black text-ink-900">{s.name}</h3>
                    <span className="shrink-0 rounded-lg px-1.5 py-0.5 text-[9px] font-black" style={{ background: f?.bg, color: f?.color }}>
                      {s.family}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-ink-500">{s.definition}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1 text-[10px] font-bold text-ink-500">
                  <span>⏱ {s.minTime}+ د</span>
                  <span>👥 ≤{s.maxClassSize}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* ═══════════════════════════════════════════
          📖 التفصيل (Modal-like expandable)
       ═══════════════════════════════════════════ */}
      {open && results.find((s) => s.id === open) && (() => {
        const s = results.find((x) => x.id === open)!;
        const f = familyOf(s.family);
        const kitUrl = printUrl(s.id);
        return (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/60 backdrop-blur-sm sm:items-center sm:p-6" onClick={() => setOpen(null)}>
            <div
              className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl border-t-4 bg-white shadow-warm-lg sm:rounded-3xl sm:border-t-0"
              style={{ borderTopColor: f?.color }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* رأس النافذة */}
              <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-sand-200 bg-white/95 p-5 backdrop-blur-md">
                <div className="flex items-center gap-3">
                  <span className="flex size-12 items-center justify-center rounded-2xl text-2xl" style={{ background: f?.bg }}>
                    {f?.icon}
                  </span>
                  <div>
                    <p className="text-[10px] font-black" style={{ color: f?.color }}>{s.family}</p>
                    <h2 className="text-lg font-black text-ink-900" style={{ fontFamily: "var(--font-cairo)" }}>{s.name}</h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(null)}
                  className="flex size-10 items-center justify-center rounded-xl border border-sand-300 bg-white text-ink-500 transition-colors hover:bg-sand-100"
                  aria-label="إغلاق"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-5 p-6">
                {/* التعريف */}
                <div className="rounded-2xl p-4" style={{ background: f?.bg, borderInlineStart: `4px solid ${f?.color}` }}>
                  <p className="text-sm leading-relaxed text-ink-800">{s.definition}</p>
                </div>

                {/* أرقام */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-sand-200 bg-white p-3 text-center shadow-soft">
                    <Timer className="mx-auto size-5 text-ink-400" aria-hidden />
                    <p className="mt-1 text-lg font-black text-ink-900">{s.minTime}+</p>
                    <p className="text-[10px] font-bold text-ink-500">دقيقة</p>
                  </div>
                  <div className="rounded-2xl border border-sand-200 bg-white p-3 text-center shadow-soft">
                    <Users className="mx-auto size-5 text-ink-400" aria-hidden />
                    <p className="mt-1 text-lg font-black text-ink-900">≤{s.maxClassSize}</p>
                    <p className="text-[10px] font-bold text-ink-500">تلميذًا</p>
                  </div>
                  <div className="rounded-2xl border border-sand-200 bg-white p-3 text-center shadow-soft">
                    <Layers className="mx-auto size-5 text-ink-400" aria-hidden />
                    <p className="mt-1 text-lg font-black text-ink-900">{s.steps.length}</p>
                    <p className="text-[10px] font-bold text-ink-500">خطوات</p>
                  </div>
                </div>

                {/* الخطوات */}
                <div>
                  <h3 className="mb-2 text-sm font-black text-ink-900">📋 خطوات التنفيذ</h3>
                  <div className="space-y-2">
                    {s.steps.map((step, i) => (
                      <div key={i} className="flex items-start gap-3 rounded-xl border border-sand-200 bg-white p-3">
                        <span
                          className="flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-black text-white"
                          style={{ background: f?.color }}
                        >
                          {i + 1}
                        </span>
                        <p className="text-[13px] leading-relaxed text-ink-800">{step}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* التكييف حسب المادة */}
                {s.subjectAdaptations && (
                  <div>
                    <h3 className="mb-2 text-sm font-black text-ink-900">📚 كيف تنزل في كل مادة</h3>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5">
                        <p className="text-xs font-black text-amber-800">📜 في التاريخ</p>
                        <p className="mt-1 text-xs leading-relaxed text-ink-700">{s.subjectAdaptations.history}</p>
                      </div>
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                        <p className="text-xs font-black text-emerald-800">🗺️ في الجغرافيا</p>
                        <p className="mt-1 text-xs leading-relaxed text-ink-700">{s.subjectAdaptations.geography}</p>
                      </div>
                      <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-3.5">
                        <p className="text-xs font-black text-sky-800">⚖️ في المدنية</p>
                        <p className="mt-1 text-xs leading-relaxed text-ink-700">{s.subjectAdaptations.civics}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* تلميحات */}
                {s.tips && s.tips.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-sm font-black text-ink-900">💡 تلميحات الأستاذ — «ماذا أفعل لو...؟»</h3>
                    <div className="space-y-1.5">
                      {s.tips.map((t, i) => (
                        <div key={i} className="rounded-xl border border-purple-200 bg-purple-50/50 p-3 text-xs leading-relaxed text-ink-700">
                          {t}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* تقويم الأقران */}
                {s.peerAssessment && (
                  <div>
                    <h3 className="mb-2 text-sm font-black text-ink-900">✓ بطاقة تقويم الأقران</h3>
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr style={{ background: f?.color }}>
                          <th className="border border-gray-300 p-2 text-white">السؤال</th>
                          <th className="border border-gray-300 p-2 text-white">التقدير</th>
                        </tr>
                      </thead>
                      <tbody>
                        {s.peerAssessment.map((p, i) => (
                          <tr key={i}>
                            <td className="border border-gray-300 p-2 font-bold text-ink-800">{p.question}</td>
                            <td className="border border-gray-300 p-2 text-center text-ink-600">{p.scale}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* الأدوات والتقويم */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-sand-200 bg-sand-50 p-3.5">
                    <p className="text-xs font-black text-ink-700">🛠️ الأدوات المطلوبة</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {s.tools.map((t) => (
                        <span key={t} className="rounded-lg bg-white border border-sand-200 px-2 py-1 text-[10px] font-bold text-ink-600">{t}</span>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-sand-200 bg-sand-50 p-3.5">
                    <p className="text-xs font-black text-ink-700">📋 التقويم فيها</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-600">{s.assessment}</p>
                  </div>
                </div>

                {/* 🖨️ عدة التوظيف */}
                <div className="rounded-2xl border-2 border-dashed p-5" style={{ borderColor: f?.border, background: f?.bg }}>
                  <h3 className="text-center text-sm font-black" style={{ color: f?.color }}>
                    🖨️ عدة التوظيف — مواد مطبوعة جاهزة للتوزيع
                  </h3>
                  <p className="mt-1 text-center text-[11px] text-ink-500">
                    بطاقات متعلمين (تُقص) + ملصق سبورة بالمؤقت + ورقة عمل مخصصة + شريط تقويم
                  </p>

                  {lessons.length === 0 ? (
                    <p className="mt-3 text-center text-xs font-bold text-ink-500">
                      لا دروس بعد — أولّد وضعية أولًا من المعالج ثم عد لطباعة العدة
                    </p>
                  ) : (
                    <>
                      <select
                        value={lessonId}
                        onChange={(e) => setLessonId(e.target.value)}
                        className="mt-3 w-full rounded-xl border border-sand-300 bg-white px-3 py-2.5 text-sm font-bold"
                      >
                        <option value="">— اختر درسًا من كل مستوياتك —</option>
                        {lessonsByLevel.map(([level, levelLessons]) => (
                          <optgroup key={level} label={`═══ ${level} ═══`}>
                            {levelLessons.map((l) => (
                              <option key={l.id} value={l.id}>
                                {l.title} — {l.subject}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                      {kitUrl && (
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <a
                            href={kitUrl}
                            target="_blank"
                            className="flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-black text-white shadow-soft transition-transform hover:scale-105"
                            style={{ background: f?.color }}
                          >
                            <Printer className="size-4" aria-hidden />
                            اطبع العدة
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              setAiBusy(s.id);
                              fetch("/api/generate/strategy-kit", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                credentials: "include",
                                body: JSON.stringify({ strategyId: s.id, lessonId }),
                              })
                                .then((r) => r.json())
                                .then((d) => push({ tone: "success", title: "عدة ذكية جاهزة ⚡", description: d.note }))
                                .catch(() => push({ tone: "error", title: "تعذّر التوليد — العدة الموثقة متاحة" }))
                                .finally(() => setAiBusy(null));
                            }}
                            disabled={aiBusy !== null || !lessonId}
                            className="flex items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-sm font-black transition-all hover:scale-105 disabled:opacity-50"
                            style={{ borderColor: f?.color, color: f?.color, background: "#fff" }}
                          >
                            {aiBusy === s.id ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
                            عدة ذكية بـAI
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* تذييل */}
      <p className="pb-4 text-center text-[10px] text-ink-400">
        مختبر نبراس للاستراتيجيات — 34 استراتيجية موثقة × 3 مواد × 6 عائلات · مصدر: أدبيات التعلم النشط + تكييفات ميدانية جزائرية
      </p>
    </div>
  );
}
