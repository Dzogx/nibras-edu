import * as React from "react";

/* ============================================================
 * زخارف «النون المنيرة» — لغة المخطوط المضيء
 * دائرة مخطوطة تحمل حرف النون بخط الأميري، ونقطة الشعلة
 * بذهب الإضاءة، وخطوط شعر تفصل الأقسام كما في الكتب القديمة.
 * ============================================================ */

const GOLD = "#c9a227";

/** الشعار الرسمي المتجهي — مقام الشهيد (نفس هندسة MaqamPainter المعتمدة):
 *  ثلاث شفرات تلتقي بالطوق وتتفتح نحو القاعدة، تعلوها الشعلة الأبدية بهالتها.
 *  الألوان الرسمية: فيروزي عميق للمس الخلفية، فيروزي مضيء للشفرة الأمامية،
 *  كهرماني للشعلة. يعمل على أي أرضية (خلفية شفافة). */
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
      aria-label="شعار نبراس — مقام الشهيد"
    >
      <defs>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.38" />
          <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* هالة الشعلة الأبدية */}
      <circle cx="120" cy="40" r="23.3" fill={`url(#${glowId})`} />

      {/* الشعلة الخارجية */}
      <path
        d="M 120,25 C 126.2,32.5 129.6,40.8 125.4,48.7 C 122.9,53.7 117.1,53.7 114.6,48.7 C 110.4,40.8 113.8,32.5 120,25 Z"
        fill="#f59e0b"
      />
      {/* قلب الشعلة */}
      <path
        d="M 120,36.7 C 122.9,41.2 123.7,45 121.7,47.9 C 120,50 117.9,49.6 117.1,47.5 C 115.8,44.6 117.9,40.4 120,36.7 Z"
        fill="#fde68a"
      />

      {/* الطوق — حيث تلتقي الشفرات */}
      <path d="M 114.2,60 L 125.8,60 L 122.5,69.1 L 117.5,69.1 Z" fill="#0f766e" />

      {/* الشفرة اليسرى */}
      <path
        d="M 116.7,63.3 C 105,103.3 88.3,157.5 78.3,218.3 L 91.7,218.3 C 98.3,160 108.3,113.3 121.7,70 Z"
        fill="#0d9488"
      />
      {/* الشفرة اليمنى (مرآة) */}
      <path
        d="M 123.3,63.3 C 135,103.3 151.7,157.5 161.7,218.3 L 148.3,218.3 C 141.7,160 131.7,113.3 118.3,70 Z"
        fill="#0d9488"
      />
      {/* الشفرة الأمامية — الفيروزية المضيئة */}
      <path
        d="M 115,66.7 C 112.5,111.7 113.3,161.7 109.2,218.3 L 130.8,218.3 C 126.7,161.7 127.5,111.7 125,66.7 Z"
        fill="#14b8a6"
      />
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
