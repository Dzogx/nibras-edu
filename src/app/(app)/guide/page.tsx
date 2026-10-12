import Link from "next/link";
import { BookOpen, CalendarDays, ClipboardList, FileDown, GraduationCap, HelpCircle, Printer, Sparkles, Sunrise } from "lucide-react";

/* ============================================================
 * دليل الأستاذ السريع — خريطة المنصة بلغة الأستاذ لا المطور
 * ============================================================ */

const SECTIONS: { icon: typeof BookOpen; title: string; body: string; href?: string; hrefLabel?: string }[] = [
  {
    icon: Sunrise,
    title: "1) يومك مع نبراس — ليلةَ وصباحًا",
    body: "ادخل فتستقبلك شاشة الصباح: «أنت هنا في التوزيع السنوي»، «اليوم عندك الأقسام»، ولكل حصة زر واحد: «اضغط هنا لتحصل على ما تحتاجه» — عدّة الحصة (المذكرة اليومية، السبورة، البطاقة، التقويم). بعد الحصة اضغط صوت القسم (مزاج + سطر) ليستقبل نبراس غدك به.",
    href: "/today",
    hrefLabel: "شاشة الصباح",
  },
  {
    icon: Sparkles,
    title: "2) ولّد مذكرتك",
    body: "من «إنشاء مورد» اختر المادة والمستوى والمقطع والوضعية الرسمية؛ المنصة تربط تلقائيًا رتبة الوضعية في التوزيع السنوي وحصة جدولك الأسبوعي، ثم تولّد مذكرة بمعيار المفتش: كفاءتان، وضعيتان متميزتان، جدول منهجي، أهداف مصنفة، سير حصة بتوقيت وأدوار، ومنتوج كتابي كامل للكراس.",
    href: "/generate",
    hrefLabel: "افتح المعالج",
  },
  {
    icon: Printer,
    title: "3) اطبع نسختك الصحيحة",
    body: "لكل درس نسختان: «المذكرة اليومية» صفحة A4 واحدة إلى صفحتين تُستعمل في القسم وتُسلَّم، و«الملف التحضيري» بطاقات ملونة مرجعٌ لك في البيت. المفتاح أعلى صفحة الطباعة.",
    href: "/lessons",
    hrefLabel: "دروسي ← طباعة",
  },
  {
    icon: ClipboardList,
    title: "4) صحّح وشخّص وعالج",
    body: "مساعد التصحيح يستخرج المعايير الأربعة الرسمية من أوراقك؛ تحليلات الفصل تري أضعف معيار؛ ومن زر المعالجة تولد مذكرة علاجية تستهدف التعثر نفسه، ثم تربط الحصة القادمة بما عولج — حلقة مغلقة لا تنقطع.",
    href: "/correct",
    hrefLabel: "مساعد التصحيح",
  },
  {
    icon: CalendarDays,
    title: "5) جدولك وتوزيعك السنوي",
    body: "الصق جدولك الورقي سطرًا لكل حصة؛ المنصة تفهم ترميزك (4م3) وقاعاتك وأجراس الاستراحة. وفي «ميزان التقدم» ترى كل وضعية رسمية: ✓ محضّرة (برابط مذكرتها) أو ○ بانتظار تحضيرها بنقرة واحدة معبأة مسبقًا، مع خانة حصتك من الجدول.",
    href: "/pace",
    hrefLabel: "ميزان التقدم",
  },
  {
    icon: FileDown,
    title: "6) صدّر واحفظ",
    body: "كل وثيقة تُصدَّر DOCX رسمي أو PDF من متصفحك؛ ونسخة احتياطية كاملة لمنصتك بضغطة في «نسخ احتياطي» تستعيدها متى شئت.",
    href: "/backup",
    hrefLabel: "نسخ احتياطي",
  },
  {
    icon: GraduationCap,
    title: "7) لشهادة التعليم المتوسط",
    body: "مذكرات 4AM تحمل تلقائيًا «تركيز BEM»: منهجية الإجابة عن سؤال المادة (تحليل وثيقة/مبيان/نص مدني) مضبوطة بزمن امتحان، وتقويمًا ختاميًا بمواصفات الشهادة.",
    href: "/bem",
    hrefLabel: "ركن BEM",
  },
  {
    icon: HelpCircle,
    title: "8) ملاحظتك مسموعة",
    body: "زر «رأيك» أسفل الشاشة يبلغ ملاحظتك لفريق الصيانة مباشرة؛ وكل ما تكتبه يُقرأ قبل أي إصلاح.",
  },
];

export const metadata = { title: "دليل الأستاذ السريع" };

export default function GuidePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <h1 className="flex items-center gap-2 text-xl font-black text-ink-900">
          <BookOpen className="size-6 text-brand-700" aria-hidden />
          دليل الأستاذ السريع
        </h1>
        <p className="mt-1 text-[12px] font-bold text-brand-700">
        </p>
        <p className="mt-1 text-sm text-ink-600">
          ثماني محطات تختصر المنصة كلها: من توليد المذكرة إلى النسخة الاحتياطية — بلغة القسم لا بلغة المطورين.
        </p>
      </div>
      {SECTIONS.map((s, i) => (
        <section key={i} className="rounded-2xl border border-sand-200 bg-white p-4 shadow-soft">
          <h2 className="flex items-center gap-2 text-sm font-black text-ink-900">
            <s.icon className="size-5 text-brand-700" aria-hidden />
            {s.title}
          </h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-700">{s.body}</p>
          {s.href && (
            <Link href={s.href} className="mt-2 inline-block text-xs font-black text-brand-700 underline">
              {s.hrefLabel} ←
            </Link>
          )}
        </section>
      ))}
    </div>
  );
}
