import * as React from "react";

/* ============================================================
 * زخارف «النون المنيرة» — لغة المخطوط المضيء
 * دائرة مخطوطة تحمل حرف النون بخط الأميري، ونقطة الشعلة
 * بذهب الإضاءة، وخطوط شعر تفصل الأقسام كما في الكتب القديمة.
 * ============================================================ */

const GOLD = "#c9a227";
const INK_GREEN = "#1a5c4f";

/** الدائرة المضيئة — حرف النون بخط الأميري داخل خاتم ذهبي */
export function NoonMark({
  size = 72,
  className,
  withFlame = true,
}: {
  size?: number;
  className?: string;
  withFlame?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 72 72"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="نبراس — النون المنيرة"
    >
      {/* الخاتم الخارجي */}
      <circle cx="36" cy="36" r="33.5" fill="none" stroke={GOLD} strokeWidth="1.6" />
      {/* الخاتم الداخلي المنقّط */}
      <circle
        cx="36"
        cy="36"
        r="28.5"
        fill="none"
        stroke={GOLD}
        strokeWidth="0.8"
        opacity="0.45"
        strokeDasharray="1.5 3.5"
      />
      {/* حرف النون — روح الاسم */}
      <text
        x="36"
        y="37.5"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="var(--font-amiri), 'Noto Naskh Arabic', serif"
        fontWeight="700"
        fontSize="33"
        fill={INK_GREEN}
      >
        ن
      </text>
      {/* نقطة الشعلة — فوق الدائرة */}
      {withFlame ? <circle cx="36" cy="2.5" r="2.4" fill={GOLD} /> : null}
    </svg>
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
