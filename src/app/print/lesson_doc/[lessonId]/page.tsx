import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { lessonPlanContentSchema, type LessonMeta } from "@/schemas/lesson";
import { LearnerSheet } from "@/components/export/learner-sheet";
import { BoardPlan } from "@/components/export/board-plan";
import { ExitTicket } from "@/components/export/exit-ticket";
import { openingHook } from "@/lib/hook-line";
import { exportMarkingFor, DRAFT_BANNER_TEXT } from "@/lib/document-lifecycle";
import { PrintButton } from "@/components/export/print-button";
import { BrokenDocSheet } from "@/components/export/broken-doc-sheet";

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
  const landscape = doc === "board";
  const title = doc === "learner" ? "ورقة المتعلم" : doc === "board" ? "مخطط السبورة" : "بطاقة الخروج";

  /* لا مذكرة لهذا الدرس ← صفحة الدرس (لا وثيقة تُبنى من فراغ).
     أما إن كانت المذكرة المخزونة منحرفة عن المخطط فلا نُحوّله إلى صفحة
     تنهار أمامه (ZodError في العميل) بل نعرض ورقة مراجعة صريحة —
     القاعدة: الأستاذ يضغط «اطبع» ومعه قسم ينتظر، لا يرى صفحة خطأ. */
  if (!planRes) redirect(`/lessons/${lessonId}`);
  if (!parsed || !parsed.success) {
    return (
      <BrokenDocSheet
        title={title}
        lessonId={lessonId}
        issues={
          parsed && parsed.success === false
            ? parsed.error.issues.slice(0, 4).map((i) => `${i.path.join(" ← ") || "المحتوى"}: ${i.message.slice(0, 60)}`)
            : undefined
        }
      />
    );
  }
  const content = parsed.data;
  /* وسم الإخراج الموحد على المذكرة المصدر (الخام، قبل تجريد المخطط للحقول) */
  const marking = exportMarkingFor(planRes.content, true);
  const meta = lesson.meta as LessonMeta;
  const profile = await repo.getProfile(user.id).catch(() => null);
  const school = ((profile as { settings?: Record<string, unknown> } | null)?.settings as { timetable?: { schoolName?: string } } | undefined)?.timetable?.schoolName;

  return (
    <div dir="rtl" data-paper className="min-h-screen bg-sand-100 py-6 print:bg-white print:py-0">
      <style>{`@page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 9mm; } @media print { .no-print { display: none !important; } }`}</style>
      <div className="no-print mx-auto mb-4 max-w-[820px] px-4 text-center">
        <PrintButton label={title} />
        <p className="mt-1 text-[11px] text-ink-500">
          {marking.showDraftBanner
            ? "تُولَّد من مذكرة تحتاج مراجعة — مسودة موسومة لا تُستعمل صفياً قبل اعتمادها من صفحة الدرس."
            : "تُولَّد حتميًا من مذكرتك المعتمدة — بلا ذكاء اصطناعي وبلا اختلاق."}
        </p>
      </div>
      {marking.showDraftBanner ? (
        <div className="mx-auto mb-4 max-w-[820px] rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50 p-4 text-center text-sm font-bold text-amber-900 print:mb-3">
          ⚠ {DRAFT_BANNER_TEXT}
          {marking.issues.length > 0 ? (
            <ul className="mt-2 list-inside list-disc text-right text-xs font-semibold">
              {marking.issues.map((issue, i) => (
                <li key={i}>{issue}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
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
