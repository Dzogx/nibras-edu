import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { lessonPlanContentSchema } from "@/schemas/lesson";
import { buildPresentationFromPlan } from "@/services/presentation-builder";
import { Presenter } from "@/components/presentation/presenter";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "عرض تقديمي",
};

/* ============================================================
 * العرض التقديمي — /present/[lessonId]
 * يُولَّد حتميًا من مذكرة الدرس القائمة (بلا تخزين إضافي)
 * ============================================================ */

export default async function PresentPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");

  const { lessonId } = await params;
  const repo = await getRepository();
  const lesson = await repo.getLesson(user.id, lessonId).catch(() => null);
  if (!lesson) notFound();

  /* ابحث عن مذكرة الدرس في موارده */
  const resources = await repo.listResources(user.id, { lessonId });
  const planResource = resources.find((r) => r.type === "lesson_plan" && r.kind !== "remediation");
  if (!planResource) notFound();

  const plan = lessonPlanContentSchema.safeParse(planResource.content);
  if (!plan.success) {
    console.error("present: plan parse failed", plan.error.issues.slice(0, 3));
    notFound();
  }

  /* بناء العرض حتميًا — مع التقاط الأخطاء */
  let presentation;
  try {
    presentation = buildPresentationFromPlan(plan.data);
  } catch (err) {
    console.error("present: buildPresentationFromPlan failed", err);
    throw err;
  }

  return <Presenter content={presentation} />;
}
