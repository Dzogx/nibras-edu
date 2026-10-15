"use client";

import * as React from "react";

/* ============================================================
 * NIBRAS DOCUMENT DESIGN SYSTEM
 * نظام تصميم موحد لكل وثائق المنصة — A4 · RTL · عربي أولًا
 *
 * المبادئ: هيبة رسمية + وضوح حديث = NIBRAS HYBRID
 * لا: glassmorphism · neon · heavy gradients · landing-page cards
 * ============================================================ */

/* ═══════════════════ 1) THEMES ═══════════════════ */

export type DocThemeName = "hybrid" | "official" | "academic" | "learning" | "visual";

export interface DocTheme {
  name: DocThemeName;
  label: string;
  /** اللون الرئيسي — العناوين والحدود */
  primary: string;
  /** اللون المساعد — التظليل والتمييز */
  accent: string;
  /** خلفية فاتحة للتمييز */
  tint: string;
  /** نص أساسي */
  ink: string;
  /** نص ثانوي */
  muted: string;
  /** حد جدول */
  border: string;
  /** خط الترويسة */
  headerFont: string;
  /** خط النص */
  bodyFont: string;
}

const FONT_HEAD = "var(--font-cairo), 'Segoe UI', Tahoma, sans-serif";
const FONT_BODY = "var(--font-tajawal), 'Segoe UI', Tahoma, sans-serif";
const FONT_TITLE = "var(--font-amiri), 'Times New Roman', serif";

export const DOC_THEMES: Record<DocThemeName, DocTheme> = {
  /** NIBRAS HYBRID — الافتراضي: هيبة رسمية + وضوح حديث */
  hybrid: {
    name: "hybrid",
    label: "نبراس",
    primary: "#0a5c3f",
    accent: "#b8860b",
    tint: "#e8f5f0",
    ink: "#1e293b",
    muted: "#64748b",
    border: "#cbd5e1",
    headerFont: FONT_HEAD,
    bodyFont: FONT_BODY,
  },
  /** OFFICIAL — فروض واختبارات: رسمي جدًا، ألوان هادئة */
  official: {
    name: "official",
    label: "رسمي",
    primary: "#1e3a5f",
    accent: "#475569",
    tint: "#f0f4f8",
    ink: "#0f172a",
    muted: "#64748b",
    border: "#94a3b8",
    headerFont: FONT_HEAD,
    bodyFont: FONT_BODY,
  },
  /** ACADEMIC — مذكرات وتقارير: أكاديمي */
  academic: {
    name: "academic",
    label: "أكاديمي",
    primary: "#1d4ed8",
    accent: "#7c3aed",
    tint: "#eff6ff",
    ink: "#1e293b",
    muted: "#64748b",
    border: "#bfdbfe",
    headerFont: FONT_HEAD,
    bodyFont: FONT_BODY,
  },
  /** LEARNING — أنشطة واستراتيجيات: دافئ */
  learning: {
    name: "learning",
    label: "تعلمي",
    primary: "#0a5c3f",
    accent: "#d97706",
    tint: "#ecfdf5",
    ink: "#1e293b",
    muted: "#64748b",
    border: "#a7f3d0",
    headerFont: FONT_HEAD,
    bodyFont: FONT_BODY,
  },
  /** VISUAL — خرائط ذهنية: بصري، ألوان متعددة مسموحة */
  visual: {
    name: "visual",
    label: "بصري",
    primary: "#7c3aed",
    accent: "#ec4899",
    tint: "#faf5ff",
    ink: "#1e293b",
    muted: "#64748b",
    border: "#e2e8f0",
    headerFont: FONT_HEAD,
    bodyFont: FONT_BODY,
  },
};

/** توجيه المورد إلى الثيم المناسب */
export function themeForResource(type: string, kind?: string | null): DocThemeName {
  if (type === "assessment" || kind === "exam" || kind === "semester_exam") return "official";
  if (type === "lesson_plan" || kind === "remediation") return "academic";
  if (type === "active_card" || type === "activities") return "learning";
  if (type === "mind_map") return "visual";
  return "hybrid";
}

/* ═══════════════════ 2) DOCUMENT SHELL ═══════════════════ */

/** القوقعة — تحتضن الوثيقة كاملة وتضبط الخط والاتجاه */
export function DocumentShell({
  theme,
  children,
}: {
  theme: DocTheme;
  children: React.ReactNode;
}) {
  return (
    <article
      className="print-sheet mx-auto w-full max-w-[210mm] bg-white px-[10mm] py-[8mm] text-ink-800"
      style={{
        fontFamily: theme.bodyFont,
        fontSize: "11pt",
        lineHeight: 1.7,
        color: theme.ink,
        direction: "rtl",
      }}
      dir="rtl"
    >
      {children}
    </article>
  );
}

/* ═══════════════════ 3) HEADER ═══════════════════ */

export interface DocHeaderInfo {
  /** نوع الوثيقة: مذكرة درس، فرض كتابي… */
  docType: string;
  /** عنوان الوثيقة أو الدرس */
  title: string;
  /** بيانات الأستاذ */
  teacher?: { name?: string; wilaya?: string; school?: string };
  /** هل تُعرض الترويسة الحكومية؟ */
  showGov?: boolean;
}

export function DocumentHeader({ info, theme }: { info: DocHeaderInfo; theme: DocTheme }) {
  return (
    <header
      className="avoid-break"
      style={{ borderBottom: `2px solid ${theme.primary}`, paddingBottom: "10px", marginBottom: "14px" }}
    >
      {/* الترويسة الحكومية الموحّدة */}
      {info.showGov !== false && <OfficialHeader teacher={info.teacher} />}

      {/* نوع الوثيقة + العنوان */}
      <div className="text-center">
        <p
          className="text-[9pt] font-bold uppercase tracking-wider"
          style={{ color: theme.accent, fontFamily: FONT_BODY }}
        >
          {info.docType}
        </p>
        <h1
          className="mt-1 text-[16pt] font-black leading-snug"
          style={{ color: theme.primary, fontFamily: FONT_TITLE }}
        >
          {info.title}
        </h1>
      </div>
    </header>
  );
}

/* ═══════════════════ 4) META GRID ═══════════════════ */

export function DocumentMeta({
  rows,
  theme,
}: {
  rows: { label: string; value?: string | number | null }[];
  theme: DocTheme;
}) {
  const items = rows.filter((r) => r.label);
  if (items.length === 0) return null;
  const cols = items.length <= 4 ? 2 : 3;
  return (
    <div
      className="avoid-break mb-4 overflow-hidden rounded"
      style={{ border: `1.5px solid ${theme.primary}` }}
    >
      <div className="grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {items.map((row, i) => (
          <div
            key={row.label + i}
            className="px-2.5 py-1.5 text-[9.5pt] leading-snug"
            style={{
              borderRight: (i % cols !== cols - 1) ? `1px solid ${theme.border}` : "none",
              borderBottom: i < items.length - cols ? `1px solid ${theme.border}` : "none",
              background: i % 2 === 0 ? "transparent" : theme.tint,
            }}
          >
            <span className="font-bold" style={{ color: theme.primary }}>
              {row.label}:
            </span>{" "}
            <span className="font-semibold">{row.value || "—"}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════════ 5) SECTION ═══════════════════ */

export function DocumentSection({
  number,
  title,
  theme,
  children,
  tight = false,
}: {
  number?: number;
  title: string;
  theme: DocTheme;
  children: React.ReactNode;
  tight?: boolean;
}) {
  return (
    <section
      className={`avoid-break ${tight ? "mt-3" : "mt-5"}`}
      style={{ breakInside: "avoid" }}
    >
      <h2
        className="mb-2 flex items-center gap-2 border-b pb-1 text-[12pt] font-bold"
        style={{ borderColor: theme.border, color: theme.primary, fontFamily: theme.headerFont }}
      >
        {number != null && (
          <span
            className="flex size-6 shrink-0 items-center justify-center rounded text-[10pt] font-black text-white"
            style={{ background: theme.primary }}
          >
            {number}
          </span>
        )}
        {title}
      </h2>
      {children}
    </section>
  );
}

/* ═══════════════════ 6) CARD ═══════════════════ */

export function DocumentCard({
  title,
  icon,
  theme,
  children,
  tone = "default",
}: {
  title?: string;
  icon?: React.ReactNode;
  theme: DocTheme;
  children: React.ReactNode;
  tone?: "default" | "accent" | "muted";
}) {
  const bg = tone === "accent" ? theme.tint : tone === "muted" ? "#f8fafc" : "#fff";
  const border = tone === "accent" ? theme.primary : theme.border;
  return (
    <div
      className="avoid-break rounded-lg border p-3"
      style={{ background: bg, borderColor: border }}
    >
      {title && (
        <p
          className="mb-1.5 text-[10pt] font-bold"
          style={{ color: theme.primary, fontFamily: theme.headerFont }}
        >
          {icon} {title}
        </p>
      )}
      {children}
    </div>
  );
}

/* ═══════════════════ 7) TABLE ═══════════════════ */

export function DocumentTable({
  headers,
  rows,
  theme,
  widths,
}: {
  headers: string[];
  rows: (string | number | React.ReactNode)[][];
  theme: DocTheme;
  widths?: string[];
}) {
  return (
    <table
      className="avoid-break w-full border-collapse text-[9.5pt]"
      style={{ fontFamily: theme.bodyFont }}
    >
      <thead>
        <tr>
          {headers.map((h, i) => (
            <th
              key={i}
              className="border px-2 py-1.5 text-right font-bold"
              style={{
                borderColor: theme.border,
                background: theme.tint,
                color: theme.primary,
                borderWidth: "1px",
                width: widths?.[i],
              }}
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, ri) => (
          <tr key={ri} style={{ breakInside: "avoid" }}>
            {row.map((cell, ci) => (
              <td
                key={ci}
                className="border px-2 py-1.5 align-top"
                style={{ borderColor: theme.border, borderWidth: "1px" }}
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ═══════════════════ 8) CALLOUT ═══════════════════ */

export function DocumentCallout({
  label,
  theme,
  tone = "info",
  children,
}: {
  label: string;
  theme: DocTheme;
  tone?: "info" | "success" | "warning";
  children: React.ReactNode;
}) {
  const colors = {
    info: { bg: theme.tint, border: theme.primary, text: theme.primary },
    success: { bg: "#ecfdf5", border: "#059669", text: "#065f46" },
    warning: { bg: "#fffbeb", border: "#d97706", text: "#92400e" },
  };
  const c = colors[tone];
  return (
    <div
      className="avoid-break rounded-r-lg border-r-4 p-2.5"
      style={{ background: c.bg, borderColor: c.border, color: c.text }}
    >
      <p className="mb-0.5 text-[9pt] font-bold">{label}</p>
      <div className="text-[9.5pt] leading-relaxed">{children}</div>
    </div>
  );
}

/* ═══════════════════ 9) TIMELINE (خطوات) ═══════════════════ */

export function DocumentTimeline({
  steps,
  theme,
}: {
  steps: { title: string; description?: string; duration?: string }[];
  theme: DocTheme;
}) {
  return (
    <div className="avoid-break space-y-2">
      {steps.map((step, i) => (
        <div key={i} className="flex gap-2.5">
          {/* الدائرة المرقمة */}
          <div className="flex flex-col items-center">
            <span
              className="flex size-7 shrink-0 items-center justify-center rounded-full text-[9.5pt] font-black text-white"
              style={{ background: theme.primary }}
            >
              {String(i + 1).padStart(2, "0")}
            </span>
            {/* الخط الواصل */}
            {i < steps.length - 1 && (
              <span
                className="mt-1 w-0.5 flex-1"
                style={{ background: theme.border, minHeight: "16px" }}
              />
            )}
          </div>
          {/* المحتوى */}
          <div className="flex-1 pb-2">
            <div className="flex items-baseline justify-between">
              <p className="text-[10pt] font-bold" style={{ color: theme.ink }}>
                {step.title}
              </p>
              {step.duration && (
                <span
                  className="rounded px-1.5 py-0.5 text-[8.5pt] font-bold"
                  style={{ background: theme.tint, color: theme.primary }}
                >
                  {step.duration}
                </span>
              )}
            </div>
            {step.description && (
              <p className="mt-0.5 text-[9.5pt] leading-relaxed" style={{ color: theme.muted }}>
                {step.description}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ═══════════════════ 10) SOURCE / PROVENANCE ═══════════════════ */

export function DocumentSource({
  source,
  theme,
}: {
  source?: { sourceTitle?: string; matchingStatus?: string; confidence?: number } | null;
  theme: DocTheme;
}) {
  if (!source?.sourceTitle) return null;
  const status =
    source.matchingStatus === "confirmed"
      ? "✓ مؤكد"
      : source.matchingStatus === "probable_needs_review"
        ? "⚠ يحتاج مراجعة"
        : "غير مؤكد";
  return (
    <div
      className="avoid-break mt-4 flex items-center justify-between rounded px-3 py-2 text-[8.5pt]"
      style={{ background: "#f8fafc", color: theme.muted, border: `1px solid ${theme.border}` }}
    >
      <p>
        <span className="font-bold">المصدر:</span> {source.sourceTitle}
        {source.confidence ? ` (ثقة ${Math.round(source.confidence * 100)}%)` : ""}
      </p>
      <span style={{ color: source.matchingStatus === "confirmed" ? "#059669" : "#d97706" }}>
        {status}
      </span>
    </div>
  );
}

/* ═══════════════════ 11) FOOTER ═══════════════════ */

export function DocumentFooter({ theme }: { theme: DocTheme }) {
  return (
    <footer
      className="mt-6 flex items-center justify-between border-t pt-2 text-[8pt]"
      style={{ borderColor: theme.border, color: theme.muted }}
    >
      <p>
        وثيقة مولدة بواسطة <span className="font-bold" style={{ color: theme.primary }}>نبراس</span> ·
        منصة أستاذ الاجتماعيات
      </p>
      <p style={{ color: theme.accent }}>
        ◆ NIBRAS — منصة أساتذة الاجتماعيات
      </p>
    </footer>
  );
}

/* ═══════════════════ 12) SIGNATURE ═══════════════════ */

export function DocumentSignature({
  theme,
  teacher,
}: {
  theme: DocTheme;
  teacher?: { name?: string };
}) {
  return (
    <div className="mt-8 flex items-end justify-between px-3 text-[10pt]">
      <div className="min-w-[170px] text-center">
        <p className="font-bold" style={{ color: theme.ink }}>
          الأستاذ(ة){teacher?.name ? ` — ${teacher.name}` : ""}
        </p>
        <div className="mx-auto mt-7 w-full border-b-2" style={{ borderColor: theme.border }} />
      </div>
      <div className="text-center text-[8.5pt]" style={{ color: theme.muted }}>
        <p>في تاريخ: ..........................</p>
      </div>
      <div className="min-w-[170px] text-center">
        <p className="font-bold" style={{ color: theme.ink }}>
          تأشير المفتش(ة)
        </p>
        <div className="mx-auto mt-7 w-full border-b-2" style={{ borderColor: theme.border }} />
      </div>
    </div>
  );
}

/* ═══════════════════ 13) BADGE ═══════════════════ */

export function DocBadge({
  text,
  theme,
  tone = "default",
}: {
  text: string;
  theme: DocTheme;
  tone?: "default" | "accent" | "success";
}) {
  const styles =
    tone === "success"
      ? { bg: "#ecfdf5", color: "#059669", border: "#a7f3d0" }
      : tone === "accent"
        ? { bg: theme.tint, color: theme.primary, border: theme.border }
        : { bg: "#f1f5f9", color: theme.muted, border: theme.border };
  return (
    <span
      className="inline-flex items-center rounded px-1.5 py-0.5 text-[8.5pt] font-bold"
      style={{ background: styles.bg, color: styles.color, border: `1px solid ${styles.border}` }}
    >
      {text}
    </span>
  );
}

/* ═══════════ الترويسة الحكومية الموحّدة (قرار مراجعة 2026-10-14) ═══════════
   مكوّن واحد لكل الوثائق الرسمية: شعار يمينًا، السلسلة الرسمية وسطًا
   (جمهورية/وزارة/مديرية—المؤسسة)، والسنة الدراسية يسارًا. بلا علامة منصة. */
export function OfficialHeader({
  teacher,
  year,
}: {
  teacher?: { wilaya?: string; school?: string };
  year?: string;
}) {
  const T = DOC_THEMES.hybrid;
  return (
    <div className="mb-2 flex items-start justify-between gap-3">
      <div className="flex size-12 shrink-0 items-center justify-center rounded-full" style={{ background: T.tint, border: `1.5px solid ${T.primary}` }}>
        <svg viewBox="0 0 24 24" className="size-7" aria-hidden="true">
          <g fill={T.primary}>
            <path d="M12 2l2.4 4.8L19.5 8l-3.5 3.5.8 5.2L12 14.6l-4.8 2.1.8-5.2L4.5 8l5.1-1.2z" />
          </g>
          <circle cx="12" cy="12" r="10" fill="none" stroke={T.accent} strokeWidth="1" opacity="0.4" />
        </svg>
      </div>
      <div className="flex-1 text-center leading-snug">
        <p className="text-[10pt] font-black tracking-wide" style={{ color: T.muted, fontFamily: FONT_BODY }}>
          الجمهورية الجزائرية الديمقراطية الشعبية
        </p>
        <p className="text-[9pt] font-bold" style={{ color: T.muted }}>
          وزارة التربية الوطنية
        </p>
        <p className="text-[8.5pt]" style={{ color: T.muted }}>
          {teacher?.wilaya ? `مديرية التربية لولاية ${teacher.wilaya} — ` : ""}
          {teacher?.school ?? ""}
        </p>
      </div>
      <div className="shrink-0 text-left text-[8.5pt]" style={{ color: T.muted }}>
        <p>السنة الدراسية</p>
        <p className="font-bold">{year ?? `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`}</p>
      </div>
    </div>
  );
}
