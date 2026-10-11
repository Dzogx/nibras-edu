import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { PhaseTimeline } from "@/components/lesson/phase-timeline";
import { openingHook } from "@/lib/hook-line";
import { getRepository } from "@/lib/data";
import { lessonPlanContentSchema } from "@/schemas/lesson";
import { activeCardContentSchema } from "@/schemas/active-learning";

/* ============================================================
 * وضع السبورة — لحظة أثناء الحصة (قرار الأستاذ 2026-10-10)
 * ------------------------------------------------------------
 * شاشة عرض للقسم: خطوط ضخمة، تباين عالٍ، بلا قوائم ولا أزرار سوى الخروج. ثلاث لوحات: الوضعية ← مهام المتعلمين ← أسئلة
 * التفكير. تُفتح من شاشة الصباح بنقرة واحدة وتُترك مفتوحة
 * على المشروع طوال الحصة.
 * ============================================================ */

export const dynamic = "force-dynamic";

export const metadata = { title: "السبورة — نبراس" };

export default async function BoardPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");
  const { id } = await params;
  const repo = await getRepository();
  const lesson = await repo.getLesson(user.id, id).catch(() => null);
  if (!lesson) redirect("/today");
  const resources = await repo.listResources(user.id, { lessonId: id }).catch(() => []);
  const planRes = resources.find((r) => r.type === "lesson_plan");
  const cardRes = resources.find((r) => r.type === "active_card");
  const plan = planRes ? lessonPlanContentSchema.safeParse(planRes.content) : null;
  const card = cardRes ? activeCardContentSchema.safeParse(cardRes.content) : null;
  const meta = (lesson.meta ?? {}) as Record<string, unknown>;

  const planData = plan?.success ? plan.data : null;
  const hook = planData ? openingHook(planData) : "";
  const situation =
    String(planData?.segmentLaunchSituation ?? "") ||
    String((planData as { dailyMemo?: { entrySituation?: string } } | null)?.dailyMemo?.entrySituation ?? "") ||
    "";
  const cardData = card?.success ? card.data : null;
  const missions = (cardData?.learnerInstructions?.length
    ? cardData.learnerInstructions
    : (planData?.phases ?? []).map((ph) => String(ph.learnerRole ?? "").trim()).filter(Boolean)) as string[];
  const questions = (cardData?.promptingQuestions ?? []).slice(0, 3);
  const placement = (meta.placement ?? {}) as Record<string, string>;

  const chip = "rounded-xl border-2 border-ink-900 bg-white px-4 py-1.5 text-lg font-black text-ink-900";

  return (
    <div dir="rtl" className="min-h-screen bg-white text-ink-900" style={{ fontFamily: "Cairo, system-ui, sans-serif" }}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b-4 border-ink-900 px-6 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className={chip}>{String(meta.level ?? "")}</span>
          <span className={chip}>{String(meta.subject ?? "")}</span>
          {placement.section ? <span className={chip}>قسم {placement.section}</span> : null}
          {placement.startTime ? <span className={chip} dir="ltr">{placement.startTime}</span> : null}
        </div>
        <Link href="/today" className="min-h-11 rounded-xl bg-ink-900 px-5 py-2 text-lg font-bold text-white">
          ✕ خروج
        </Link>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col gap-10 px-6 py-10">
        <section id="sit">
          <p className="text-xl font-black text-brand-700">🧩 وضعية اليوم</p>
          <h1 className="mt-3 text-3xl font-black leading-snug sm:text-4xl sm:leading-snug">
            {situation || String(meta.title ?? "")}
          </h1>
          {hook ? <p className="mt-3 rounded-2xl border-4 border-gold-400 bg-gold-50 px-5 py-3 text-2xl font-black text-gold-900">«{hook}»</p> : null}
          {planData ? (
            <div className="mt-4">
              <PhaseTimeline phases={(planData.phases ?? []).map((ph) => ({ title: String(ph.title ?? ""), durationMin: Number(ph.durationMin ?? 0) }))} height={40} />
            </div>
          ) : null}
          <p className="mt-4 text-2xl font-bold text-ink-700">درسنا: {String(meta.title ?? "")}</p>
        </section>

        {missions.length > 0 && (
          <section id="missions">
            <p className="text-xl font-black text-brand-700">🎯 مهامكم</p>
            <ol className="mt-4 space-y-4">
              {missions.slice(0, 5).map((m, i) => (
                <li key={i} className="flex gap-4 text-2xl font-bold leading-relaxed sm:text-3xl">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xl font-black text-white">
                    {i + 1}
                  </span>
                  <span>{m}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {questions.length > 0 && (
          <section id="questions">
            <p className="text-xl font-black text-brand-700">💬 أسئلة تُفجّر التفكير</p>
            <div className="mt-4 flex flex-col gap-4">
              {questions.map((q, i) => (
                <p key={i} className="rounded-2xl border-4 border-ink-900 bg-sand-50 px-6 py-4 text-2xl font-black leading-relaxed">
                  {q}
                </p>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="px-6 pb-6 text-center text-sm font-bold text-ink-500">نبراس</footer>
    </div>
  );
}
