import { NextResponse } from "next/server";
import { fail, handleRoute } from "@/lib/api-helpers";
import { logger } from "@/lib/logger";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { lessonPlanContentSchema, type LessonPlanContent } from "@/schemas/lesson";
import { renderPdf } from "@/lib/export/pdf/lesson-plan-pdf";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/* ============================================================
 * تصدير PDF مباشر — GET /api/export/pdf/lesson/[id]
 * يعيد ملف PDF جاهزًا للتنزيل (Content-Disposition: attachment)
 * ============================================================ */

export async function GET(
  request: Request,
  { params }: { params: Promise<{ type: string; id: string }> },
) {
  return handleRoute(async () => {
    const { type, id } = await params;
    if (type !== "lesson") {
      return fail("نوع التصدير غير مدعوم بعد — حاليًا: lesson فقط.", "UNSUPPORTED", 400);
    }

    const user = await requireUser(request);
    const repo = await getRepository();

    // اجلب الدرس + مذكرته
    const resources = await repo.listResources(user.id, { lessonId: id });
    const planResource = resources.find((r) => r.type === "lesson_plan");
    if (!planResource) {
      return fail("لا توجد مذكرة لهذا الدرس.", "NOT_FOUND", 404);
    }

    const plan: LessonPlanContent = lessonPlanContentSchema.parse(planResource.content);

    // ولّد الـ PDF
    let buffer: Buffer;
    try {
      buffer = await renderPdf(plan);
    } catch (pdfError) {
      logger.error("PDF render failed", {
        error: String(pdfError),
        stack: pdfError instanceof Error ? pdfError.stack?.slice(0, 500) : undefined,
      });
      throw pdfError;
    }
    const fileName = `نبراس-${plan.meta.title.replace(/[\\/:*?"<>|]/g, "").slice(0, 40)}.pdf`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Cache-Control": "no-store",
      },
    });
  });
}
