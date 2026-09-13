import * as React from "react";

/* ============================================================
 * زخارف «النون المنيرة» — لغة المخطوط المضيء
 * دائرة مخطوطة تحمل حرف النون بخط الأميري، ونقطة الشعلة
 * بذهب الإضاءة، وخطوط شعر تفصل الأقسام كما في الكتب القديمة.
 * ============================================================ */

const GOLD = "#c9a227";

/** الشعار الرسمي — مقام الشهيد بالفن المعتمد حرفيًا:
 *  مستخرج آليًا من صورة الشعار (لا رسم يدوي) مع الشعلة الحية فوقه. */
export function NibrasMark({
  size = 56,
  className,
}: {
  size?: number;
  className?: string;
}) {
  const w = Math.round((size * 304) / 587);
  const flameW = Math.round((size * 132) / 587);
  const flameH = Math.round((size * 225) / 587);
  const flameX = Math.round((size * 85) / 587);
  return (
    <span className={`relative inline-block ${className ?? ""}`} style={{ width: w, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/maqam-art.png" alt="شعار نبراس" width={w} height={size} className="h-full w-auto select-none" draggable={false} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/maqam-flame-real.png"
        alt=""
        aria-hidden
        width={flameW}
        height={flameH}
        className="flame-real absolute select-none"
        draggable={false}
        style={{ left: flameX, top: 0, transformOrigin: `50% ${flameH * 0.92}px` }}
      />
    </span>
  );
}

/** خط الشعر الذهبي — ریشه قلم تحت الكلمات المفتاحية */
export function GoldSwash({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 14"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M3 9.5 C 70 3, 150 12.5, 257 6.5"
        fill="none"
        stroke={GOLD}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M38 11.5 C 110 6, 190 13, 240 8.5"
        fill="none"
        stroke={GOLD}
        opacity="0.35"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** فاصل النجمة الثمانية — بين خطي شعر ذهبيين */
export function StarDivider({ className }: { className?: string }) {
  return (
    <div className={`mx-auto mt-4 flex max-w-xs items-center gap-3 ${className ?? ""}`} aria-hidden="true">
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold-500/70" />
      <svg viewBox="0 0 26 26" className="size-3.5">
        <g fill={GOLD}>
          <rect x="6" y="6" width="14" height="14" />
          <rect x="6" y="6" width="14" height="14" transform="rotate(45 13 13)" />
        </g>
      </svg>
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold-500/70" />
    </div>
  );
}

/** عنوان قسم بروح المخطوط — الأميري + فاصل النجمة */
export function SectionTitle({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="text-center">
      <h2 className={`title-illumined text-3xl text-ink-900 md:text-4xl ${className ?? ""}`}>
        {children}
      </h2>
      <StarDivider />
    </div>
  );
}

/** علامة بداية السطر — نجمة صغيرة قبل العناوين الفرعية داخل التطبيق */
export function LeafBullet({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 14 14" aria-hidden="true" className={`size-3 ${className ?? ""}`}>
      <g fill={GOLD}>
        <rect x="3.2" y="3.2" width="7.6" height="7.6" />
        <rect x="3.2" y="3.2" width="7.6" height="7.6" transform="rotate(45 7 7)" />
      </g>
    </svg>
  );
}
