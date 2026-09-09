"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { PhaseTimer, StudentPicker, ExitTicket } from "./cockpit";
import type { LessonPlanContent } from "@/schemas/lesson";

/* ============================================================
 * رفيق الحصة — تشغيل الدرس عرضًا في القسم:
 * الوضعية المشكلة ← المراحل بمؤقت ← المفاهيم ← بطاقة الخروج
 * ============================================================ */

interface LessonResponse {
  lesson: { id: string; title: string; meta: Record<string, unknown> };
  resources: { id: string; type: string; kind: string | null; title: string; content: unknown }[];
}

type Slide =
  | { kind: "cover"; title: string; sub: string }
  | { kind: "situation"; text: string }
  | { kind: "phase"; index: number; title: string; minutes: number; activity: string; tools: string[]; teacherHint: string; learnerHint: string }
  | { kind: "terms"; terms: { term: string; definition: string }[] }
  | { kind: "exit" }
  | { kind: "end" };

export default function PresentPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = React.useState<LessonResponse | null>(null);
  const [error, setError] = React.useState("");
  const [slideIndex, setSlideIndex] = React.useState(0);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [showTeacherHint, setShowTeacherHint] = React.useState(false);

  React.useEffect(() => {
    api<LessonResponse>(`/api/lessons/${params.id}`)
      .then(setData)
      .catch((e) => {
        /* جلسة منتهية؟ إلى صفحة الدخول بدل رسالة خطأ مربكة */
        if (e instanceof Error && "status" in e && (e as { status?: number }).status === 401) {
          window.location.href = `/login?next=/present/${params.id}`;
          return;
        }
        setError(e instanceof Error ? e.message : "تعذر تحميل الدرس");
      });
  }, [params.id]);

  const plan = React.useMemo(() => {
    const r = data?.resources.find((x) => x.type === "lesson_plan");
    return r ? (r.content as LessonPlanContent) : null;
  }, [data]);

  const slides = React.useMemo<Slide[]>(() => {
    if (!plan) return [];
    const m = plan.meta;
    const out: Slide[] = [
      { kind: "cover", title: m.title, sub: `${m.subject} • ${m.level} • ${m.durationMin} دقيقة` },
    ];
    const entry = plan.dailyMemo?.entrySituation;
    if (entry) out.push({ kind: "situation", text: entry });
    plan.phases.forEach((ph, i) => {
      out.push({
        kind: "phase",
        index: i,
        title: ph.title,
        minutes: ph.durationMin,
        activity: ph.activity || ph.title,
        tools: ph.tools ?? [],
        teacherHint: ph.teacherRole || "",
        learnerHint: ph.learnerRole || "",
      });
    });
    if (plan.keyTerms.length > 0) out.push({ kind: "terms", terms: plan.keyTerms });
    out.push({ kind: "exit" });
    out.push({ kind: "end" });
    return out;
  }, [plan]);

  const slide = slides[slideIndex];

  /* أدوات القمرة */
  const cockpitPhases = plan?.phases.map((p) => ({ title: p.title, minutes: p.durationMin })) ?? [];
  const assessmentQuestions = React.useMemo(() => {
    const r = data?.resources.find((x) => x.type === "assessment");
    if (!r) return [];
    try {
      const content = r.content as { questions?: { text: string }[] };
      return content.questions?.map((q) => q.text) ?? [];
    } catch {
      return [];
    }
  }, [data]);

  // لوحة المفاتيح
  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowLeft" || e.key === " ") setSlideIndex((i) => Math.min(i + 1, slides.length - 1));
      if (e.key === "ArrowRight") setSlideIndex((i) => Math.max(0, i - 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [slides.length]);

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      /* بعض المتصفحات تمنع ملء الشاشة */
    }
  }

  if (error) {
    return <div className="flex min-h-screen items-center justify-center text-red-600">{error}</div>;
  }
  if (!data || !plan) {
    return <div className="flex min-h-screen items-center justify-center text-gray-400">…جارٍ التحميل</div>;
  }
  if (!slide) {
    return <div className="flex min-h-screen items-center justify-center text-gray-400">لا مذكرة لهذا الدرس</div>;
  }

  return (
    <div dir="rtl" className="flex min-h-screen flex-col bg-white text-gray-900">
      {/* شريط القمرة — أدوات الأستاذ الحية */}
      {cockpitPhases.length > 0 && (
        <div className="mx-auto w-full max-w-6xl px-4 pt-3">
          <div className="grid gap-3 md:grid-cols-3">
            <PhaseTimer phases={cockpitPhases} />
            <StudentPicker students={plan?.keyTerms?.map((t) => t.term) ?? []} />
            {assessmentQuestions.length > 0 && <ExitTicket questions={assessmentQuestions} />}
          </div>
        </div>
      )}
      {/* شريط التحكم */}
      <div className="flex items-center justify-between border-b border-gray-200 px-4 py-2 text-sm">
        <button
          type="button"
          onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
          disabled={slideIndex === 0}
          className="rounded-lg border border-gray-300 px-3 py-1.5 font-bold disabled:opacity-30"
        >
          <ArrowRight className="inline size-4" aria-hidden /> السابق
        </button>
        <div className="flex items-center gap-3 text-xs text-gray-500">
          <span className="font-bold text-gray-700">{data.lesson.title.slice(0, 40)}</span>
          <span>{slideIndex + 1} / {slides.length}</span>
          <button type="button" onClick={toggleFullscreen} className="rounded-lg border border-gray-300 px-2 py-1">
            {isFullscreen ? <Minimize className="size-4" aria-hidden /> : <Maximize className="size-4" aria-hidden />}
            ملء الشاشة
          </button>
        </div>
        <button
          type="button"
          onClick={() => setSlideIndex((i) => Math.min(slides.length - 1, i + 1))}
          disabled={slideIndex >= slides.length - 1}
          className="rounded-lg bg-teal-800 px-3 py-1.5 font-bold text-white disabled:opacity-30"
        >
          التالي <ArrowLeft className="inline size-4" aria-hidden />
        </button>
      </div>

      {/* الشريحة */}
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-4xl">
          {slide.kind === "cover" && (
            <div className="text-center">
              <p className="text-lg font-bold text-teal-800">{plan.meta.subject} — {plan.meta.level}</p>
              <h1 className="mt-4 text-4xl font-black md:text-5xl">{slide.title}</h1>
              <p className="mt-4 text-xl text-gray-500">{slide.sub}</p>
            </div>
          )}

          {slide.kind === "situation" && (
            <div>
              <p className="mb-4 text-center text-sm font-black tracking-widest text-amber-700">🎯 الوضعية المشكلة</p>
              <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-8 text-2xl font-semibold leading-loose md:text-3xl">
                {slide.text}
              </div>
              <p className="mt-4 text-center text-sm text-gray-400">اقرؤوا الوضعية بتمعّن… ما المشكلة المطروحة؟</p>
            </div>
          )}

          {slide.kind === "phase" && (
            <PhaseSlide slide={slide} showTeacherHint={showTeacherHint} onToggleHint={() => setShowTeacherHint((v) => !v)} />
          )}

          {slide.kind === "terms" && (
            <div>
              <p className="mb-5 text-center text-sm font-black tracking-widest text-teal-800">📖 مفاهيم اليوم</p>
              <div className="grid gap-4 md:grid-cols-2">
                {slide.terms.map((t) => (
                  <div key={t.term} className="rounded-xl border border-gray-200 bg-gray-50 p-5">
                    <p className="text-xl font-black text-teal-800">{t.term}</p>
                    <p className="mt-1.5 text-lg leading-relaxed text-gray-700">{t.definition}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {slide.kind === "exit" && (
            <div className="mx-auto max-w-2xl text-center">
              <p className="mb-5 text-sm font-black tracking-widest text-gray-500">🎟️ بطاقة الخروج — قبل مغادرة القسم</p>
              <div className="rounded-2xl border-2 border-dashed border-gray-400 bg-gray-50 p-8">
                <ol className="space-y-5 text-2xl font-semibold leading-relaxed">
                  <li>١. أهم فكرة استخلصتها اليوم: ………………………</li>
                  <li>٢. ما الذي ما زال غامضًا؟ ………………………</li>
                </ol>
              </div>
            </div>
          )}

          {slide.kind === "end" && (
            <div className="text-center">
              <h1 className="text-5xl font-black text-teal-800">شكرًا لكم 🌟</h1>
              <p className="mt-4 text-xl text-gray-500">لا تنسوا بطاقة الخروج قبل المغادرة</p>
            </div>
          )}
        </div>
      </div>

      {/* نقاط التقدم */}
      <div className="flex justify-center gap-1.5 pb-4">
        {slides.map((s, i) => (
          <button
            key={i}
            type="button"
            aria-label={`شريحة ${i + 1}`}
            onClick={() => setSlideIndex(i)}
            className={`h-2 rounded-full transition-all ${i === slideIndex ? "w-6 bg-teal-800" : "w-2 bg-gray-300"}`}
          />
        ))}
      </div>
    </div>
  );
}

/* ---------- شريحة المرحلة مع المؤقت ---------- */

function PhaseSlide({
  slide,
  showTeacherHint,
  onToggleHint,
}: {
  slide: Extract<Slide, { kind: "phase" }>;
  showTeacherHint: boolean;
  onToggleHint: () => void;
}) {
  const [secondsLeft, setSecondsLeft] = React.useState(slide.minutes * 60);
  const [running, setRunning] = React.useState(false);

  React.useEffect(() => {
    setSecondsLeft(slide.minutes * 60);
    setRunning(false);
  }, [slide.index, slide.minutes]);

  React.useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setRunning(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const danger = secondsLeft === 0;
  const warn = secondsLeft > 0 && secondsLeft <= 60;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-black tracking-widest text-gray-400">المرحلة {slide.index + 1}</p>
        {/* المؤقت */}
        <div
          className={`flex items-center gap-2 rounded-2xl border-2 px-5 py-2.5 font-mono text-3xl font-black tabular-nums ${
            danger
              ? "animate-pulse border-red-500 bg-red-50 text-red-700"
              : warn
                ? "border-amber-400 bg-amber-50 text-amber-700"
                : "border-teal-700 bg-teal-50 text-teal-800"
          }`}
        >
          <Clock className="size-6" aria-hidden />
          {mm}:{ss}
          <button
            type="button"
            onClick={() => setRunning((v) => !v)}
            className="ms-1 rounded-xl bg-teal-800 p-1.5 text-white"
            aria-label={running ? "إيقاف" : "تشغيل"}
          >
            {running ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          </button>
          <button
            type="button"
            onClick={() => {
              setSecondsLeft(slide.minutes * 60);
              setRunning(false);
            }}
            className="rounded-xl bg-gray-200 p-1.5 text-gray-700"
            aria-label="إعادة"
          >
            <RotateCcw className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      <h2 className="mt-4 text-3xl font-black md:text-4xl">{slide.title}</h2>

      <div className="mt-5 rounded-2xl border border-gray-200 bg-gray-50 p-7">
        <p className="text-xl font-semibold leading-loose md:text-2xl">{slide.activity}</p>
        {slide.tools.length > 0 ? (
          <p className="mt-4 text-base text-gray-500">🧰 {slide.tools.join("، ")}</p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={onToggleHint}
        className="mt-4 text-sm font-bold text-teal-800 hover:underline"
      >
        {showTeacherHint ? "إخفاء تذكير الأستاذ" : "👁 تذكير الأستاذ (لا يراه التلاميذ عن بعد)"}
      </button>
      {showTeacherHint ? (
        <div className="mt-2 grid gap-2 md:grid-cols-2">
          <div className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm leading-relaxed">
            <b className="text-teal-900">دورك:</b> {slide.teacherHint || "—"}
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-relaxed">
            <b className="text-amber-900">دور المتعلم:</b> {slide.learnerHint || "—"}
          </div>
        </div>
      ) : null}
    </div>
  );
}
