import { z } from "zod";
import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { generateSingleResource, type SingleResourceType } from "@/services/generation";
import { clearPending, isOnDemandType } from "@/services/lazy-package";

/**
 * PR-lazy-generation — توليد مورد واحد عند الطلب لدرس قائم.
 *
 * POST /api/lessons/{id}/resource/{type}
 *
 * لماذا مسار جديد و`/api/generate/[type]` قائم؟
 *   لأن هذا المسار **يعرف الدرس**: يتحقق من الملكية، ويُبقي ختم النسب (P7)
 *   للبطاقة، ويُفرّغ `pending_resources` بعد النجاح — وهي حالة لا يعرفها
 *   المسار العام. الاثنان يستعملان **الخدمة نفسها** `generateSingleResource`
 *   فلا مسار توليد موازٍ ولا عقد ثانٍ.
 */

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const bodySchema = z.object({
  options: z.record(z.string(), z.unknown()).default({}),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; type: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id, type } = await params;

    if (!isOnDemandType(type)) {
      return ok(
        { error: "نوع مورد غير مدعوم للتوليد عند الطلب." },
        { status: 400 },
      );
    }

    const body = await parseBody(request, bodySchema);
    const repo = await getRepository();

    /* الملكية: لا توليد لدرس غيره — getLesson مقيّد بـ userId أصلًا */
    const lesson = await repo.getLesson(user.id, id);
    if (!lesson) return ok({ error: "الدرس غير موجود." }, { status: 404 });

    /* P7 «الدرس أولًا»: البطاقة المولَّدة لاحقًا ترث نسبها من المذكرة،
       فلا يُفقد الختم لأن التوليد صار كسولًا */
    let options: Record<string, unknown> = body.options ?? {};

    /* شبكة التقويم تتطلب `task` — وفي المسار الكسول لا معالج يُدخلها،
       فتُشتق من عنوان الوضعية بدل أن يبقى المورد «منتظرًا» بلا سبيل */
    if (type === "rubric" && !options.task) {
      const meta = lesson.meta as { sequence?: string; title?: string; unit?: string };
      options = {
        ...options,
        task: `إنتاج المتعلم في وضعية «${meta.sequence || meta.title || lesson.title}»`,
        level: meta.unit ?? "",
      };
    }

    /* التقويم يتطلب `kind` — والواجهة ترسله (تكويني/فرض)، لكن أي مستهلك
       آخر للمسار سيبقى عالقًا أمام «منتظر» لا يُفرَّغ، فافتراضيًا تكويني */
    if (type === "assessment" && !options.kind) {
      options = { ...options, kind: "formative" };
    }

    if (type === "active_card" && !options.chain) {
      const resources = await repo.listResources(user.id);
      const plan = resources.find(
        (r) => r.lessonId === id && r.type === "lesson_plan",
      );
      if (plan) {
        options = {
          ...options,
          chain: {
            sourceType: "lesson_plan",
            sourceId: plan.id,
            lessonId: id,
            target: "active_card",
          },
        };
      }
    }

    const result = await generateSingleResource(
      user.id,
      type as SingleResourceType,
      { lessonId: id, options },
    );

    /* تفريغ المنتظر بعد النجاح — التقويم بنوعيه يُفرّغ «assessment» */
    const before = lesson.pendingResources ?? null;
    const after = clearPending(before, type);
    const changed = JSON.stringify(before ?? []) !== JSON.stringify(after ?? []);
    if (changed) {
      await repo
        .updateLesson(user.id, id, { pendingResources: after })
        .catch(() => undefined);
    }

    return ok({ resourceId: result.resourceId, pending: after ?? [] });
  });
}
