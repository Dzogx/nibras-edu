"use client";

import * as React from "react";
import { BookOpenCheck, CloudOff, FileCheck2, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * «اللمسة الأولى» — جولة ترحيب الأستاذ الجديد: ثلاث خطوات تُعرض مرة
 * واحدة عند أول زيارة للوحة التحكم (راية محلية)، وتُختصر الطريق:
 * من أنتَ؟ ← كيف تعمل المنصة؟ ← أمانك دون إنترنت.
 */

const TOUR_FLAG = "nibras_tour_v1_done";

interface TourStep {
  icon: React.ReactNode;
  tint: string;
  title: string;
  lines: React.ReactNode;
}

const STEPS: TourStep[] = [
  {
    // eslint-disable-next-line @next/next/no-img-element
    icon: <img src="/brand/maqam_flame.png" alt="مقام الشهيد" className="h-14 w-auto" />,
    tint: "bg-brand-50",
    title: "السلام عليكم أستاذ(ة) الاجتماعيات",
    lines: (
      <>
        <p>نبراس — منصة جزائرية صُنعت لك أنت: التاريخ والجغرافيا والتربية المدنية، التعليم المتوسط.</p>
        <p className="font-bold text-brand-700">من وضعيتك التعليمية إلى حزمة كاملة جاهزة للطبع — بدقائق.</p>
      </>
    ),
  },
  {
    icon: <BookOpenCheck className="size-12 text-brand-700" aria-hidden />,
    tint: "bg-brand-50",
    title: "ثلاث خطوات فقط",
    lines: (
      <ol className="space-y-2.5 text-start">
        {[
          ["اختر وضعيتك", "من بنك 179 وضعية رسمية بالسندات، أو اكتبها بنفسك"],
          ["تولَّد الحزمة", "مذكرة بالسندات، أنشطة، تقويمات بالوثائق، شبكات تقييم بالمعايير"],
          ["اطبع واعتمد", "وثائق Word نظيفة بخطاب المنهاج — راجعها واختمها ✓ ثم وزّع"],
        ].map(([t, d], i) => (
          <li key={i} className="flex items-start gap-2.5">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-black text-white">
              {i + 1}
            </span>
            <span>
              <b className="text-ink-900">{t}</b>
              <span className="block text-xs leading-relaxed text-ink-500">{d}</span>
            </span>
          </li>
        ))}
      </ol>
    ),
  },
  {
    icon: <CloudOff className="size-12 text-amber-600" aria-hidden />,
    tint: "bg-amber-50",
    title: "وعندما تنقطع الشبكة…",
    lines: (
      <>
        <p>
          <b className="text-ink-900">صندوق الأمان</b>: ولِّد دروسك مسبقًا وصدِّرها — تعمل بلا إنترنت
          في القسم.
        </p>
        <p>
          <b className="text-ink-900">نسخة الهاتف</b>: من الإعدادات، رمز QR يفتح التطبيق وينزِّل
          حزمتك إلى جهازك — أزِمِنها مرة، واعمل دائمًا.
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-xs font-bold text-brand-700">
          <FileCheck2 className="size-4" aria-hidden />
          كل شيء يعمل بحساب واحد — الموقع والهاتف.
        </p>
      </>
    ),
  },
];

export function WelcomeTour() {
  const [open, setOpen] = React.useState(false);
  const [step, setStep] = React.useState(0);

  React.useEffect(() => {
    try {
      if (!localStorage.getItem(TOUR_FLAG)) setOpen(true);
    } catch {
      /* تخزين محظور — لا جولة */
    }
  }, []);

  const finish = () => {
    try {
      localStorage.setItem(TOUR_FLAG, "1");
    } catch {
      /* لا بأس */
    }
    setOpen(false);
  };

  if (!open) return null;
  const current = STEPS[step] ?? STEPS[0]!;
  const isLast = step === STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-ink-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="جولة الترحيب بنبراس"
    >
      <div className="w-full max-w-md rounded-3xl border border-sand-200 bg-sand-50 shadow-2xl">
        {/* شريط علوي */}
        <div className="flex items-center justify-between px-5 pt-4">
          <span className="text-[11px] font-bold tracking-wide text-ink-400">
            اللمسة الأولى — {step + 1} من {STEPS.length}
          </span>
          <button
            onClick={finish}
            aria-label="تخطي الجولة"
            className="flex size-10 items-center justify-center rounded-full text-ink-400 transition-colors hover:bg-sand-100 hover:text-ink-700 active:scale-90"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        {/* محتوى الخطوة */}
        <div className="flex flex-col items-center gap-4 px-6 pb-6 pt-2 text-center">
          <span
            className={`flex h-24 w-24 items-center justify-center rounded-3xl ${current.tint} shadow-soft`}
            aria-hidden
          >
            {current.icon}
          </span>
          <p className="font-['Cairo'] text-xl font-black text-ink-900">{current.title}</p>
          <div className="space-y-2 text-sm leading-relaxed text-ink-600">{current.lines}</div>

          {/* نقاط التقدم */}
          <div className="flex items-center gap-2" aria-hidden>
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === step ? "w-6 bg-brand-700" : "w-1.5 bg-sand-300"
                }`}
              />
            ))}
          </div>

          {/* أزرار */}
          <div className="flex w-full items-center gap-3">
            {step > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setStep((s) => s - 1)}>
                السابق
              </Button>
            )}
            <div className="flex-1" />
            <Button variant="ghost" size="sm" onClick={finish} className="text-ink-400">
              تخطٍّ
            </Button>
            {isLast ? (
              <Button onClick={finish} className="btn-shimmer">
                <Sparkles className="size-4" aria-hidden />
                تفضّل — لنبدأ
              </Button>
            ) : (
              <Button onClick={() => setStep((s) => s + 1)}>التالي</Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
