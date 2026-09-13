import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Brain,
  PenTool,
  Printer,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { NibrasLogo } from "@/components/brand/logo";
import { SectionTitle, StarDivider, GoldSwash } from "@/components/brand/ornaments";
import { DawnScene } from "@/components/brand/dawn-scene";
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
    <div className="min-h-screen">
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
          <Link href="/" className="flex items-center gap-2.5" aria-label="نبراس — الصفحة الرئيسية">
            <NibrasLogo height={40} />
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-semibold text-ink-700 md:flex" aria-label="التنقل الرئيسي">
            <a href="#how" className="hover:text-brand-700">كيف تعمل؟</a>
            <a href="#features" className="hover:text-brand-700">الميزات</a>
            <a href="#examples" className="hover:text-brand-700">أمثلة</a>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Link href="/dashboard">
                <Button size="sm">لوحة التحكم</Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm">تسجيل الدخول</Button>
                </Link>
                <Link href="/register">
                  <Button size="sm" className="btn-shimmer">ابدأ مجانًا</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* ═══ المشهد الافتتاحي — ليل نبراس وفجره ═══ */}
        <section className="relative min-h-[100svh] overflow-hidden bg-[#041d18] text-white">
          <DawnScene className="absolute inset-0 h-full w-full" />

          {/* تدرّج قراءة أسفل المشهد */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-[#041d18]/85 via-[#041d18]/25 to-transparent" aria-hidden="true" />

          <div className="relative z-10 mx-auto flex min-h-[100svh] max-w-3xl flex-col items-center justify-between px-4 pb-10 pt-24 text-center">
            <div className="rise-in flex flex-col items-center">
              <Badge tone="amber" className="border-gold-500/40 bg-gold-500/10 px-4 py-1.5 text-xs text-gold-200">
                <Sparkles className="size-3.5" aria-hidden />
                لأساتذة الاجتماعيات — التعليم المتوسط — الجزائر 🇩🇿
              </Badge>
              <h1 className="title-illumined mt-5 text-6xl leading-[1.35] text-transparent md:text-7xl" style={{ backgroundImage: "linear-gradient(180deg, #fde68a 15%, #c9a227 85%)", WebkitBackgroundClip: "text", backgroundClip: "text" }}>
                نبراس
              </h1>
              <p className="mt-3 text-lg font-bold text-brand-50/95 md:text-xl">
                منظومة ذكية لأساتذة الاجتماعيات — الجزائر
              </p>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-brand-100/75">
                من وضعيتك التعليمية إلى حزمة كاملة تليق بتلاميذك — مذكرة بالسندات،
                تقويم ببنية BEM، وشبكة تقييم بالمعايير الرسمية.
              </p>
              <GoldSwash className="mt-4 h-3 w-56 opacity-80" />
            </div>

            <div className="rise-in rise-in-2 flex w-full flex-col items-center gap-3">
              <Link href={user ? "/dashboard" : "/register"} className="w-full max-w-sm">
                <Button size="lg" className="glow-cta w-full border-0 bg-gold-500 text-lg font-black text-brand-950 hover:bg-gold-400">
                  <Sparkles className="size-5" aria-hidden />
                  أشعل شعلتك — ابدأ مجانًا
                </Button>
              </Link>
              <a href="#how" className="text-sm font-bold text-brand-100/80 underline-offset-4 hover:text-gold-200 hover:underline">
                أو شاهد كيف تعمل ↓
              </a>
              <span className="chevron-down mt-1 text-gold-300/70" aria-hidden>
                <svg viewBox="0 0 24 24" className="size-5"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </span>
            </div>
          </div>
        </section>

        {/* المصفاة التفاعلية — انطباع فوري بعد المشهد */}
        <div className="relative z-10 -mt-6 px-4">
          <HeroQuickFilter authenticated={Boolean(user)} />
        </div>


        <div className="divider-wave" aria-hidden="true">
          <svg viewBox="0 0 1440 64" preserveAspectRatio="none">
            <path d="M0,38 C240,6 480,62 720,38 C960,14 1200,56 1440,26 L1440,64 L0,64 Z" fill="var(--nb-section)" />
            <path d="M0,38 C240,6 480,62 720,38 C960,14 1200,56 1440,26" fill="none" stroke="#1A5C4F" strokeWidth="1.5" strokeDasharray="7 6" opacity="0.25" />
          </svg>
        </div>

        {/* ===== How it works ===== */}
        <section id="how" className="relative overflow-hidden bg-white py-16">
          <div className="glow glow-amber" style={{ width: 420, height: 420, top: 20, left: "8%" }} aria-hidden />
          <div className="mx-auto max-w-6xl px-4">
            <SectionTitle>كيف تعمل المنصة؟</SectionTitle>
            <StarDivider />
            <p className="mx-auto mt-3 max-w-2xl text-center text-ink-500">
              ثلاث خطوات فقط بين وضعيتك التعليمية وحزمة جاهزة للطباعة — بمقاطع الاجتماعيات الرسمية
            </p>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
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
                <div key={item.step} className="polish-card glass relative overflow-hidden rounded-2xl shadow-sm">
                  <span className="absolute -top-3 -start-3 flex size-14 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-xl font-black text-white shadow-soft" aria-hidden>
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
        <section id="features" className="relative overflow-hidden py-16">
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
        <section id="examples" className="relative overflow-hidden bg-white py-16">
          <div className="glow glow-amber" style={{ width: 440, height: 440, bottom: 0, right: "10%" }} aria-hidden />
          <div className="mx-auto max-w-6xl px-4">
            <SectionTitle>أمثلة من النواتج</SectionTitle>
            <StarDivider />
            <p className="mx-auto mt-3 max-w-2xl text-center text-ink-500">
              هكذا تبدو الموارد التي تتسلمها — قابلة للتعديل والتصدير
            </p>
            <SubjectExamples />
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

        {/* ===== CTA ===== */}
        <section className="relative overflow-hidden py-16">
          <div className="glow glow-teal" style={{ width: 500, height: 500, top: -60, left: "30%" }} aria-hidden />
          <div className="mx-auto max-w-4xl px-4">
            <div className="rounded-3xl bg-gradient-to-l from-brand-800 to-brand-600 p-10 text-center text-white shadow-soft">
              <h2 className="title-illumined text-3xl md:text-4xl">جاهز لإعداد وضعيتك القادمة؟</h2>
              <p className="mx-auto mt-3 max-w-xl text-brand-100">
                أنشئ حسابك وولّد أول حزمة لوضعيتك القادمة خلال دقائق — وضعية واحدة تكفي.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link href={user ? "/generate" : "/register"}>
                  <Button size="lg" className="btn-shimmer bg-white text-brand-800 hover:bg-brand-50">
                    <Sparkles className="size-4" aria-hidden />
                    ابدأ الآن مجانًا
                  </Button>
                </Link>
                <Link href="/login">
                  <Button size="lg" variant="ghost" className="text-white hover:bg-white/10">
                    لدي حساب
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ===== Footer ===== */}
      <footer className="border-t border-sand-200 bg-white py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-4 md:flex-row md:justify-between">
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
          </p>
        </div>
      </footer>
    </div>
  );
}
