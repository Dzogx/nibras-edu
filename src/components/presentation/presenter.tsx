"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Maximize2, Printer } from "lucide-react";
import type { PresentationContent, Slide } from "@/schemas/presentation";
import { DOC_THEMES, type DocTheme } from "@/components/documents";

/* ============================================================
 * مقدم العرض — Fullscreen Presenter Mode
 *
 * تصميم NIBRAS Document Design System v1.0 (Theme: ACADEMIC)
 * تنقل: الأسهم / النقر / عجلة الفأرة
 * طباعة: كل شريحة = صفحة A4 أفقية
 * ============================================================ */

export function Presenter({ content }: { content: PresentationContent }) {
  const theme = DOC_THEMES.academic!;
  const [current, setCurrent] = React.useState(0);
  const [fullscreen, setFullscreen] = React.useState(false);
  const total = content.slides.length;
  const slide = content.slides[current]!;

  const next = React.useCallback(() => setCurrent((c) => Math.min(c + 1, total - 1)), [total]);
  const prev = React.useCallback(() => setCurrent((c) => Math.max(c - 1, 0)), []);

  /* لوحة المفاتيح */
  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowLeft" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowRight" || e.key === "PageUp") {
        e.preventDefault();
        prev();
      } else if (e.key === "Home") setCurrent(0);
      else if (e.key === "End") setCurrent(total - 1);
      else if (e.key === "f" || e.key === "F") toggleFullscreen();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, total]);

  /* عجلة الفأرة */
  React.useEffect(() => {
    let cooldown = false;
    function onWheel(e: WheelEvent) {
      if (cooldown) return;
      cooldown = true;
      setTimeout(() => (cooldown = false), 300);
      if (e.deltaY > 0) next();
      else if (e.deltaY < 0) prev();
    }
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => window.removeEventListener("wheel", onWheel);
  }, [next, prev]);

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => undefined);
      setFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => undefined);
      setFullscreen(false);
    }
  }

  return (
    <div
      className="flex min-h-screen flex-col"
      style={{ background: fullscreen ? "#0f172a" : "#f1f5f9", fontFamily: theme.bodyFont }}
      dir="rtl"
    >
      {/* شريط التحكم */}
      <div className="no-print flex items-center justify-between px-4 py-2" style={{ background: theme.primary }}>
        <p className="text-sm font-bold text-white">
          {content.title} — {current + 1} / {total}
        </p>
        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1 rounded px-3 py-1 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <Printer className="size-3.5" /> طباعة
          </button>
          <button
            onClick={toggleFullscreen}
            className="flex items-center gap-1 rounded px-3 py-1 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <Maximize2 className="size-3.5" /> ملء الشاشة
          </button>
        </div>
      </div>

      {/* منطقة الشريحة */}
      <div className="flex flex-1 items-center justify-center p-4 print:p-0">
        <div
          className="print-slide relative flex w-full max-w-[297mm] flex-col items-center justify-center overflow-hidden rounded-2xl bg-white shadow-2xl print:rounded-none print:shadow-none"
          style={{
            aspectRatio: "16/9",
            minHeight: "400px",
            fontFamily: theme.bodyFont,
            direction: "rtl",
          }}
        >
          <SlideContent slide={slide} theme={theme} />

          {/* أزرار التنقل (تختفي عند الطباعة) */}
          <div className="no-print absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-4">
            <button
              onClick={prev}
              disabled={current === 0}
              className="flex size-10 items-center justify-center rounded-full text-white shadow-lg transition disabled:opacity-30"
              style={{ background: theme.primary }}
              aria-label="السابق"
            >
              <ChevronRight className="size-5" />
            </button>
            <span className="text-xs font-bold" style={{ color: theme.muted }}>
              {current + 1} / {total}
            </span>
            <button
              onClick={next}
              disabled={current === total - 1}
              className="flex size-10 items-center justify-center rounded-full text-white shadow-lg transition disabled:opacity-30"
              style={{ background: theme.primary }}
              aria-label="التالي"
            >
              <ChevronLeft className="size-5" />
            </button>
          </div>
        </div>
      </div>

      {/* شريط التقدم */}
      <div className="no-print h-1.5 w-full bg-gray-200">
        <div
          className="h-full transition-all duration-300"
          style={{ background: theme.primary, width: `${((current + 1) / total) * 100}%` }}
        />
      </div>
    </div>
  );
}

/* ═══════════ محتوى الشريحة ═══════════ */

function SlideContent({ slide, theme }: { slide: Slide; theme: DocTheme }) {
  switch (slide.type) {
    case "title":
      return <TitleSlide slide={slide} theme={theme} />;
    case "competency":
      return <CompetencySlide slide={slide} theme={theme} />;
    case "objectives":
    case "instructions":
    case "keyterms":
      return <ListSlide slide={slide} theme={theme} />;
    case "situation":
      return <SituationSlide slide={slide} theme={theme} />;
    case "phase":
      return <PhaseSlide slide={slide} theme={theme} />;
    case "assessment":
    case "homework":
    case "summary":
      return <TextSlide slide={slide} theme={theme} />;
    case "end":
      return <EndSlide slide={slide} theme={theme} />;
    default:
      return <TextSlide slide={slide} theme={theme} />;
  }
}

function TitleSlide({ slide, theme }: { slide: Slide; theme: DocTheme }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 px-12 text-center" style={{ height: "100%" }}>
      {/* شعار */}
      <svg viewBox="0 0 24 24" className="size-14" aria-hidden>
        <g fill={theme.accent}>
          <path d="M12 2l2.4 4.8L19.5 8l-3.5 3.5.8 5.2L12 14.6l-4.8 2.1.8-5.2L4.5 8l5.1-1.2z" />
        </g>
      </svg>
      <p className="text-sm font-bold tracking-wider" style={{ color: theme.accent }}>
        NIBRAS | نبراس
      </p>
      <h1
        className="max-w-[80%] text-4xl font-black leading-snug"
        style={{ color: theme.primary, fontFamily: "var(--font-amiri), serif" }}
      >
        {slide.title}
      </h1>
      <p className="text-lg" style={{ color: theme.muted }}>
        {slide.body}
      </p>
      <p className="text-sm" style={{ color: theme.muted }}>
        {slide.footer}
      </p>
    </div>
  );
}

function CompetencySlide({ slide, theme }: { slide: Slide; theme: DocTheme }) {
  return (
    <div className="flex h-full flex-col justify-center px-16">
      <p className="mb-4 text-xl font-bold" style={{ color: theme.accent, fontFamily: theme.headerFont }}>
        {slide.title}
      </p>
      <div
        className="rounded-xl border-r-8 p-6 text-xl leading-relaxed"
        style={{ background: theme.tint, borderColor: theme.primary, color: theme.ink }}
      >
        {slide.body}
      </div>
      {slide.bullets.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {slide.bullets.map((b, i) => (
            <span
              key={i}
              className="rounded-lg px-3 py-1 text-sm font-bold"
              style={{ background: theme.tint, color: theme.primary }}
            >
              {b}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function ListSlide({ slide, theme }: { slide: Slide; theme: DocTheme }) {
  return (
    <div className="flex h-full flex-col justify-center px-16">
      <h2 className="mb-6 text-2xl font-bold" style={{ color: theme.primary, fontFamily: theme.headerFont }}>
        {slide.title}
      </h2>
      <ul className="space-y-3">
        {slide.bullets.map((b, i) => (
          <li key={i} className="flex items-start gap-3 text-lg leading-relaxed" style={{ color: theme.ink }}>
            <span
              className="mt-1.5 inline-block size-2 shrink-0 rounded-full"
              style={{ background: theme.accent }}
            />
            {b}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SituationSlide({ slide, theme }: { slide: Slide; theme: DocTheme }) {
  return (
    <div className="flex h-full flex-col justify-center px-16">
      <h2 className="mb-4 text-2xl font-bold" style={{ color: theme.accent, fontFamily: theme.headerFont }}>
        🎯 {slide.title}
      </h2>
      <p
        className="rounded-xl border-2 p-6 text-xl leading-relaxed"
        style={{ borderColor: theme.accent, background: "#fffbeb", color: theme.ink }}
      >
        {slide.body}
      </p>
      {slide.bullets.length > 0 && (
        <p className="mt-3 text-base font-bold" style={{ color: theme.primary }}>
          {slide.bullets.join(" · ")}
        </p>
      )}
    </div>
  );
}

function PhaseSlide({ slide, theme }: { slide: Slide; theme: DocTheme }) {
  return (
    <div className="flex h-full flex-col justify-center px-14">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-2xl font-bold" style={{ color: theme.primary, fontFamily: theme.headerFont }}>
          {slide.title}
        </h2>
        {slide.footer && (
          <span
            className="rounded-lg px-3 py-1 text-sm font-bold"
            style={{ background: theme.tint, color: theme.primary }}
          >
            {slide.footer}
          </span>
        )}
      </div>
      <ul className="space-y-2">
        {slide.bullets.map((b, i) => (
          <li key={i} className="text-base leading-relaxed" style={{ color: theme.ink }}>
            {b}
          </li>
        ))}
      </ul>
    </div>
  );
}

function TextSlide({ slide, theme }: { slide: Slide; theme: DocTheme }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-16 text-center">
      <h2 className="mb-6 text-2xl font-bold" style={{ color: theme.primary, fontFamily: theme.headerFont }}>
        {slide.title}
      </h2>
      <p className="max-w-[85%] text-lg leading-relaxed" style={{ color: theme.ink }}>
        {slide.body}
      </p>
    </div>
  );
}

function EndSlide({ slide, theme }: { slide: Slide; theme: DocTheme }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
      <h1
        className="text-4xl font-black"
        style={{ color: theme.primary, fontFamily: "var(--font-amiri), serif" }}
      >
        {slide.title}
      </h1>
      <p className="text-lg" style={{ color: theme.muted }}>
        {slide.body}
      </p>
      <p className="text-sm" style={{ color: theme.accent }}>
        {slide.footer}
      </p>
    </div>
  );
}
