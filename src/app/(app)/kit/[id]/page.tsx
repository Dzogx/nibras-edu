import Link from "next/link";
import { redirect } from "next/navigation";
import { Printer, ClipboardList, Puzzle, FileQuestion } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { ClassVoiceTap } from "@/components/today/class-voice";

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

  const tiles = [
    plan
      ? {
          icon: Printer,
          title: "المذكرة اليومية — ورقة القسم",
          desc: "صفحة A4 واحدة تطبعها وتأخذها معك",
          href: `/print/lesson_plan/${plan.id}?mode=daily`,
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
          href: `/print/assessment/${assessment.id}`,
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

      <ClassVoiceTap lessonId={lesson.id} meta={meta} />

      <p className="text-center text-xs text-ink-500">
        <Link href="/today" className="font-bold text-brand-700 hover:underline">
          → العودة إلى شاشة الصباح
        </Link>
      </p>
    </div>
  );
}
