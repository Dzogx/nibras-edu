import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { lessonPlanContentSchema, type LessonMeta } from "@/schemas/lesson";
import { LearnerSheet } from "@/components/export/learner-sheet";
import { BoardPlan } from "@/components/export/board-plan";
import { ExitTicket } from "@/components/export/exit-ticket";
import { openingHook } from "@/lib/hook-line";

/* ============================================================
 * وثائق القسم الثلاث المولّدة حتميًا من المذكرة (بلا ذكاء):
 *   ?doc=learner → ورقة المتعلم (A4 عمودية)
 *   ?doc=board   → مخطط السبورة (A4 أفقية)
 *   ?doc=exit    → بطاقة الخروج (قسيمتان في الصفحة)
 * ============================================================ */

export const dynamic = "force-dynamic";

export const metadata = { title: "وثائق القسم — نبراس" };

export default async function LessonDocPage({
  params,
  searchParams,
}: {
  params: Promise<{ lessonId: string }>;
  searchParams: Promise<{ doc?: string }>;
}) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");
  const { lessonId } = await params;
  const { doc } = await searchParams;
  const repo = await getRepository();
  const lesson = await repo.getLesson(user.id, lessonId).catch(() => null);
  if (!lesson) redirect("/today");
  const resources = await repo.listResources(user.id, { lessonId }).catch(() => []);
  const planRes = resources.find((r) => r.type === "lesson_plan");
  const parsed = planRes ? lessonPlanContentSchema.safeParse(planRes.content) : null;
  if (!parsed || !parsed.success) redirect(`/lessons/${lessonId}`);
  const content = parsed.data;
  const meta = lesson.meta as LessonMeta;
  const profile = await repo.getProfile(user.id).catch(() => null);
  const school = ((profile as { settings?: Record<string, unknown> } | null)?.settings as { timetable?: { schoolName?: string } } | undefined)?.timetable?.schoolName;

  const landscape = doc === "board";
  const title = doc === "learner" ? "ورقة المتعلم" : doc === "board" ? "مخطط السبورة" : "بطاقة الخروج";

  return (
    <div dir="rtl" className="min-h-screen bg-sand-100 py-6 print:bg-white print:py-0">
      <style>{`@page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 9mm; } @media print { .no-print { display: none !important; } }`}</style>
      <div className="no-print mx-auto mb-4 max-w-[820px] px-4 text-center">
        <button onClick={() => window.print()} className="min-h-11 rounded-xl bg-brand-700 px-6 py-2.5 text-sm font-black text-white hover:bg-brand-800">
          🖨 اطبع {title}
        </button>
        <p className="mt-1 text-[11px] text-ink-500">تُولَّد حتميًا من مذكرتك المعتمدة — بلا ذكاء اصطناعي وبلا اختلاق.</p>
      </div>
      <div className="mx-auto max-w-[820px] bg-white px-6 py-5 print:max-w-none print:px-0 print:py-0" style={{ boxShadow: "0 1px 6px rgb(0 0 0 / .08)" }}>
        {doc === "board" ? <BoardPlan content={content} meta={meta} /> : null}
        {doc === "exit" ? <ExitTicket meta={meta} /> : null}
        {doc !== "board" && doc !== "exit" ? <LearnerSheet content={content} meta={meta} school={school} /> : null}
        <p className="mt-4 border-t pt-2 text-center text-[8pt] text-ink-400 print:text-[7.5pt]">
          نبراس — ورقة قسم مولّدة من مذكرة «{String(meta.title ?? "")}» · خطّاف الافتتاح: {openingHook(content)}
        </p>
      </div>
    </div>
  );
}
