import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { lessonPlanContentSchema } from "@/schemas/lesson";
import { buildStudioScenario } from "@/services/studio/scenario-builder";
import { StudioClient } from "@/components/studio/studio-client";
import type { Metadata } from "next";

/* ============================================================
 * استوديو نبراس — /studio/[lessonId]
 * السيناريو يُبنى حتميًا من مذكرة الدرس (بلا تخزين إضافي)
 * ============================================================ */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "استوديو نبراس",
};

export default async function StudioLessonPage({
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

  const resources = await repo.listResources(user.id, { lessonId });
  const planResource = resources.find((r) => r.type === "lesson_plan" && r.kind !== "remediation");
  if (!planResource) notFound();

  const plan = lessonPlanContentSchema.safeParse(planResource.content);
  if (!plan.success) {
    console.error("studio: plan parse failed", plan.error.issues.slice(0, 3));
    notFound();
  }

  const scenario = buildStudioScenario(lessonId, plan.data);

  /* مدخلات السند المصوّر — حتمية من مذكرة الدرس */
  const situationScene = scenario.scenes.find((s) => s.title === "الوضعية المشكلة");
  const supportQuestion =
    plan.data.dailyMemo?.entrySituation?.trim().slice(0, 180) ||
    "لاحظ السند ثم صف ما تراه واربطه بما درسته.";
  const backgroundPrompt =
    situationScene?.promptEn ??
    `Educational documentary photograph related to ${scenario.lessonTitle}: Algerian and North African context, natural light, authentic details, photorealistic, 4K. No text, no captions.`;

  return (
    <StudioClient
      scenario={scenario}
      supportQuestion={supportQuestion}
      backgroundPrompt={backgroundPrompt}
    />
  );
}
