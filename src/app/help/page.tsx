import Link from "next/link";
import type { Metadata } from "next";
import {
  BookOpen,
  FileQuestion,
  GitBranch,
  Lightbulb,
  Printer,
  Rocket,
  Sparkles,
  Upload,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "دليل المعلم",
  description: "كيف تستعمل منصة نبراس خطوة بخطوة — من أول درس إلى الطباعة",
};

const steps = [
  {
    icon: Rocket,
    title: "1. أنشئ حزمتك الأولى",
    text: "من «إنشاء مورد» اختر «توليد سريع» واكتب 3 حقول فقط (المستوى، المادة، عنوان الدرس) ثم اضغط «اقترح الباقي» — سترى اقتراحًا كاملًا للأهداف والكفاءة والاستراتيجية. عدّل ما تشاء ثم «ولّد الحزمة التعليمية».",
  },
  {
    icon: FileQuestion,
    title: "2. راقب مراحل التوليد",
    text: "خلال التوليد ترى المراحل تتقدم أمامك: تحليل الدرس ← بناء الأهداف ← اختيار الاستراتيجية ← المذكرة ← الأنشطة ← البطاقة ← الخريطة ← التقويم ← الشبكة. كل مورد يُحفظ لحظة اكتماله.",
  },
  {
    icon: Wrench,
    title: "3. عدّل بحرية",
    text: "كل ناتج قابل للتحرير الكامل: غيّر العناوين والأزمنة والأسئلة، أضف أو احذف مراحل، أعد ترتيبها بالأسهم. كل حفظ يُنشئ إصدارًا جديدًا مع إمكانية استرجاع أي نسخة سابقة من «تاريخ النسخ».",
  },
  {
    icon: Printer,
    title: "4. صدّر واطبع",
    text: "لكل مورد زران: PDF/طباعة (يفتح نسخة A4 نظيفة — من نافذة الطباعة اختر «حفظ كـ PDF») وDOCX (ملف Word عربي قابل للتحرير). الخرائط الذهنية تصدَّر PNG إضافيًا.",
  },
];

const resources = [
  { name: "مذكرة الدرس", text: "التخطيط الكامل: كفاءة، أهداف ببلوم، مكتسبات قبلية، وسائل، وسير حصة بأدوار وأزمنة وتقويم." },
  { name: "بطاقة التعلم النشط", text: "وثيقة جاهزة للتوزيع لكل استراتيجية (تعاوني، جيكسو، فكّر-زاوج-شارك…): التعليمات والخطوات والأسئلة المحفزة." },
  { name: "الخريطة الذهنية", text: "تفاعلية: اسحب العقد، انقر مرتين للتعديل، أضف فروعًا، أعد الترتيب التلقائي، وصدّرها صورة PNG." },
  { name: "الأنشطة", text: "أنشطة متنوعة (فردي/ثنائي/جماعي، وضعية مشكلة، دراسة وثيقة…) بصعوبة وأزمنة قابلة للتعديل." },
  { name: "التقويم التكويني", text: "أسئلة مرحلية مباشرة وفهم وتطبيق وتحليل واستنتاج مع مفتاح التصحيح." },
  { name: "الاختبار", text: "8 أنواع أسئلة (اختيار متعدد، صح/خطأ، مطابقة، ترتيب، ملء فراغ…) بنقاط مضبوطة ووضعية إدماجية." },
  { name: "شبكة التقييم", text: "معايير بمستويات أداء أربعة (ممتاز ← يحتاج تحسينًا) مع أوزان — جاهزة للطبع." },
];

const faqs = [
  {
    q: "ما هو «المؤشر التربوي»؟",
    a: "فحص آلي مستقل لجودة المذكرة: توازن الأهداف، تطابق الأزمنة مع مدة الحصة، وجود التقويم، ارتباط الأنشطة بالأهداف… يظهر كدرجة من 100 مع نقاط قوة واقتراحات تحسين. عدّل المذكرة وسترتفع الدرجة.",
  },
  {
    q: "كيف أضيف مناهج بلادي الرسمية؟",
    a: "من صفحة «المناهج»: ارفع وثيقة المنهاج (PDF/Word/TXT) — تُستخرج الوحدات تلقائيًا للمراجعة ثم الاستيراد، أو الصق جدول CSV من Excel. الوحدات المستوردة تظهر فورًا في معالج التوليد.",
  },
  {
    q: "هل يمكنني رفع الكتاب المدرسي ليبنى عليه الدرس؟",
    a: "نعم — في أول مرحلة من المعالج ارفع «وثيقة مرجعية» (فقرة أو فصل من الكتاب). يُوظَّف محتواها في بناء الأهداف والمذكرة والأسئلة عند تشغيل مزود ذكاء اصطناعي حقيقي.",
  },
  {
    q: "أين تُحفظ موارد؟ وهل يراها غيري؟",
    a: "كل موارده في «مكتبتك» محمية بحماية صارمة — لا يستطيع أي حساب آخر الوصول إليها. تسجيل الخروج لا يحذف شيئًا.",
  },
  {
    q: "كيف أطبع بصيغة PDF؟",
    a: "اضغط «PDF / طباعة» ثم في نافذة الطباعة اختر الوجهة «حفظ كـ PDF». التصميم مهيأ لـ A4 باتجاه عربي صحيح، ومفتاح تصحيح الاختبار يُطبع في صفحة مستقلة.",
  },
  {
    q: "ما معنى شارة «وضع تجريبي» على الموارد؟",
    a: "تعني أن المحتوى مولَّد بمحرك القوالب المحلي (بدون مزود ذكاء اصطناعي مفعل). البنية سليمة لكن المحتوى عام — راجعه وعدّله، أو فعّل مزودًا حقيقيًا من إعدادات الخادم لجودة أعلى.",
  },
];

export default function HelpPage() {
  return (
    <div className="min-h-screen bg-sand-50">
      <header className="border-b border-sand-200 bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 text-sm font-black text-ink-900">
            <span className="flex size-9 items-center justify-center rounded-xl bg-brand-700 text-white">
              <Sparkles className="size-5" aria-hidden />
            </span>
            {siteConfig.nameAr}
          </Link>
          <div className="flex gap-2">
            <Link href="/login">
              <Button variant="ghost" size="sm">تسجيل الدخول</Button>
            </Link>
            <Link href="/dashboard">
              <Button size="sm">لوحة التحكم</Button>
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-4xl space-y-8 px-4 py-10">
        <div className="text-center">
          <Badge className="mb-3 px-3 py-1">دليل الاستخدام</Badge>
          <h1 className="text-3xl font-black text-ink-900 md:text-4xl">
            كيف تستعمل نبراس؟
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-ink-500">
            أربع خطوات تفصلك عن أول حزمة تعليمية كاملة — ثم تصبح كل حصة مسألة دقائق.
          </p>
        </div>

        {/* الخطوات */}
        <div className="grid gap-4 sm:grid-cols-2">
          {steps.map((step) => (
            <Card key={step.title}>
              <CardContent className="p-5">
                <span className="flex size-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <step.icon className="size-5" aria-hidden />
                </span>
                <h2 className="mt-3 text-base font-black text-ink-900">{step.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-500">{step.text}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* استراتيجيات التعلم النشط */}
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-xl font-black text-ink-900">
            <Lightbulb className="size-6 text-brand-700" aria-hidden />
            استراتيجيات التعلم النشط
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="p-5">
                <p className="text-sm font-black text-ink-900">🎯 ترشيح تلقائي لكل وضعية</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-500">
                  عند اختيار الوضعية (من المخطط الرسمي) يكتشف المحرك نوعها (معرفية، منهجية، قيمية، إدماج كلي)
                  ويرشّح أفضل 3 استراتيجيات مرتبة بدرجة ملاءمة مئوية — مع تعليل تربوي لكل ترشيح.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="text-sm font-black text-ink-900">🎓 الأدوار في المذكرة</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-500">
                  الاستراتيجية المختارة تُدمج كاملة في مذكرة الدرس: دور الأستاذ، دور المتعلم، خطوات التنفيذ
                  والتقنيات — ويُجسَّد الدوران في كل مرحلة من مراحل سير الحصة، وفي الطباعة وملفات Word.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="text-sm font-black text-ink-900">📚 مرجع كامل (13 استراتيجية)</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-500">
                  من القائمة الجانبية افتح «استراتيجيات النشط»: مرجع قابل للتصفح حسب المادة ونوع الوضعية،
                  بأمثلة تطبيقية من المخطط السنوي، وأداة «ما الاستراتيجية المناسبة لوضعيتي؟».
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* الموارد السبعة */}
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-xl font-black text-ink-900">
            <BookOpen className="size-6 text-brand-700" aria-hidden />
            ماذا تولّد لك المنصة؟
          </h2>
          <Card>
            <CardContent className="divide-y divide-sand-200 p-0">
              {resources.map((r) => (
                <div key={r.name} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-baseline sm:gap-4">
                  <p className="w-40 shrink-0 text-sm font-black text-brand-800">{r.name}</p>
                  <p className="text-sm leading-relaxed text-ink-500">{r.text}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </section>

        {/* نصيحة الوثيقة المرجعية */}
        <Card className="border-brand-200 bg-brand-50/60">
          <CardContent className="flex items-start gap-3 p-5">
            <Upload className="size-6 shrink-0 text-brand-700" aria-hidden />
            <div>
              <p className="text-sm font-black text-brand-900">نصيحة المحترفين: ارفع الوثيقة المرجعية</p>
              <p className="mt-1 text-sm leading-relaxed text-brand-800/80">
                عند إنشاء الدرس، يمكنك رفع فقرة أو فصل من الكتاب المدرسي أو وثيقة رسمية —
                فيبني المحرك المذكرة والأسئلة على محتواها الحقيقي بدل الاكتفاء بالعنوان العام.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* أسئلة شائعة */}
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-xl font-black text-ink-900">
            <Lightbulb className="size-6 text-amber-500" aria-hidden />
            أسئلة شائعة
          </h2>
          <div className="space-y-3">
            {faqs.map((faq) => (
              <details key={faq.q} className="group rounded-2xl border border-sand-200 bg-white p-4 shadow-soft">
                <summary className="cursor-pointer list-none text-sm font-black text-ink-900 marker:hidden">
                  <span className="me-2 text-brand-700 group-open:rotate-90 inline-block transition-transform">‹</span>
                  {faq.q}
                </summary>
                <p className="mt-3 border-t border-sand-100 pt-3 text-sm leading-relaxed text-ink-500">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* الخريطة والطباعة */}
        <Card>
          <CardContent className="flex items-start gap-3 p-5">
            <GitBranch className="size-6 shrink-0 text-brand-700" aria-hidden />
            <p className="text-sm leading-relaxed text-ink-500">
              <strong className="text-ink-900">تثبيت التطبيق على هاتفك:</strong> افتح نبراس في متصفح الهاتف ثم
              اختر «إضافة إلى الشاشة الرئيسية» من قائمة المتصفح — سيعمل كتطبيق مستقل بأيقونة نبراس.
            </p>
          </CardContent>
        </Card>

        <div className="pt-4 text-center">
          <Link href="/generate">
            <Button size="lg">
              <Sparkles className="size-4" aria-hidden />
              ابدأ أول حزمة تعليمية الآن
            </Button>
          </Link>
        </div>
      </main>
    </div>
  );
}
