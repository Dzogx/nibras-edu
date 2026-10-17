import Link from "next/link";
import { redirect } from "next/navigation";
import { Printer, ClipboardList, Puzzle, FileQuestion, UserSquare, Columns3, Ticket, Sparkles, Gamepad2 } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { ClassVoiceTap } from "@/components/today/class-voice";
import { lessonPlanContentSchema } from "@/schemas/lesson";
import { openingHook } from "@/lib/hook-line";

/* ============================================================
 * عدّة الحصة — «اضغط هنا لتحصل على ما تحتاجه للحصة»
 * ------------------------------------------------------------
 * صفحة واحدة تجمع كل ما يلزم الأستاذ داخل القسم: المذكرة
 * اليومية للطباعة، السبورة، بطاقة التعلم النشط، التقويم،
 * وصوت القسم بعد الحصة. لا بحث ولا تنقل: العدّة مفتوحة.
 * ============================================================ */

export const dynamic = "force-dynamic";

export const metadata = { title: "عدّة الحصة — نبراس" };

export default async function KitPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");
  const { id } = await params;
  const repo = await getRepository();
  const lesson = await repo.getLesson(user.id, id).catch(() => null);
  if (!lesson) redirect("/today");
  const resources = await repo.listResources(user.id, { lessonId: id }).catch(() => []);
  const meta = (lesson.meta ?? {}) as Record<string, unknown>;
  const placement = (meta.placement ?? {}) as Record<string, unknown>;
  const res = (t: string) => resources.find((r) => r.type === t);
  const plan = res("lesson_plan");
  const card = res("active_card");
  const assessment = res("assessment");

  const planParsed = plan ? lessonPlanContentSchema.safeParse(plan.content) : null;
  const hook = planParsed?.success ? openingHook(planParsed.data) : "";

  const tiles = [
    {
      icon: UserSquare,
      title: "ورقة المتعلم",
      desc: "وضعية مخاطبة، مهام مرقمة، مساحة مسطرة، وتقييم ذاتي",
      href: `/print/lesson_doc/${lesson.id}?doc=learner`,
    },
    {
      icon: Columns3,
      title: "مخطط السبورة",
      desc: "يمين/وسط/يسار — كيف تُقسّم سبورتك قبل الجرس",
      href: `/print/lesson_doc/${lesson.id}?doc=board`,
    },
    ...(card
      ? [
          {
            icon: Gamepad2,
            title: "العبها في القسم",
            desc: "كومة بطاقات مقلوبة، سحب، قلب، مؤقت، وختام بسؤال",
            href: `/play/${card.id}`,
          },
        ]
      : []),
    {
      icon: Ticket,
      title: "بطاقة الخروج",
      desc: "ثلاث دقائق قبل الجرس: تعلمت/لبس عليّ/سؤال لزميلي",
      href: `/print/lesson_doc/${lesson.id}?doc=exit`,
    },
    plan
      ? {
          icon: Printer,
          title: "بطاقة القسم — اليومية",
          desc: "صفحة A4 واحدة تطبعها وتأخذها معك",
          href: `/print/lesson_plan/${plan.id}?mode=daily`,
        }
      : null,
    plan
      ? {
          icon: Printer,
          title: "المذكرة — الورقة الرسمية (نموذج الأستاذ)",
          desc: "ورقة A4 عمودية بهيئة المذكرة الوزارية: بطاقة معلومات، جدول أربعة أعمدة، إدماج جزئي، مصطلحات",
          href: `/print/lesson_plan/${plan.id}?mode=official`,
        }
      : null,
    {
      icon: ClipboardList,
      title: "السبورة",
      desc: "الوضعية والمهام والأسئلة بخطوط ضخمة للقسم",
      href: `/board/${lesson.id}`,
    },
    card
      ? {
          icon: Puzzle,
          title: "بطاقة التعلم النشط",
          desc: "مهام المتعلمين مرتبطة بوضعية درسك",
          href: `/print/active_card/${card.id}`,
        }
      : null,
    assessment
      ? {
          icon: FileQuestion,
          title: "التقويم بالسندات",
          desc: "ورقة التقويم وشبكة التصحيح",
          href: assessment.kind === "exam" || (assessment.content as { kind?: string } | null)?.kind === "exam" ? `/exam-builder/paper/${assessment.id}` : `/print/assessment/${assessment.id}`,
        }
      : null,
  ].filter(Boolean) as { icon: typeof Printer; title: string; desc: string; href: string }[];

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-bold text-brand-700">
          🎒 عدّة الحصة {placement.startTime ? `— ${placement.startTime}` : ""} {placement.section ? `· قسم ${String(placement.section)}` : ""}
        </p>
        <h1 className="mt-1 text-2xl font-black text-ink-900 title-illumined">{String(meta.title ?? lesson.title)}</h1>
        <p className="mt-1 text-sm text-ink-600">
          {String(meta.level ?? "")} · {String(meta.subject ?? "")}
          {placement.segmentTitle ? ` · ${String(placement.segmentTitle)}` : ""}
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {tiles.map((t) => (
          <Link
            key={t.title}
            href={t.href}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex min-h-28 items-center gap-4 rounded-2xl border-2 border-sand-300 bg-white p-5 transition-colors hover:border-brand-500 hover:bg-brand-50"
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white">
              <t.icon className="size-6" aria-hidden />
            </span>
            <span>
              <span className="block text-base font-black text-ink-900 group-hover:text-brand-800">{t.title}</span>
              <span className="mt-0.5 block text-xs text-ink-600">{t.desc}</span>
            </span>
          </Link>
        ))}
      </div>

      {hook ? (
        <div className="rounded-2xl border-2 border-gold-300 bg-gold-50 p-4">
          <p className="flex items-center gap-2 text-sm font-black text-gold-800">
            <Sparkles className="size-4" aria-hidden />
            خطّاف الافتتاح — افتح حصتك بهذا السؤال
          </p>
          <p className="mt-1 text-base font-bold text-ink-800">«{hook}»</p>
          <p className="mt-1 text-[11px] text-ink-500">مقترح من نبراس من تقويم درسك أو مفاهيمه — ليس نصًّا رسميًّا.</p>
        </div>
      ) : null}

      <div id="class-voice" className="scroll-mt-24">
        <ClassVoiceTap lessonId={lesson.id} meta={meta} />
      </div>

      <p className="text-center">
        <Link
          href="/today"
          className="inline-flex min-h-11 items-center rounded-xl border-2 border-sand-300 bg-white px-5 py-2.5 text-sm font-black text-brand-800 transition-colors hover:bg-sand-50"
        >
          → العودة إلى شاشة اليوم
        </Link>
      </p>
    </div>
  );
}
