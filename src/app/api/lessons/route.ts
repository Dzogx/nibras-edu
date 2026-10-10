import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { createLessonSchema } from "@/schemas/api";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();
    const lessons = await repo.listLessons(user.id);
    const resources = await repo.listResources(user.id);
    const counts = new Map<string, Record<string, number>>();
    for (const r of resources) {
      if (!r.lessonId) continue;
      const entry = counts.get(r.lessonId) ?? {
        lesson_plan: 0,
        active_card: 0,
        mind_map: 0,
        activities: 0,
        assessment: 0,
        rubric: 0,
      };
      entry[r.type] = (entry[r.type] ?? 0) + 1;
      counts.set(r.lessonId, entry);
    }
    return ok({
      lessons: lessons.map((l) => ({
        id: l.id,
        title: l.title,
        level: l.meta.level,
        subject: l.meta.subject,
        cycle: l.meta.cycle,
        unit: l.meta.unit,
        meta: {
          placement: (l.meta as { placement?: unknown }).placement,
          engine: (l.meta as { engine?: unknown }).engine,
          classVoice: (l.meta as { classVoice?: unknown }).classVoice,
        },
        isFavorite: l.isFavorite,
        tags: l.tags,
        status: l.status,
        createdAt: l.createdAt,
        updatedAt: l.updatedAt,
        resourceCounts: counts.get(l.id) ?? {
          lesson_plan: 0,
          active_card: 0,
          mind_map: 0,
          activities: 0,
          assessment: 0,
          rubric: 0,
        },
      })),
    });
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const body = await parseBody(request, createLessonSchema);
    const repo = await getRepository();
    const lesson = await repo.createLesson(user.id, {
      title: body.meta.title,
      meta: body.meta,
      objectives: body.objectives ?? null,
    });
    return ok({ lesson }, { status: 201 });
  });
}
