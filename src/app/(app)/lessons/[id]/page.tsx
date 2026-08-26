import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { LessonView } from "@/components/lesson/lesson-view";

export default async function LessonPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; rid?: string }>;
}) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");

  const { id } = await params;
  const { tab, rid } = await searchParams;
  const repo = await getRepository();
  const lesson = await repo.getLesson(user.id, id);
  if (!lesson) notFound();

  const resources = await repo.listResources(user.id, { lessonId: id });
  const documents = await repo.listLessonDocuments(user.id, id).catch(() => []);

  return (
    <LessonView
      documents={documents.map((d) => ({
        id: d.id,
        fileName: d.fileName,
        characters: d.text.length,
      }))}
      lesson={{
        id: lesson.id,
        title: lesson.title,
        meta: lesson.meta,
        objectives: lesson.objectives,
        strategy: lesson.strategy,
        status: lesson.status,
        updatedAt: lesson.updatedAt,
      }}
      resources={resources.map((r) => ({
        id: r.id,
        type: r.type,
        kind: r.kind,
        title: r.title,
        content: r.content,
        isFavorite: r.isFavorite,
        tags: r.tags,
        version: r.version,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      }))}
      initialTab={tab}
      initialResourceId={rid}
    />
  );
}
