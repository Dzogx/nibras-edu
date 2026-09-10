import Image from "next/image";

/**
 * شعار نبراس الرسمي — «نبراس» بألفٍ على شكل مقام الشهيد والشعلة الأبدية.
 * التصميم الأصلي من الأستاذ؛ مستخرج بخلفية شفافة ويُعرض على رقاقة كحلية.
 */

export function NibrasLogo({
  height = 36,
  className = "",
}: {
  height?: number;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-xl bg-[#081524] px-2.5 py-1 shadow-soft ring-1 ring-brand-600/30 ${className}`}
    >
      <Image
        src="/brand/logo-dark.png"
        alt="نبراس — الألف مقام الشهيد"
        width={759}
        height={421}
        style={{ height, width: "auto" }}
        priority
        className="block"
      />
    </span>
  );
}

/** مسرح العرض الكبير — للواجهة الرئيسية وصفحة الدخول */
export function NibrasLogoStage({ className = "" }: { className?: string }) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-[#081524] p-5 ring-1 ring-brand-600/30 shadow-[0_24px_60px_-24px_rgba(13,148,136,.45)] ${className}`}
      aria-label="شعار نبراس — الألف مقام الشهيد"
    >
      <div
        className="pointer-events-none absolute -top-16 start-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-amber-500/15 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -bottom-16 end-0 h-40 w-56 rounded-full bg-brand-500/15 blur-3xl"
        aria-hidden
      />
      <Image
        src="/brand/logo-dark.png"
        alt="نبراس — كلمة نبراس بألف على شكل مقام الشهيد تتوّجه الشعلة الأبدية"
        width={759}
        height={421}
        sizes="(max-width: 640px) 90vw, 340px"
        priority
        className="relative block h-auto w-full"
      />
    </div>
  );
}
