import Link from "next/link";
import {
  BookOpen,
  Brain,
  ClipboardCheck,
  FileText,
  GitBranch,
  GraduationCap,
  Layers,
  Lightbulb,
  ListChecks,
  Map,
  PenTool,
  Printer,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  Workflow,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { siteConfig } from "@/config/site";
import { getSessionUser } from "@/lib/auth/session";

const features = [
  {
    icon: FileText,
    title: "مذكرة درس احترافية",
    text: "معلومات عامة، كفاءة، أهداف مرتبطة ببلوم، مكتسبات قبلية، وسائل، وسير حصة كامل بالأدوار والأزمنة.",
  },
  {
    icon: Users,
    title: "بطاقة تعلم نشط",
    text: "بطاقة قابلة للطباعة لكل استراتيجية: تعليمات الأستاذ والمتعلمين، الخطوات، الأسئلة المحفزة والتقويم.",
  },
  {
    icon: GitBranch,
    title: "خريطة ذهنية تفاعلية",
    text: "عقد وعلاقات قابلة للتعديل والسحب والإضافة، مع تصدير PNG وPDF — لا مجرد قائمة نصية.",
  },
  {
    icon: Lightbulb,
    title: "أنشطة صفية متنوعة",
    text: "فردي، ثنائي، جماعي، وضعية مشكلة، دراسة وثيقة… بتحكم كامل في الصعوبة والزمن والهدف.",
  },
  {
    icon: ClipboardCheck,
    title: "تقويمات واختبارات",
    text: "أسئلة مباشرة وفهم وتطبيق وتحليل، QCM وصح/خطأ ومطابقة وترتيب وملء فراغ ووضعيات إدماجية.",
  },
  {
    icon: ListChecks,
    title: "شبكات تقييم",
    text: "معايير بمستويات أداء أربعة قابلة للتعديل، مع أوزان وأوصاف إجرائية.",
  },
  {
    icon: PenTool,
    title: "تعديل كامل للنواتج",
    text: "كل مذكرة وبطاقة واختبار قابل للتعديل والترتيب، مع تاريخ نسخ واسترجاع أي إصدار سابق.",
  },
  {
    icon: Printer,
    title: "تصدير PDF وDOCX",
    text: "تصميم A4 جاهز للطباعة باتجاه عربي صحيح، وملفات Word قابلة للتحرير.",
  },
];

export default async function LandingPage() {
  const user = await getSessionUser().catch(() => null);

  return (
    <div className="min-h-screen bg-sand-50">
      {/* ===== Header ===== */}
      <header className="sticky top-0 z-40 border-b border-sand-200 bg-sand-50/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-700 text-white shadow-soft">
              <GraduationCap className="size-6" aria-hidden />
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
                  <Button size="sm">ابدأ مجانًا</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* ===== Hero ===== */}
        <section className="relative overflow-hidden">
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
                <span className="mt-1 block bg-gradient-to-l from-brand-600 to-brand-800 bg-clip-text text-transparent">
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
                  <Button size="lg">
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
              <Card className="rotate-[-1deg] transition-transform hover:rotate-0">
                <CardContent className="p-6">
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
                  <div className="mt-4 flex items-center justify-between rounded-xl bg-brand-50 p-3">
                    <span className="text-xs font-bold text-brand-800">المؤشر التربوي</span>
                    <span className="text-lg font-black text-brand-800">87/100</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* ===== How it works ===== */}
        <section id="how" className="border-y border-sand-200 bg-white py-16">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-center text-3xl font-black text-ink-900">كيف تعمل المنصة؟</h2>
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
                <Card key={item.step} className="relative overflow-hidden">
                  <span className="absolute -top-4 -start-4 flex size-16 items-center justify-center rounded-full bg-brand-50 text-2xl font-black text-brand-300" aria-hidden>
                    {item.step}
                  </span>
                  <CardContent className="relative p-6 pt-8">
                    <item.icon className="size-8 text-brand-700" aria-hidden />
                    <h3 className="mt-3 text-lg font-bold text-ink-900">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-500">{item.text}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* ===== Features ===== */}
        <section id="features" className="py-16">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-center text-3xl font-black text-ink-900">أهم الميزات</h2>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((feature) => (
                <Card key={feature.title} className="transition-all hover:-translate-y-1 hover:border-brand-300">
                  <CardContent className="p-5">
                    <div className="flex size-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                      <feature.icon className="size-5" aria-hidden />
                    </div>
                    <h3 className="mt-3 text-sm font-bold text-ink-900">{feature.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{feature.text}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* ===== Examples ===== */}
        <section id="examples" className="border-y border-sand-200 bg-white py-16">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-center text-3xl font-black text-ink-900">أمثلة من النواتج</h2>
            <p className="mx-auto mt-3 max-w-2xl text-center text-ink-500">
              هكذا تبدو الموارد التي تتسلمها — قابلة للتعديل والتصدير
            </p>
            <div className="mt-10 grid gap-6 lg:grid-cols-2">
              {/* مثال خريطة ذهنية (SVG ثابت) */}
              <Card>
                <CardContent className="p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <Badge tone="violet">
                      <Map className="size-3.5" aria-hidden />
                      خريطة ذهنية تفاعلية
                    </Badge>
                    <span className="text-xs text-ink-500">سحب • تعديل • تصدير PNG</span>
                  </div>
                  <svg viewBox="0 0 480 260" className="w-full" role="img" aria-label="مثال خريطة ذهنية حول الوثيقة التاريخية">
                    <line x1="240" y1="130" x2="110" y2="55" stroke="#d8cfba" strokeWidth="2" />
                    <line x1="240" y1="130" x2="110" y2="205" stroke="#d8cfba" strokeWidth="2" />
                    <line x1="240" y1="130" x2="370" y2="55" stroke="#d8cfba" strokeWidth="2" />
                    <line x1="240" y1="130" x2="370" y2="205" stroke="#d8cfba" strokeWidth="2" />
                    <line x1="110" y1="55" x2="40" y2="20" stroke="#e9e4d8" strokeWidth="1.5" />
                    <line x1="110" y1="55" x2="40" y2="80" stroke="#e9e4d8" strokeWidth="1.5" />
                    <line x1="370" y1="55" x2="440" y2="20" stroke="#e9e4d8" strokeWidth="1.5" />
                    <line x1="370" y1="55" x2="440" y2="80" stroke="#e9e4d8" strokeWidth="1.5" />
                    <line x1="110" y1="205" x2="40" y2="240" stroke="#e9e4d8" strokeWidth="1.5" />
                    <line x1="370" y1="205" x2="440" y2="240" stroke="#e9e4d8" strokeWidth="1.5" />
                    <ellipse cx="240" cy="130" rx="78" ry="26" fill="#0d9488" />
                    <text x="240" y="136" textAnchor="middle" fill="white" fontSize="14" fontWeight="bold">الوثيقة التاريخية</text>
                    <ellipse cx="110" cy="55" rx="55" ry="21" fill="#d97706" />
                    <text x="110" y="60" textAnchor="middle" fill="white" fontSize="11" fontWeight="bold">النقد الخارجي</text>
                    <ellipse cx="370" cy="55" rx="48" ry="21" fill="#7c3aed" />
                    <text x="370" y="60" textAnchor="middle" fill="white" fontSize="11" fontWeight="bold">النقد الداخلي</text>
                    <ellipse cx="110" cy="205" rx="42" ry="21" fill="#dc2626" />
                    <text x="110" y="210" textAnchor="middle" fill="white" fontSize="11" fontWeight="bold">قيمة الوثيقة</text>
                    <ellipse cx="370" cy="205" rx="48" ry="21" fill="#2563eb" />
                    <text x="370" y="210" textAnchor="middle" fill="white" fontSize="11" fontWeight="bold">مصادر الوثيقة</text>
                    <rect x="8" y="10" width="62" height="20" rx="10" fill="#f5f2ea" stroke="#d8cfba" />
                    <text x="39" y="24" textAnchor="middle" fill="#374151" fontSize="10">الشهادات</text>
                    <rect x="8" y="70" width="62" height="20" rx="10" fill="#f5f2ea" stroke="#d8cfba" />
                    <text x="39" y="84" textAnchor="middle" fill="#374151" fontSize="10">السندات</text>
                    <rect x="410" y="10" width="62" height="20" rx="10" fill="#f5f2ea" stroke="#d8cfba" />
                    <text x="441" y="24" textAnchor="middle" fill="#374151" fontSize="10">المصنفات</text>
                    <rect x="410" y="70" width="62" height="20" rx="10" fill="#f5f2ea" stroke="#d8cfba" />
                    <text x="441" y="84" textAnchor="middle" fill="#374151" fontSize="10">المؤلف</text>
                    <rect x="8" y="230" width="62" height="20" rx="10" fill="#f5f2ea" stroke="#d8cfba" />
                    <text x="39" y="244" textAnchor="middle" fill="#374151" fontSize="10">الأصل</text>
                    <rect x="410" y="230" width="62" height="20" rx="10" fill="#f5f2ea" stroke="#d8cfba" />
                    <text x="441" y="244" textAnchor="middle" fill="#374151" fontSize="10">التاريخ</text>
                  </svg>
                </CardContent>
              </Card>

              {/* مثال بطاقة تعلم نشط */}
              <Card>
                <CardContent className="p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <Badge tone="amber">
                      <Users className="size-3.5" aria-hidden />
                      بطاقة تعلم نشط
                    </Badge>
                    <span className="text-xs text-ink-500">قابلة للطباعة A4</span>
                  </div>
                  <h3 className="text-lg font-black text-ink-900">استراتيجية: استثمار الوثيقة</h3>
                  <dl className="mt-4 space-y-2 text-sm">
                    <div className="flex justify-between rounded-xl bg-sand-50 px-3 py-2">
                      <dt className="font-bold text-ink-700">الزمن</dt>
                      <dd className="text-ink-500">22 دقيقة</dd>
                    </div>
                    <div className="flex justify-between rounded-xl bg-sand-50 px-3 py-2">
                      <dt className="font-bold text-ink-700">التجميع</dt>
                      <dd className="text-ink-500">فردي ← ثنائي ← القسم</dd>
                    </div>
                    <div className="rounded-xl bg-sand-50 px-3 py-2">
                      <dt className="font-bold text-ink-700">الخطوات</dt>
                      <dd className="mt-1 text-ink-500">
                        فكّر (4د) ← زاوج (8د) ← شارك (10د)
                      </dd>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2">
                      <dt className="font-bold text-amber-800">سؤال محفّز</dt>
                      <dd className="mt-1 text-amber-900">
                        «ماذا تخبرنا هذه الوثيقة عن الفترة التاريخية المدروسة؟»
                      </dd>
                    </div>
                  </dl>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* ===== CTA ===== */}
        <section className="py-16">
          <div className="mx-auto max-w-4xl px-4">
            <div className="rounded-3xl bg-gradient-to-l from-brand-800 to-brand-600 p-10 text-center text-white shadow-soft">
              <h2 className="text-3xl font-black">جاهز لإعداد وضعيتك القادمة؟</h2>
              <p className="mx-auto mt-3 max-w-xl text-brand-100">
                أنشئ حسابك وولّد أول حزمة لوضعيتك القادمة خلال دقائق — وضعية واحدة تكفي.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link href={user ? "/generate" : "/register"}>
                  <Button size="lg" className="bg-white text-brand-800 hover:bg-brand-50">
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
            <span className="flex size-9 items-center justify-center rounded-xl bg-brand-700 text-white">
              <GraduationCap className="size-5" aria-hidden />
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
