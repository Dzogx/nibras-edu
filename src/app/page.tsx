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
import {
  FeaturesTabs,
  HeroQuickFilter,
  SubjectExamples,
} from "@/components/landing/interactive";
import { TryNowSection } from "@/components/landing/try-now";
import { siteConfig } from "@/config/site";
import { getSessionUser } from "@/lib/auth/session";

/** زخرفة تحت عناوين الأقسام — النجمة الثمانية بين خطين متدرجين */
function OrnamentDivider() {
  return (
    <div className="mx-auto mt-4 flex max-w-xs items-center gap-3" aria-hidden="true">
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-brand-400" />
      <svg viewBox="0 0 26 26" className="size-3.5">
        <g fill="#0d9488">
          <rect x="5.5" y="5.5" width="15" height="15" />
          <rect x="5.5" y="5.5" width="15" height="15" transform="rotate(45 13 13)" />
        </g>
      </svg>
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-amber-400" />
    </div>
  );
}

export default async function LandingPage() {
  const user = await getSessionUser().catch(() => null);

  return (
    <div className="min-h-screen">
      {/* الشبكة الكنتورية الصحراوية — خلفية الهوية (5-8%) */}
      <svg className="topo-mesh" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g className="topo-a" fill="none" stroke="#0D9488" strokeWidth="1.6">
          <path opacity="0.08" d="M 1090 140 C 1170 60, 1340 70, 1390 170 C 1430 250, 1360 340, 1240 335 C 1110 330, 1040 240, 1090 140 Z" />
          <path opacity="0.07" d="M 1130 155 C 1190 95, 1330 100, 1365 175 C 1395 240, 1340 305, 1245 300 C 1140 295, 1090 225, 1130 155 Z" />
          <path opacity="0.06" d="M 1170 170 C 1215 125, 1320 128, 1345 182 C 1366 228, 1325 275, 1250 272 C 1170 268, 1135 220, 1170 170 Z" />
          <path opacity="0.06" d="M -40 90 Q 280 20, 640 80 T 1320 60 T 1500 90" />
          <path opacity="0.05" d="M -40 130 Q 300 60, 660 118 T 1340 100 T 1500 128" />
          <path opacity="0.07" d="M 60 640 C 140 560, 320 570, 370 680 C 412 772, 330 850, 210 842 C 90 834, 5 740, 60 640 Z" />
          <path opacity="0.06" d="M 105 660 C 165 600, 305 608, 340 686 C 370 752, 308 812, 215 806 C 120 800, 60 725, 105 660 Z" />
          <path opacity="0.05" d="M 150 682 C 192 640, 282 646, 305 696 C 325 740, 282 780, 215 776 C 148 772, 112 722, 150 682 Z" />
        </g>
        <g className="topo-b" fill="none" stroke="#F59E0B" strokeWidth="1.4">
          <path opacity="0.055" d="M 620 420 C 700 360, 850 370, 900 450 C 945 520, 880 590, 770 585 C 655 580, 565 495, 620 420 Z" />
          <path opacity="0.045" d="M 665 440 C 722 392, 838 400, 872 462 C 900 515, 852 565, 772 560 C 688 556, 622 492, 665 440 Z" />
          <path opacity="0.05" d="M 760 860 Q 1000 800, 1240 850 T 1500 830" />
        </g>
      </svg>
      {/* ===== Header ===== */}
      <header className="sticky top-0 z-40 border-b border-sand-200 bg-sand-50/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-700 shadow-soft" aria-hidden>
              <svg viewBox="0 0 32 32" className="size-6" role="img">
                <path d="M 8.5 12.5 C 8.5 21.5, 11 26, 15.5 26 C 20 26, 23 21.5, 23 12.5 L 23 28.5"
                      fill="none" stroke="#f5f2ea" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>
                <polygon points="10.8,7.1 14.2,7.1 15.75,3.0" fill="#b45309"/>
                <polygon points="14.2,7.1 17.3,7.1 15.75,3.0" fill="#d97706"/>
                <polygon points="17.3,7.1 20.7,7.1 15.75,3.0" fill="#f59e0b"/>
                <polygon points="14.2,7.1 17.3,7.1 18.9,9.6 12.6,9.6" fill="#d97706"/>
                <polygon points="10.8,7.1 14.2,7.1 12.6,9.6" fill="#b45309"/>
                <polygon points="17.3,7.1 20.7,7.1 18.9,9.6" fill="#f59e0b"/>
              </svg>
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-lg font-black text-ink-900">{siteConfig.nameAr}</span>
              <span className="text-[10px] font-bold tracking-wide text-brand-700">
                {siteConfig.name}
              </span>
            </span>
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
        {/* ===== Hero ===== */}
        <section className="relative overflow-hidden">
          {/* إضاءات محيطة: فيروزية خلف العنوان وكهرمانية خلف البطاقة */}
          <div className="glow glow-teal" style={{ width: 520, height: 520, top: -120, right: -80 }} aria-hidden />
          <div className="glow glow-amber" style={{ width: 460, height: 460, top: 120, left: -120 }} aria-hidden />
          <div
            className="pointer-events-none absolute -top-32 start-1/2 size-[560px] -translate-x-1/2 rounded-full bg-brand-100/60 blur-3xl"
            aria-hidden
          />
          <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-2 md:items-center md:py-24">
            <div className="flex flex-col items-start gap-6">
              <Badge tone="amber" className="px-3 py-1 text-xs">
                <Sparkles className="size-3.5" aria-hidden />
                لأستاذ الاجتماعيات — التعليم المتوسط — الجزائر 🇩🇿
              </Badge>
              <h1 className="text-4xl font-black leading-[1.2] text-ink-900 md:text-5xl">
                وضعية تعليمية واحدة…
                <span className="mt-1 block bg-gradient-to-l from-brand-500 to-amber-500 bg-clip-text text-transparent">
                  حزمة اجتماعيات كاملة
                </span>
              </h1>
              <p className="max-w-lg text-base leading-relaxed text-ink-500 md:text-lg">
                حوِّل <strong className="text-ink-900">وضعيتك التعليمية</strong> في التاريخ أو الجغرافيا أو التربية المدنية إلى
                <strong className="text-ink-900"> مذكرة بالسندات</strong> و
                <strong className="text-ink-900"> اختبارات بالوثائق</strong> و
                <strong className="text-ink-900"> وضعية إدماج كلي</strong> و
                <strong className="text-ink-900"> شبكات تقييم بالمعايير</strong> — وفق
                <strong className="text-ink-900"> المقاطع الرسمية</strong> للمخططات السنوية 2022.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Link href={user ? "/generate" : "/register"}>
                  <Button size="lg" className="btn-shimmer">
                    <Sparkles className="size-4" aria-hidden />
                    ابدأ مجانًا
                  </Button>
                </Link>
                <a href="#how">
                  <Button size="lg" variant="outline">
                    شاهد كيف تعمل
                  </Button>
                </a>
              </div>
              {/* مصفاة سريعة — انطباع تفاعلي فوري قبل الدخول */}
              <HeroQuickFilter authenticated={Boolean(user)} />

              <dl className="mt-2 flex flex-wrap gap-6 text-sm">
                <div className="flex items-center gap-2">
                  <Layers className="size-5 text-brand-700" aria-hidden />
                  <span className="font-bold text-ink-900">13 موردًا</span>
                  <span className="text-ink-500">لكل درس</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-5 text-brand-700" aria-hidden />
                  <span className="font-bold text-ink-900">تحقق تربوي</span>
                  <span className="text-ink-500">لكل ناتج</span>
                </div>
              </dl>
            </div>

            {/* بطاقة معاينة */}
            <div className="relative">
              <div className="glow glow-teal" style={{ width: 380, height: 380, bottom: -60, right: -40 }} aria-hidden />
              <div className="rotate-[-1deg]">
                <div className="polish-card glass idle-float rounded-2xl p-6 shadow-[0_24px_60px_-24px_rgba(13,148,136,.35)]">
                  <div className="mb-4 flex items-center justify-between">
                    <Badge>مذكرة درس</Badge>
                    <span className="text-xs font-bold text-ink-500">السنة 2 متوسط — التاريخ — المقطع الأول</span>
                  </div>
                  <h3 className="text-xl font-black text-ink-900">قراءة وثيقة تاريخية</h3>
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
                  <div className="mt-4 flex items-center justify-between rounded-xl border border-amber-200/60 bg-amber-50/70 p-3">
                    <span className="text-xs font-bold text-amber-800">المؤشر التربوي</span>
                    <span className="bg-gradient-to-l from-brand-600 to-amber-500 bg-clip-text text-lg font-black text-transparent">87/100</span>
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
            <path d="M0,38 C240,6 480,62 720,38 C960,14 1200,56 1440,26" fill="none" stroke="#0D9488" strokeWidth="1.5" strokeDasharray="7 6" opacity="0.25" />
          </svg>
        </div>

        {/* ===== How it works ===== */}
        <section id="how" className="relative overflow-hidden bg-white py-16">
          <div className="glow glow-amber" style={{ width: 420, height: 420, top: 20, left: "8%" }} aria-hidden />
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-center text-3xl font-black text-ink-900">كيف تعمل <span className="bg-gradient-to-l from-brand-500 to-amber-500 bg-clip-text text-transparent">المنصة؟</span></h2>
            <OrnamentDivider />
            <p className="mx-auto mt-3 max-w-2xl text-center text-ink-500">
              ثلاث خطوات فقط بين وضعيتك التعليمية وحزمة جاهزة للطباعة — بمقاطع الاجتماعيات الرسمية
            </p>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {[
                {
                  step: "1",
                  icon: PenTool,
                  title: "أدخل معلومات درسك",
                  text: "المستوى، المادة، الوحدة، عنوان الدرس والمدة — أو اكتفِ بثلاثة حقول في التوليد السريع واطلب من المحرك اقتراح الباقي.",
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
                  title: "عدّل، صدّر، واطبع",
                  text: "كل ناتج قابل للتعديل بالكامل والتصدير إلى PDF وDOCX، ويُحفظ في مكتبتك مع تاريخ نسخ يمكنك استرجاعه.",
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
            <path d="M0,26 C240,-6 480,58 720,34 C960,10 1200,52 1440,22" fill="none" stroke="#F59E0B" strokeWidth="1.5" strokeDasharray="7 6" opacity="0.28" />
          </svg>
        </div>

        {/* ===== Features ===== */}
        <section id="features" className="relative overflow-hidden py-16">
          <div className="glow glow-teal" style={{ width: 460, height: 460, top: "30%", right: -140 }} aria-hidden />
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-center text-3xl font-black text-ink-900">أهم <span className="bg-gradient-to-l from-brand-500 to-amber-500 bg-clip-text text-transparent">الميزات</span></h2>
            <OrnamentDivider />
            <p className="mx-auto mt-3 max-w-2xl text-center text-ink-500">
              ثلاث عائلات أدوات تخدم رحلتك كاملة: من التحضير البيداغوجي إلى سندات القسم ثم الوثيقة المطبوعة
            </p>
            <FeaturesTabs />
          </div>
        </section>

        {/* فاصل متموج: الميزات ← الأمثلة */}
        <div className="divider-wave" aria-hidden="true">
          <svg viewBox="0 0 1440 64" preserveAspectRatio="none">
            <path d="M0,40 C260,8 520,64 760,36 C1000,8 1240,56 1440,24 L1440,64 L0,64 Z" fill="var(--nb-section)" />
            <path d="M0,40 C260,8 520,64 760,36 C1000,8 1240,56 1440,24" fill="none" stroke="#0D9488" strokeWidth="1.5" strokeDasharray="7 6" opacity="0.22" />
          </svg>
        </div>

        {/* ===== Examples ===== */}
        <section id="examples" className="relative overflow-hidden bg-white py-16">
          <div className="glow glow-amber" style={{ width: 440, height: 440, bottom: 0, right: "10%" }} aria-hidden />
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-center text-3xl font-black text-ink-900">أمثلة من <span className="bg-gradient-to-l from-brand-500 to-amber-500 bg-clip-text text-transparent">النواتج</span></h2>
            <OrnamentDivider />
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
            <path d="M0,26 C260,-6 520,58 760,34 C1000,10 1240,52 1440,22" fill="none" stroke="#F59E0B" strokeWidth="1.5" strokeDasharray="7 6" opacity="0.26" />
          </svg>
        </div>

        {/* ===== جرّب الآن — بلا حساب ===== */}
        <TryNowSection />

        {/* ===== CTA ===== */}
        <section className="relative overflow-hidden py-16">
          <div className="glow glow-teal" style={{ width: 500, height: 500, top: -60, left: "30%" }} aria-hidden />
          <div className="mx-auto max-w-4xl px-4">
            <div className="rounded-3xl bg-gradient-to-l from-brand-800 to-brand-600 p-10 text-center text-white shadow-soft">
              <h2 className="text-3xl font-black">جاهز لإعداد <span className="bg-gradient-to-l from-amber-300 to-amber-500 bg-clip-text text-transparent">وضعيتك القادمة؟</span></h2>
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
            <span className="flex size-9 items-center justify-center rounded-xl bg-brand-700 shadow-soft" aria-hidden>
              <svg viewBox="0 0 32 32" className="size-5" role="img">
                <path d="M 8.5 12.5 C 8.5 21.5, 11 26, 15.5 26 C 20 26, 23 21.5, 23 12.5 L 23 28.5"
                      fill="none" stroke="#f5f2ea" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>
                <polygon points="10.8,7.1 14.2,7.1 15.75,3.0" fill="#b45309"/>
                <polygon points="14.2,7.1 17.3,7.1 15.75,3.0" fill="#d97706"/>
                <polygon points="17.3,7.1 20.7,7.1 15.75,3.0" fill="#f59e0b"/>
                <polygon points="14.2,7.1 17.3,7.1 18.9,9.6 12.6,9.6" fill="#d97706"/>
                <polygon points="10.8,7.1 14.2,7.1 12.6,9.6" fill="#b45309"/>
                <polygon points="17.3,7.1 20.7,7.1 18.9,9.6" fill="#f59e0b"/>
              </svg>
            </span>
            <div className="leading-tight">
              <p className="font-black text-ink-900">{siteConfig.nameAr}</p>
              <p className="text-xs text-ink-500">{siteConfig.tagline}</p>
            </div>
          </div>
          <nav className="flex flex-wrap items-center justify-center gap-5 text-sm font-semibold text-ink-500" aria-label="روابط التذييل">
            <a href="#features" className="hover:text-brand-700">الميزات</a>
            <a href="#how" className="hover:text-brand-700">كيف تعمل</a>
            <Link href="/help" className="hover:text-brand-700">دليل الاستخدام</Link>
            <Link href="/login" className="hover:text-brand-700">تسجيل الدخول</Link>
            <Link href="/register" className="hover:text-brand-700">إنشاء حساب</Link>
          </nav>
          <p className="text-xs text-ink-500">
            © {new Date().getFullYear()} {siteConfig.name} — صُنع بشغف للمعلمين
          </p>
        </div>
      </footer>
    </div>
  );
}
