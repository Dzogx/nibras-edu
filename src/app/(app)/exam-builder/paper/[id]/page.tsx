import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { ExamPaperEditor } from "@/components/export/exam-paper-editor";
import { BrokenDocSheet } from "@/components/export/broken-doc-sheet";
import { assessmentContentSchema } from "@/schemas/assessment";

export const dynamic = "force-dynamic";
export const metadata = { title: "محرر ورقة الاختبار — نبراس" };

export default async function ExamPaperEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");
  const { id } = await params;
  const repo = await getRepository();
  const resource = await repo.getResource(user.id, "assessment", id).catch(() => null);
  if (!resource) notFound();
  const parsed = assessmentContentSchema.safeParse(resource.content);
  if (!parsed.success) {
    return <BrokenDocSheet title={resource.title} issues={parsed.error.issues.slice(0, 4).map((issue) => `${issue.path.join(" ← ") || "المحتوى"}: ${issue.message}`)} />;
  }
  if (resource.kind !== "exam" && parsed.data.kind !== "exam") redirect(`/print/assessment/${id}`);
  return (
    <ExamPaperEditor
      resource={{ ...resource, content: parsed.data }}
      teacher={{ wilaya: user.wilaya ?? "", school: user.school ?? "" }}
    />
  );
}
