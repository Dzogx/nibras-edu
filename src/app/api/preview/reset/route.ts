import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { seedPreviewData } from "@/services/preview-seed";

/* ============================================================
 * P8 — إعادة تهيئة المعاينة: مسح الرمل وبذره من جديد
 * يعمل داخل وضع المعاينة فقط (جلسة الحساب الرملي نفسه).
 * idempotent: معرفات التصحيحات ثابتة فلا تتضاعف المرآة.
 * ============================================================ */

export const maxDuration = 120;

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const previewEmail = process.env.PREVIEW_ACCOUNT_EMAIL ?? "";
    if (!previewEmail || (user.email ?? "") !== previewEmail) {
      return fail("إعادة التهيئة تعمل من داخل وضع المعاينة فقط.", "FORBIDDEN", 403);
    }

    const repo = await getRepository();

    /* 1) المسح — دروس (تسقط مواردها بالتسلسل) ودفاتر */
    const lessons = await repo.listLessons(user.id);
    for (const l of lessons) {
      await repo.deleteLesson(user.id, l.id).catch(() => false);
    }
    const gradebooks = await repo.listGradebooks(user.id);
    for (const g of gradebooks) {
      await repo.deleteGradebook(user.id, g.id).catch(() => false);
    }

    /* 2) البذر من جديد — حتمي بلا AI */
    const summary = await seedPreviewData(repo, user.id);

    return ok({
      reset: true,
      deletedLessons: lessons.length,
      ...summary,
      message: `أُعيدت تهيئة المعاينة: ${summary.lessons} دروس، ${summary.resources} موارد، ${summary.corrections} تصحيحًا، ${summary.gradebooks} دفترًا.`,
    });
  });
}
