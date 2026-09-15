"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Zap, ClipboardCheck, Puzzle, GraduationCap, Loader2, Printer, ArrowLeft, CheckCircle2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/* ============================================================
 * الحصة الاحتياطية — دخل القسم بلا تحضير؟ نبراس يجهّزك في ثوانٍ:
 * اختر المستوى ← آخر دروسه ← تقويم خاطف / نشاط صفّي / تدريب BEM
 * ============================================================ */

/* نقطة /api/lessons تعيد الحقول مسطّحة (level/subject في الجذر) */
interface LessonLite {
  id: string;
  title: string;
  level?: string;
  subject?: string;
  updatedAt?: string;
}

const LEVELS = ["السنة الأولى متوسط", "السنة الثانية متوسط", "السنة الثالثة متوسط", "السنة الرابعة متوسط"];

export default function BackupHourPage() {
  const router = useRouter();
  const { push } = useToast();
  const [lessons, setLessons] = React.useState<LessonLite[]>([]);
  const [level, setLevel] = React.useState<string>("");
  const [lessonId, setLessonId] = React.useState<string>("");
  const [busy, setBusy] = React.useState<"formative" | "activities" | null>(null);
  const [result, setResult] = React.useState<{ type: string; id: string } | null>(null);

  React.useEffect(() => {
    fetch("/api/lessons", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { lessons: [] }))
      .then((d) => {
        const list = d.lessons ?? d ?? [];
        setLessons(list);
        if (list.length > 0) {
          const withLevel = list.find((l: LessonLite) => l.level);
          if (withLevel?.level) setLevel(withLevel.level);
        }
      })
      .catch(() => setLessons([]));
  }, []);

  const levelLessons = React.useMemo(
    () =>
      lessons
        .filter((l) => l.level === level)
        .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""))
        .slice(0, 8),
    [lessons, level],
  );
  const chosen = lessons.find((l) => l.id === lessonId) ?? null;
  const isBem = /الرابعة|4/.test(level);

  async function generate(kind: "formative" | "activities") {
    if (!lessonId) return;
    setBusy(kind);
    setResult(null);
    try {
      const options =
        kind === "formative"
          ? { kind: "formative", questionCount: 5, totalPoints: 10, durationMin: 15, difficulty: "medium", bloom: "understand", types: [] }
          : { count: 4, difficulty: "medium", durationMin: 30, learnerCount: 40, types: [], objective: "" };
      const res = await fetch(`/api/generate/${kind === "formative" ? "assessment" : "activities"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ lessonId, options }),
      });
      const data = await res.json();
      const resourceId = data?.resourceId ?? data?.data?.resourceId;
      if (!res.ok || !resourceId) throw new Error(data?.error ?? "تعذّر التوليد.");
      const type = kind === "formative" ? "assessment" : "activities";
      setResult({ type, id: resourceId });
      push({ tone: "success", title: "جهزت لك الحصة ⚡", description: "افتح الطباعة ووزّع" });
      router.refresh();
    } catch (err) {
      push({ tone: "error", title: "تعذّر التوليد", description: err instanceof Error ? err.message : undefined });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard"
          aria-label="عودة"
          className="flex size-10 items-center justify-center rounded-xl border border-sand-300 bg-white text-ink-600 transition-colors hover:bg-sand-50"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <div>
          <h1 className="flex items-center gap-2 text-xl font-black text-ink-900">
            <Zap className="size-6 text-gold-600" aria-hidden />
            حصة احتياطية
          </h1>
          <p className="text-xs text-ink-500">دخلت القسم بلا تحضير؟ ثلاثة مخارج جاهزة في ثوانٍ</p>
        </div>
      </div>

      {/* 1) المستوى */}
      <Card>
        <CardContent className="space-y-3 p-6">
          <h2 className="text-base font-black text-ink-900">1 · أي قسم معك؟</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {LEVELS.map((l) => {
              const has = lessons.some((x) => x.level === l);
              return (
                <button
                  key={l}
                  type="button"
                  onClick={() => { setLevel(l); setLessonId(""); setResult(null); }}
                  className={cn(
                    "rounded-2xl border p-2.5 text-xs font-black transition-colors",
                    level === l ? "border-brand-600 bg-brand-50 text-brand-800" : "border-sand-200 bg-white text-ink-700 hover:bg-sand-50",
                    !has && "opacity-60",
                  )}
                >
                  {l.replace("السنة ", "").replace(" متوسط", "")}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 2) الدرس */}
      {level && (
        <Card>
          <CardContent className="space-y-2.5 p-6">
            <h2 className="text-base font-black text-ink-900">2 · على أي درس؟</h2>
            {levelLessons.length === 0 ? (
              <p className="text-sm text-ink-500">لا دروس لهذا المستوى بعد — أولّد وضعية من المعالج ثم عد هنا.</p>
            ) : (
              levelLessons.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => { setLessonId(l.id); setResult(null); }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-start text-sm font-bold transition-colors",
                    lessonId === l.id ? "border-brand-600 bg-brand-50" : "border-sand-200 bg-white hover:bg-sand-50",
                  )}
                >
                  <span className="truncate">{l.title}</span>
                  <span className="shrink-0 text-[10px] font-bold text-ink-500">{l.subject}</span>
                </button>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* 3) المخارج */}
      {chosen && (
        <Card className="border-gold-300 bg-gradient-to-b from-gold-100/50 to-white">
          <CardContent className="space-y-3 p-6">
            <h2 className="text-base font-black text-ink-900">3 · مخرج الحصة — «{chosen.title}»</h2>
            <div className="grid gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => generate("formative")}
                disabled={busy !== null}
                className="flex flex-col items-center gap-1.5 rounded-2xl border border-brand-200 bg-white p-3.5 text-center transition-colors hover:bg-brand-50 disabled:opacity-50"
              >
                {busy === "formative" ? <Loader2 className="size-6 animate-spin text-brand-700" aria-hidden /> : <ClipboardCheck className="size-6 text-brand-700" aria-hidden />}
                <span className="text-sm font-black">تقويم خاطف</span>
                <span className="text-[10px] leading-snug text-ink-500">5 أسئلة · 15 دقيقة · /10</span>
              </button>
              <button
                type="button"
                onClick={() => generate("activities")}
                disabled={busy !== null}
                className="flex flex-col items-center gap-1.5 rounded-2xl border border-brand-200 bg-white p-3.5 text-center transition-colors hover:bg-brand-50 disabled:opacity-50"
              >
                {busy === "activities" ? <Loader2 className="size-6 animate-spin text-brand-700" aria-hidden /> : <Puzzle className="size-6 text-brand-700" aria-hidden />}
                <span className="text-sm font-black">نشاط صفّي</span>
                <span className="text-[10px] leading-snug text-ink-500">4 أنشطة · 30 دقيقة</span>
              </button>
              {isBem ? (
                <Link
                  href="/bem"
                  className="flex flex-col items-center gap-1.5 rounded-2xl border border-purple-200 bg-white p-3.5 text-center transition-colors hover:bg-purple-50"
                >
                  <GraduationCap className="size-6 text-purple-700" aria-hidden />
                  <span className="text-sm font-black">تدريب BEM</span>
                  <span className="text-[10px] leading-snug text-ink-500">وضعية شهادة حقيقية</span>
                </Link>
              ) : (
                <Link
                  href={`/print/lesson_plan/${chosen.id}`}
                  target="_blank"
                  className="flex flex-col items-center gap-1.5 rounded-2xl border border-brand-200 bg-white p-3.5 text-center transition-colors hover:bg-brand-50"
                >
                  <Printer className="size-6 text-brand-700" aria-hidden />
                  <span className="text-sm font-black">أعد المذكرة</span>
                  <span className="text-[10px] leading-snug text-ink-500">طباعة مذكرة الدرس نفسها</span>
                </Link>
              )}
            </div>
            {result && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <p className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                  <CheckCircle2 className="size-4" aria-hidden />
                  جاهز — اطبع ووزّع
                </p>
                <a
                  href={`/print/${result.type}/${result.id}`}
                  target="_blank"
                  className="flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2 text-xs font-bold text-white"
                >
                  <Printer className="size-3.5" aria-hidden />
                  فتح الطباعة
                </a>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
