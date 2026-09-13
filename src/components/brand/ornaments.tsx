import * as React from "react";

/* ============================================================
 * زخارف «النون المنيرة» — لغة المخطوط المضيء
 * دائرة مخطوطة تحمل حرف النون بخط الأميري، ونقطة الشعلة
 * بذهب الإضاءة، وخطوط شعر تفصل الأقسام كما في الكتب القديمة.
 * ============================================================ */

const GOLD = "#c9a227";

/** الشعار الرسمي المتجهي — من نظام الهوية المعتمد (nibras-mark):
 *  نون شريطية تحتضن كتابًا مفتوحًا بكنتورات طبوغرافية، تصعد منها شعلة المنارة،
 *  وتتوجها الجوهرة الكهرمانية (نقطة النون). يعمل على أي أرضية. */
export function NibrasMark({
  size = 56,
  className,
}: {
  size?: number;
  className?: string;
}) {
  const glowId = React.useId();
  return (
    <svg
      viewBox="0 0 240 240"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="شعار نبراس"
    >
      <defs>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.38" />
          <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* النون الشريطية */}
      <path
        d="M 62 96 C 62 162, 84 194, 118 194 C 152 194, 174 162, 174 96 L 174 212"
        fill="none"
        stroke="#0d9488"
        strokeWidth="26"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* الكنتورات الطبوغرافية */}
      <path
        d="M 84 178 Q 94 172.5 104 178 T 124 178 T 144 178 T 156 177"
        fill="none" stroke="#0d9488" strokeWidth="2.4" strokeLinecap="round" opacity="0.55"
      />
      <path
        d="M 94 171.5 Q 102 167 110 171.5 T 126 171.5 T 142 171.5"
        fill="none" stroke="#0d9488" strokeWidth="2" strokeLinecap="round" opacity="0.38"
      />

      {/* الكتاب المفتوح */}
      <path d="M 118 143 C 108 135.5, 94 132.5, 82 135.5 L 82 161.5 C 94 158.5, 108 161.5, 118 169 Z" fill="#0f766e" />
      <path d="M 118 143 C 128 135.5, 142 132.5, 154 135.5 L 154 161.5 C 142 158.5, 128 161.5, 118 169 Z" fill="#0f766e" />
      <line x1="118" y1="144" x2="118" y2="168" stroke="#f5f2ea" strokeWidth="1.8" />
      <path d="M 90 142.5 Q 100 140.5 108 143.5" fill="none" stroke="#f5f2ea" strokeWidth="1.4" opacity="0.75" />
      <path d="M 128 143.5 Q 136 140.5 146 142.5" fill="none" stroke="#f5f2ea" strokeWidth="1.4" opacity="0.75" />

      {/* شعلة المنارة */}
      <path
        d="M 118 110 C 125 119, 128 127, 124 134 C 121 139, 115 139, 113 134 C 110 127, 113 119, 118 110 Z"
        fill="#d97706"
      />
      <path
        d="M 118 121 C 122 126, 123 130.5, 121 134.5 C 119 137.5, 116.5 137, 115.5 134 C 114.5 130, 116 125.5, 118 121 Z"
        fill="#fbbf24"
      />

      {/* الجوهرة الكهرمانية — نقطة النون */}
      <circle cx="118" cy="46" r="52" fill={`url(#${glowId})`} />
      <polygon points="84,52 108,52 118,22" fill="#b45309" />
      <polygon points="108,52 128,52 118,22" fill="#d97706" />
      <polygon points="128,52 152,52 118,22" fill="#f59e0b" />
      <polygon points="84,52 108,52 98,70" fill="#b45309" />
      <polygon points="108,52 128,52 138,70 98,70" fill="#d97706" />
      <polygon points="128,52 152,52 138,70" fill="#f59e0b" />
      <polygon points="98,70 138,70 152,52 118,22 84,52" fill="none" stroke="#92400e" strokeWidth="1.4" strokeLinejoin="round" opacity="0.55" />
      <polygon points="108,52 118,22 121,49" fill="#fde68a" opacity="0.5" />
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
