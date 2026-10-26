import { z } from "zod";
import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { generateSingleResource, type SingleResourceType } from "@/services/generation";

const bodySchema = z.object({
  lessonId: z.string().optional(),
  options: z.record(z.string(), z.unknown()).default({}),
});

const allowed: SingleResourceType[] = ["active_card", "mind_map", "activities", "assessment", "rubric", "learning_situation"];

/** توليد مورد منفرد (بطاقة، خريطة، أنشطة، تقويم/اختبار، شبكة تقييم) */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ type: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { type } = await params;
    if (!allowed.includes(type as SingleResourceType)) {
      return ok({ error: "نوع مورد غير مدعوم." }, { status: 400 });
    }
    const body = await parseBody(request, bodySchema);
    const result = await generateSingleResource(user.id, type as SingleResourceType, {
      lessonId: body.lessonId,
      options: body.options,
    });
    return ok(result);
  });
}
