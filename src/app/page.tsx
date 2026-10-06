import dynamic from "next/dynamic";
import Link from "next/link";
import {
  BookOpen,
  Brain,
  Layers,
  PenTool,
  Printer,
  ShieldCheck,
  Sparkles,
  Target,
  Workflow,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { NibrasLogo } from "@/components/brand/logo";
import { SectionTitle, StarDivider, GoldSwash } from "@/components/brand/ornaments";
import { HeroQuickFilter } from "@/components/landing/interactive";

/* الأقسام الثقيلة تُحمَّل عند ظهورها في الشاشة — لا تحجب العرض الأول */
const FeaturesTabs = dynamic(
  () => import("@/components/landing/interactive").then((m) => m.FeaturesTabs),
  { ssr: true, loading: () => <div className="h-64" aria-hidden /> }
);
const SubjectExamples = dynamic(
  () => import("@/components/landing/interactive").then((m) => m.SubjectExamples),
  { ssr: true, loading: () => <div className="h-64" aria-hidden /> }
);
const TryNowSection = dynamic(
  () => import("@/components/landing/try-now").then((m) => m.TryNowSection),
  { ssr: true, loading: () => <div className="h-64" aria-hidden /> }
);
import { siteConfig } from "@/config/site";
import { getSessionUser } from "@/lib/auth/session";

/* فاصل الأقسام — النجمة الثمانية الذهبية (من مكتبة الزخارف) */

export default async function LandingPage() {
  const user = await getSessionUser().catch(() => null);

  return (
    <div className="min-h-screen overflow-x-clip">
      {/* الشبكة الكنتورية الصحراوية — خلفية الهوية (5-8%) */}
      <svg className="topo-mesh" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g className="topo-a" fill="none" stroke="#1A5C4F" strokeWidth="1.6">
          <path opacity="0.08" d="M 1090 140 C 1170 60, 1340 70, 1390 170 C 1430 250, 1360 340, 1240 335 C 1110 330, 1040 240, 1090 140 Z" />
          <path opacity="0.07" d="M 1130 155 C 1190 95, 1330 100, 1365 175 C 1395 240, 1340 305, 1245 300 C 1140 295, 1090 225, 1130 155 Z" />
          <path opacity="0.06" d="M 1170 170 C 1215 125, 1320 128, 1345 182 C 1366 228, 1325 275, 1250 272 C 1170 268, 1135 220, 1170 170 Z" />
          <path opacity="0.06" d="M -40 90 Q 280 20, 640 80 T 1320 60 T 1500 90" />
          <path opacity="0.05" d="M -40 130 Q 300 60, 660 118 T 1340 100 T 1500 128" />
          <path opacity="0.07" d="M 60 640 C 140 560, 320 570, 370 680 C 412 772, 330 850, 210 842 C 90 834, 5 740, 60 640 Z" />
          <path opacity="0.06" d="M 105 660 C 165 600, 305 608, 340 686 C 370 752, 308 812, 215 806 C 120 800, 60 725, 105 660 Z" />
          <path opacity="0.05" d="M 150 682 C 192 640, 282 646, 305 696 C 325 740, 282 780, 215 776 C 148 772, 112 722, 150 682 Z" />
        </g>
        <g className="topo-b" fill="none" stroke="#C9A227" strokeWidth="1.4">
          <path opacity="0.055" d="M 620 420 C 700 360, 850 370, 900 450 C 945 520, 880 590, 770 585 C 655 580, 565 495, 620 420 Z" />
          <path opacity="0.045" d="M 665 440 C 722 392, 838 400, 872 462 C 900 515, 852 565, 772 560 C 688 556, 622 492, 665 440 Z" />
          <path opacity="0.05" d="M 760 860 Q 1000 800, 1240 850 T 1500 830" />
        </g>
      </svg>
      {/* ===== Header ===== */}
      <header className="sticky top-0 z-40 border-b border-sand-200 bg-sand-50/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="نبراس — الصفحة الرئيسية">
            <NibrasLogo height={36} />
          </Link>
          <nav className="hidden items-center gap-5 text-sm font-semibold text-ink-700 lg:flex" aria-label="التنقل الرئيسي">
            <a href="#how" className="hover:text-brand-700">كيف تعمل؟</a>
            <a href="#features" className="hover:text-brand-700">الميزات</a>
            <a href="#examples" className="hover:text-brand-700">أمثلة</a>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            {user ? (
              <Link href="/dashboard">
                <Button size="default" className="min-h-11">لوحة التحكم</Button>
              </Link>
            ) : (
              <>
                <Link href="/login" className="hidden sm:block">
                  <Button variant="ghost" size="default" className="min-h-11">تسجيل الدخول</Button>
                </Link>
                <Link href="/register">
                  <Button size="default" className="btn-shimmer min-h-11">ابدأ الآن مجانًا</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" className="overflow-x-clip">
        {/* ===== Hero ===== */}
        <section className="relative overflow-hidden">
          {/* إضاءات محيطة — مخفية على 360/390 لتجنب overflow */}
          <div className="glow glow-teal hidden md:block" style={{ width: 520, height: 520, top: -120, right: -80 }} aria-hidden />
          <div className="glow glow-amber hidden md:block" style={{ width: 460, height: 460, top: 120, left: -120 }} aria-hidden />
          <div
            className="pointer-events-none absolute -top-32 start-1/2 hidden size-[560px] -translate-x-1/2 rounded-full bg-brand-100/60 blur-3xl md:block"
            aria-hidden
          />
          <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:gap-10 sm:py-16 lg:grid-cols-2 lg:items-center lg:py-20 xl:py-24">
            <div className="flex flex-col items-start gap-6">
              <Badge tone="amber" className="px-3 py-1 text-xs">
                <Sparkles className="size-3.5" aria-hidden />
                لأساتذة الاجتماعيات — التعليم المتوسط — الجزائر 🇩🇿
              </Badge>
              <h1 className="title-illumined text-[1.75rem] leading-[1.45] text-ink-900 xs:text-[1.9rem] sm:text-3xl sm:leading-[1.4] md:text-4xl lg:text-[2.8rem] lg:leading-[1.35] xl:text-[3.4rem]">
                وضعية تعليمية واحدة…
                <span className="relative mt-1 inline-block text-brand-800">
                  حزمة اجتماعيات كاملة
                  <GoldSwash className="absolute -bottom-1.5 start-0 h-3 w-full" />
                </span>
              </h1>
              <p className="max-w-[60ch] text-[15px] leading-7 text-ink-600 sm:text-base sm:leading-relaxed">
                حوِّل <strong className="text-ink-900">وضعيتك التعليمية</strong> في التاريخ أو الجغرافيا أو التربية المدنية إلى
                <strong className="text-ink-900"> حزمة كاملة بالكفاءات الرسمية</strong> —
                <strong className="text-ink-900"> مذكرة بالسندات</strong>،
                <strong className="text-ink-900"> تقويمات بالوثائق</strong>،
                <strong className="text-ink-900"> شبكات تقييم بالمعايير</strong> —
                وفق <strong className="text-ink-900">المقاطع الرسمية</strong> للمخططات السنوية 2022، ثم اعمل بها
                <strong className="text-ink-900"> حتى دون إنترنت</strong>.
              </p>
              <p className="mt-2 text-[13px] font-bold text-brand-700">
                من تصميم الأستاذ الهاشمي عبيدلي — أستاذ الاجتماعيات، متوسطة الشهيد العربي بن مهدي، ورقلة
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Link href={user ? "/generate" : "/register"} className="w-full sm:w-auto">
                  <Button size="lg" className="btn-shimmer min-h-11 w-full sm:w-auto">
                    <Sparkles className="size-4" aria-hidden />
                    ابدأ الآن مجانًا
                  </Button>
                </Link>
                <Link href="/try" className="w-full sm:w-auto">
                  <Button size="lg" variant="outline" className="min-h-11 w-full border-sand-300 bg-white text-ink-700 hover:bg-sand-50 sm:w-auto">
                    جرب عينة كاملة
                  </Button>
                </Link>
              </div>
              {/* مصفاة سريعة — انطباع تفاعلي فوري قبل الدخول */}
              <HeroQuickFilter authenticated={Boolean(user)} />

              <dl className="mt-3 flex flex-wrap gap-4 text-sm sm:gap-6">
                <div className="flex shrink-0 items-center gap-2">
                  <Layers className="size-5 text-brand-700" aria-hidden />
                  <span className="font-bold text-ink-900">13 موردًا</span>
                  <span className="text-ink-500">لكل درس</span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <ShieldCheck className="size-5 text-brand-700" aria-hidden />
                  <span className="font-bold text-ink-900">تحقق تربوي</span>
                  <span className="text-ink-500">لكل ناتج</span>
                </div>
              </dl>
            </div>

            {/* بطاقة معاينة — وثيقة حقيقية لا Card زجاجي */}
            <div className="relative mx-auto w-full max-w-[420px] lg:mx-0 lg:ms-auto">
              <div className="glow glow-teal hidden sm:block" style={{ width: 380, height: 380, bottom: -60, right: -40 }} aria-hidden />
              <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white shadow-soft">
                  <div className="h-1 w-full bg-gradient-to-l from-brand-600 to-gold-500" aria-hidden />
                  <div className="p-5 sm:p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <Badge>مذكرة درس</Badge>
                    <span className="text-xs font-bold text-ink-500">السنة 2 متوسط — التاريخ — المقطع الأول</span>
                  </div>
                  <h3 className="title-illumined text-2xl text-ink-900">قراءة وثيقة تاريخية</h3>
                  <div className="mt-4 space-y-2.5 text-sm">
                    {[
                      { icon: Target, label: "الكفاءة: توظيف الوثائق في وضعيات دالة" },
                      { icon: BookOpen, label: "الوضعية: تقديم السند ← بناء ← تركيب ← تقويم" },
                      { icon: Workflow, label: "الاستراتيجية: استثمار الوثائق والسندات" },
                    ].map((row, i) => (
                      <div key={i} className="flex items-center gap-2.5 rounded-xl bg-sand-50 p-2.5">
                        <row.icon className="size-4 shrink-0 text-brand-700" aria-hidden />
                        <span className="text-ink-700">{row.label}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 rounded-xl border border-sand-200 p-3">
                    <p className="mb-2 text-xs font-bold text-ink-900">سير الحصة (55 د)</p>
                    <div className="flex gap-1">
                      {[
                        { w: "15%", label: "انطلاق" },
                        { w: "50%", label: "بناء" },
                        { w: "15%", label: "استثمار" },
                        { w: "10%", label: "تقويم" },
                        { w: "10%", label: "خلاصة" },
                      ].map((seg) => (
                        <div
                          key={seg.label}
                          style={{ width: seg.w }}
                          className="flex flex-col items-center gap-1"
                        >
                          <div
                            className="h-2 w-full rounded-full bg-gradient-to-l from-brand-500 to-brand-700"
                            aria-hidden
                          />
                          <span className="text-[10px] font-bold text-ink-500">{seg.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5">
                    <span className="text-xs font-bold text-amber-800">المؤشر التربوي</span>
                    <span className="font-head text-xl font-bold text-gold-700">87/100</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* فاصل متموج كنتوري: هيرو ← كيف تعمل */}
        <div className="divider-wave" aria-hidden="true">
          <svg viewBox="0 0 1440 64" preserveAspectRatio="none">
            <path d="M0,38 C240,6 480,62 720,38 C960,14 1200,56 1440,26 L1440,64 L0,64 Z" fill="var(--nb-section)" />
            <path d="M0,38 C240,6 480,62 720,38 C960,14 1200,56 1440,26" fill="none" stroke="#1A5C4F" strokeWidth="1.5" strokeDasharray="7 6" opacity="0.25" />
          </svg>
        </div>

        {/* ===== How it works ===== */}
        <section className="border-y border-sand-200 bg-white py-6">
          <div className="mx-auto grid max-w-4xl grid-cols-2 gap-4 px-4 text-center sm:grid-cols-4">
            {[
              ["144", "وضعية رسمية موثقة"],
              ["36", "مقطعًا تعلميًا"],
              ["4", "مستويات متوسط"],
              ["3", "مواد اجتماعيات"],
            ].map(([n, l]) => (
              <div key={l}>
                <p className="title-illumined text-2xl font-black text-brand-800 sm:text-3xl">{n}</p>
                <p className="text-[11px] font-bold text-ink-500">{l}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="how" className="relative overflow-x-clip bg-white py-12 sm:py-16">
          <div className="glow glow-amber hidden sm:block" style={{ width: 420, height: 420, top: 20, left: "8%" }} aria-hidden />
          <div className="mx-auto max-w-6xl px-4">
            <SectionTitle>كيف تعمل المنصة؟</SectionTitle>
            <StarDivider />
            <p className="mx-auto mt-3 max-w-2xl text-center text-ink-500">
              ثلاث خطوات فقط بين وضعيتك التعليمية وحزمة جاهزة للطباعة — بمقاطع الاجتماعيات الرسمية
            </p>
            <div className="mt-8 grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  step: "1",
                  icon: PenTool,
                  title: "أدخل معلومات درسك",
                  text: "المستوى، المادة، المقطع، عنوان الدرس والمدة — أو اكتفِ بثلاثة حقول في التوليد السريع واطلب من المحرك اقتراح الباقي.",
                },
                {
                  step: "2",
                  icon: Brain,
                  title: "المحرك يبني الحزمة",
                  text: "أهداف مرتبطة بمستويات بلوم، أفضل استراتيجية تدريس، مراحل حصة متزنة زمنيًا، وتقويم مطابق للأهداف — مع تحقق تربوي آلي.",
                },
                {
                  step: "3",
                  icon: Printer,
                  title: "عدّل، اعتمد، واطبع",
                  text: "ملفات Word نظيفة باتجاه عربي سليم — راجعها واختمها ✓ ثم اطبعها. كل ناتج يُحفظ في مكتبتك مع تاريخ نسخ يمكنك استرجاعه.",
                },
              ].map((item) => (
                <div key={item.step} className="relative overflow-hidden rounded-2xl border border-sand-200 bg-white p-6 shadow-sm">
                  <span className="absolute -top-2 -start-2 flex size-12 items-center justify-center rounded-full bg-brand-700 text-lg font-black text-white shadow-soft sm:size-14 sm:text-xl" aria-hidden>
                    {item.step}
                  </span>
                  <div className="relative p-6 pt-8">
                    <item.icon className="size-8 text-brand-700" aria-hidden />
                    <h3 className="mt-3 text-lg font-bold text-ink-900">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-500">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* فاصل متموج: كيف تعمل ← الميزات (القسم الأبيض ينتهي بموجة) */}
        <div className="divider-wave" aria-hidden="true">
          <svg viewBox="0 0 1440 64" preserveAspectRatio="none">
            <path d="M0,26 C240,-6 480,58 720,34 C960,10 1200,52 1440,22 L1440,0 L0,0 Z" fill="var(--nb-section)" />
            <path d="M0,26 C240,-6 480,58 720,34 C960,10 1200,52 1440,22" fill="none" stroke="#C9A227" strokeWidth="1.5" strokeDasharray="7 6" opacity="0.28" />
          </svg>
        </div>

        {/* ===== Features ===== */}
        <section id="features" className="relative overflow-x-clip py-12 sm:py-16">
          <div className="glow glow-teal" style={{ width: 460, height: 460, top: "30%", right: -140 }} aria-hidden />
          <div className="mx-auto max-w-6xl px-4">
            <SectionTitle>أهم الميزات</SectionTitle>
            <StarDivider />
            <p className="mx-auto mt-3 max-w-2xl text-center text-ink-500">
              أربع عائلات أدوات تخدم رحلتك كاملة: من التحضير البيداغوجي إلى سندات القسم، ثم التقويم والمتابعة، حتى الوثيقة المطبوعة
            </p>
            <FeaturesTabs />
          </div>
        </section>

        {/* فاصل متموج: الميزات ← الأمثلة */}
        <div className="divider-wave" aria-hidden="true">
          <svg viewBox="0 0 1440 64" preserveAspectRatio="none">
            <path d="M0,40 C260,8 520,64 760,36 C1000,8 1240,56 1440,24 L1440,64 L0,64 Z" fill="var(--nb-section)" />
            <path d="M0,40 C260,8 520,64 760,36 C1000,8 1240,56 1440,24" fill="none" stroke="#1A5C4F" strokeWidth="1.5" strokeDasharray="7 6" opacity="0.22" />
          </svg>
        </div>

        {/* ===== Examples ===== */}
        <section id="examples" className="relative overflow-x-clip bg-white py-12 sm:py-16">
          <div className="glow glow-amber" style={{ width: 440, height: 440, bottom: 0, right: "10%" }} aria-hidden />
          <div className="mx-auto max-w-6xl px-4">
            <SectionTitle>أمثلة من النواتج</SectionTitle>
            <StarDivider />
            <p className="mx-auto mt-3 max-w-2xl text-center text-ink-500">
              هكذا تبدو الموارد التي تتسلمها — قابلة للتعديل والتصدير
            </p>
            <SubjectExamples />
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {[
                ["/landing/daily.png", "المذكرة اليومية — صفحة A4 رسمية"],
                ["/landing/prep.png", "الملف التحضيري — بطاقات ملونة"],
                ["/landing/pace.png", "التوزيع السنوي مربوطًا بجدولك"],
              ].map(([src, cap]) => (
                <figure key={src} className="overflow-hidden rounded-2xl border border-sand-200 bg-sand-50 shadow-soft">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={cap} className="h-44 w-full object-cover object-top" loading="lazy" />
                  <figcaption className="p-2 text-center text-[11px] font-bold text-ink-600">{cap}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* فاصل متموج: الأمثلة ← الدعوة (القسم الأبيض ينتهي بموجة) */}
        <div className="divider-wave" aria-hidden="true">
          <svg viewBox="0 0 1440 64" preserveAspectRatio="none">
            <path d="M0,26 C260,-6 520,58 760,34 C1000,10 1240,52 1440,22 L1440,0 L0,0 Z" fill="var(--nb-section)" />
            <path d="M0,26 C260,-6 520,58 760,34 C1000,10 1240,52 1440,22" fill="none" stroke="#C9A227" strokeWidth="1.5" strokeDasharray="7 6" opacity="0.26" />
          </svg>
        </div>

        {/* ===== جرّب الآن — بلا حساب ===== */}
        <TryNowSection />

        {/* ===== صاحب المنصة ===== */}
        <section id="owner" className="relative overflow-x-clip bg-white py-12 sm:py-16">
          <div className="mx-auto max-w-3xl px-4 text-center">
            <SectionTitle>صاحب المنصة ومصممها</SectionTitle>
            <StarDivider />
            <div className="mt-6 rounded-3xl border-2 border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-6 sm:p-8">
              <p className="title-illumined text-xl font-black text-brand-900 sm:text-2xl">الأستاذ الهاشمي عبيدلي</p>
              <p className="mt-1 text-sm font-bold text-ink-600">
                أستاذ التاريخ والجغرافيا والتربية المدنية — متوسطة الشهيد العربي بن مهدي، ورقلة
              </p>
              <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-ink-700">
                «نبراس» وُلدت من قسم حقيقي: من مذكرات الأستاذ الهاشمي عبيدلي الميدانية، ومن قاعدته:
                لا اختصار في المنتوج الكتابي، والوضعية الانطلاقية للمقطع والجزئية للدرس، والتلميذ يخرج من الحصة
                بدرس كامل مكتوب في كراسه. كل وثيقة تولّدها المنصة تمرّ على معاييره قبل أن تصل يدك.
              </p>
            </div>
          </div>
        </section>

        {/* ===== أسئلة الأساتذة ===== */}
        <section className="relative overflow-x-clip py-12 sm:py-16">
          <div className="mx-auto max-w-3xl px-4">
            <SectionTitle>أسئلة يسألها الأستاذ قبل الانضمام</SectionTitle>
            <StarDivider />
            <div className="mt-6 space-y-3">
              {[
                ["هل المنصة مجانية؟", "نعم — حساب مجاني بحزمة شهرية للتوليد بالذكاء، وكل أدوات الجدول والتصحيح والطباعة بلا حدود."],
                ["هل تحتاج إنترنت دائمًا؟", "الموارد بعد توليدها تعمل وتُطبع حتى دون إنترنت؛ التوليد وحده يحتاج اتصالًا."],
                ["هل وثائقي الرسمية محفوظة؟", "كل مذكرة تحمل مصدر سندها من المخططات الرسمية، ولا يُختلق سند ولا تعريف."],
                ["هل تصلح لشهادتي BEM؟", "مذكرات الرابعة متوسط تحمل تركيز BEM: منهجية سؤال المادة مضبوطة بزمن الامتحان."],
              ].map(([q, a]) => (
                <details key={q} className="rounded-2xl border border-sand-200 bg-white p-4">
                  <summary className="cursor-pointer text-sm font-black text-ink-900">{q}</summary>
                  <p className="mt-2 text-[13px] leading-relaxed text-ink-600">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ===== CTA ===== */}
        <section className="relative overflow-x-clip py-12 sm:py-16">
          <div className="glow glow-teal hidden sm:block" style={{ width: 500, height: 500, top: -60, left: "30%" }} aria-hidden />
          <div className="mx-auto max-w-4xl px-4">
            <div className="rounded-2xl bg-brand-800 p-8 text-center text-white shadow-soft sm:rounded-3xl sm:p-10">
              <h2 className="title-illumined text-2xl leading-tight sm:text-3xl md:text-4xl">جاهز لإعداد وضعيتك القادمة؟</h2>
              <p className="mx-auto mt-3 max-w-xl text-brand-100">
                أنشئ حسابك وولّد أول حزمة لوضعيتك القادمة خلال دقائق — وضعية واحدة تكفي.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center">
                <Link href={user ? "/generate" : "/register"} className="w-full sm:w-auto">
                  <Button size="lg" className="min-h-11 w-full bg-white text-brand-800 hover:bg-brand-50 sm:w-auto">
                    <Sparkles className="size-4" aria-hidden />
                    ابدأ الآن مجانًا
                  </Button>
                </Link>
                <Link href="/try" className="w-full sm:w-auto">
                  <Button size="lg" variant="outline" className="min-h-11 w-full border-white/30 bg-transparent text-white hover:bg-white/10 sm:w-auto">
                    جرب عينة كاملة
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ===== Footer ===== */}
      <footer className="border-t border-sand-200 bg-white py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-4 text-center md:flex-row md:justify-between md:text-start">
          <div className="flex items-center gap-2.5">
            <NibrasLogo height={30} />
            <div className="leading-tight">
              <p className="font-black text-ink-900">{siteConfig.nameAr}</p>
              <p className="text-xs text-ink-500">{siteConfig.tagline}</p>
            </div>
          </div>
          <nav className="flex flex-wrap items-center justify-center gap-5 text-sm font-semibold text-ink-500" aria-label="روابط التذييل">
            <a href="#features" className="hover:text-brand-700">الميزات</a>
            <a href="#how" className="hover:text-brand-700">كيف تعمل</a>
            <a href="/app" className="hover:text-brand-700">نسخة الهاتف</a>
            <Link href="/login" className="hover:text-brand-700">تسجيل الدخول</Link>
            <Link href="/register" className="hover:text-brand-700">إنشاء حساب</Link>
          </nav>
          <p className="text-xs text-ink-500">
            © {new Date().getFullYear()} {siteConfig.name} — منصة أساتذة الاجتماعيات · التعليم المتوسط · الجزائر
            <br />
            تصميم وتطوير: الأستاذ الهاشمي عبيدلي — ورقلة، الجزائر
          </p>
        </div>
      </footer>
    </div>
  );
}
