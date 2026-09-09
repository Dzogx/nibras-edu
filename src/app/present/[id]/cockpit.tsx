"use client";

import * as React from "react";
import { Pause, Play, RotateCcw, Timer, Users, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

/* ============================================================
 * قمرة القسم — أدوات حية داخل الحصة:
 * مؤقت مرحلي بنبض بصري + اختيار تلميذ عشوائي + بطاقة خروج
 * ============================================================ */

/* ─── المؤقت المرحلي ─── */

interface Phase {
  title: string;
  minutes: number;
}

export function PhaseTimer({ phases }: { phases: Phase[] }) {
  const [currentPhase, setCurrentPhase] = React.useState(0);
  const [secondsLeft, setSecondsLeft] = React.useState(phases[0]?.minutes ? phases[0].minutes * 60 : 0);
  const [running, setRunning] = React.useState(false);

  const totalSeconds = phases[currentPhase]?.minutes ? phases[currentPhase].minutes * 60 : 1;
  const progress = ((totalSeconds - secondsLeft) / totalSeconds) * 100;
  const isOvertime = secondsLeft <= 0;
  const minutes = Math.floor(Math.abs(secondsLeft) / 60);
  const seconds = Math.abs(secondsLeft) % 60;

  React.useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => s - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [running]);

  function goToPhase(i: number) {
    setCurrentPhase(i);
    setSecondsLeft((phases[i]?.minutes ?? 0) * 60);
    setRunning(false);
  }

  return (
    <div className={cn(
      "rounded-xl border-2 p-3 transition-colors",
      isOvertime ? "border-red-400 bg-red-50" : progress > 80 ? "border-amber-400 bg-amber-50" : "border-brand-300 bg-brand-50",
    )}>
      {/* شريط التقدم */}
      <div className="mb-2 h-3 w-full overflow-hidden rounded-full bg-sand-200">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-1000",
            isOvertime ? "bg-red-500" : progress > 80 ? "bg-amber-400" : "bg-brand-600",
            running && !isOvertime && "animate-pulse",
          )}
          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-black text-ink-800">
            {phases[currentPhase]?.title ?? "—"}
          </p>
          <p className={cn(
            "font-mono text-2xl font-black tabular-nums",
            isOvertime ? "text-red-600" : "text-brand-800",
          )}>
            {isOvertime ? "+" : ""}{String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
          </p>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            aria-label={running ? "إيقاف" : "تشغيل"}
            className={cn(
              "flex size-11 items-center justify-center rounded-xl text-white shadow-sm transition-colors",
              running ? "bg-amber-600 hover:bg-amber-700" : "bg-brand-700 hover:bg-brand-800",
            )}
          >
            {running ? <Pause className="size-5" aria-hidden /> : <Play className="size-5" aria-hidden />}
          </button>
          <button
            type="button"
            onClick={() => { setSecondsLeft(totalSeconds); setRunning(false); }}
            aria-label="إعادة"
            className="flex size-11 items-center justify-center rounded-xl border border-sand-300 bg-white text-ink-600 transition-colors hover:bg-sand-100"
          >
            <RotateCcw className="size-5" aria-hidden />
          </button>
        </div>
      </div>

      {/* أزرار المراحل */}
      <div className="mt-2 flex flex-wrap gap-1">
        {phases.map((p, i) => (
          <button
            key={i}
            type="button"
            onClick={() => goToPhase(i)}
            className={cn(
              "rounded-md px-2 py-1 text-[10px] font-bold transition-colors",
              i === currentPhase
                ? "bg-brand-700 text-white"
                : i < currentPhase
                  ? "bg-brand-100 text-brand-700"
                  : "bg-sand-100 text-ink-500 hover:bg-sand-200",
            )}
          >
            {p.title.split(" ")[0]} {p.minutes}د
          </button>
        ))}
      </div>
    </div>
  );
}

/* ─── اختيار تلميذ عشوائي ─── */

export function StudentPicker({ students }: { students: string[] }) {
  const [picked, setPicked] = React.useState<string | null>(null);
  const [spinning, setSpinning] = React.useState(false);
  const [used, setUsed] = React.useState<Set<string>>(new Set());

  function pick() {
    const available = students.filter((s) => !used.has(s));
    if (available.length === 0) {
      setUsed(new Set());
      setPicked(null);
      return;
    }
    setSpinning(true);
    let count = 0;
    const interval = setInterval(() => {
      setPicked(available[Math.floor(Math.random() * available.length)]!);
      count++;
      if (count > 12) {
        clearInterval(interval);
        const winner = available[Math.floor(Math.random() * available.length)]!;
        setPicked(winner);
        setUsed((u) => new Set([...u, winner]));
        setSpinning(false);
      }
    }, 80);
  }

  const remaining = students.length - used.size;

  return (
    <div className="rounded-xl border-2 border-violet-300 bg-violet-50 p-3 text-center">
      <p className="flex items-center justify-center gap-1.5 text-xs font-black text-violet-800">
        <Users className="size-4" aria-hidden />
        من يجيب؟ ({remaining} متبقٍ)
      </p>
      <div
        className={cn(
          "mt-2 flex min-h-[72px] items-center justify-center rounded-xl bg-white px-4 py-3 shadow-inner transition-all",
          spinning && "scale-105",
        )}
      >
        <span
          className={cn(
            "text-xl font-black",
            picked ? "text-violet-800" : "text-ink-300",
            spinning && "animate-pulse",
          )}
        >
          {picked ?? "—"}
        </span>
      </div>
      <button
        type="button"
        onClick={pick}
        disabled={spinning || remaining === 0}
        className="mt-2 w-full rounded-lg bg-violet-700 px-4 py-2 text-sm font-bold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-violet-800 disabled:opacity-50"
      >
        <Zap className="me-1 inline size-4" aria-hidden />
        {remaining === 0 ? "انتهى الجميع — أعد الكل" : "اختر عشوائيًا"}
      </button>
    </div>
  );
}

/* ─── بطاقة الخروج ─── */

export function ExitTicket({ questions }: { questions: string[] }) {
  return (
    <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-3">
      <p className="flex items-center gap-1.5 text-xs font-black text-amber-800">
        <Timer className="size-4" aria-hidden />
        بطاقة الخروج — آخر 3 دقائق
      </p>
      <ol className="mt-2 space-y-2">
        {questions.slice(0, 3).map((q, i) => (
          <li key={i} className="rounded-lg border border-amber-200 bg-white p-2.5 text-sm text-ink-800">
            <span className="me-2 font-black text-amber-600">{i + 1}.</span>
            {q}
          </li>
        ))}
      </ol>
    </div>
  );
}
