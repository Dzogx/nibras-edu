import { NextResponse } from "next/server";
import { fail, handleRoute } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { lessonPlanContentSchema, type LessonPlanContent } from "@/schemas/lesson";
import { checkExportGate, DRAFT_BANNER_TEXT } from "@/lib/document-lifecycle";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/* ============================================================
 * تصدير PDF مباشر — GET /api/export/pdf/lesson/[id]
 * يعيد ملف PDF جاهزًا للتنزيل عبر pdfmake
 * ============================================================ */

export async function GET(
  request: Request,
  { params }: { params: Promise<{ type: string; id: string }> },
) {
  return handleRoute(async () => {
    const { type, id } = await params;
    if (type !== "lesson") {
      return fail("نوع التصدير غير مدعوم بعد.", "UNSUPPORTED", 400);
    }

    const user = await requireUser(request);
    const repo = await getRepository();

    const resources = await repo.listResources(user.id, { lessonId: id });
    const planResource = resources.find((r) => r.type === "lesson_plan");
    if (!planResource) {
      return fail("لا توجد مذكرة لهذا الدرس.", "NOT_FOUND", 404);
    }
    const plan: LessonPlanContent = lessonPlanContentSchema.parse(planResource.content);

    /* بوابة التصدير (P2.1-D) — ?draft=1 لتصدير مسودة موسومة */
    const url = new URL(request.url);
    const gate = checkExportGate(planResource.content, { draftRequested: url.searchParams.get("draft") === "1" });
    if (!gate.allowed) {
      return fail(gate.reason ?? "الوثيقة تحتاج مراجعة قبل التصدير النهائي.", gate.code, gate.httpStatus);
    }

    try {
      // ولّد الـ PDF عبر pdfmake
      const pdfBuffer = await generatePdf(plan, { draftBanner: gate.mode === "draft" });

      /* ختم حالة Exported — لا يُفشل التصدير أبدًا */
      repo
        .updateResource(user.id, "lesson_plan", planResource.id, {
          content: { ...(planResource.content as Record<string, unknown>), exportedAt: new Date().toISOString() },
        })
        .catch(() => undefined);
      const fileName = `نبراس-${plan.meta.title.replace(/[\\/:*?"<>|]/g, "").slice(0, 40)}.pdf`;

      return new NextResponse(new Uint8Array(pdfBuffer), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
          "Cache-Control": "no-store",
        },
      });
    } catch (error) {
      logger.error("PDF generation failed", {
        error: String(error),
        lessonId: id,
      });
      return fail("تعذّر توليد ملف PDF — جرّب الطباعة من المتصفح.", "PDF_ERROR", 500);
    }
  });
}

async function generatePdf(plan: LessonPlanContent, opts: { draftBanner?: boolean } = {}): Promise<Buffer> {
  // استيراد ديناميكي — pdfmake يعمل في Node فقط
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const PdfPrinter = (await (import("pdfmake") as Promise<any>)).default;
  const { buildLessonPdfDoc, getPdfStyles, getPdfFonts } = await import(
    "@/lib/export/pdf/pdfmake-doc"
  );

  const fonts = getPdfFonts();
  const printer = new PdfPrinter(fonts);

  const baseDoc = buildLessonPdfDoc(plan);
  const docDefinition = {
    ...baseDoc,
    content: opts.draftBanner
      ? [
          {
            text: DRAFT_BANNER_TEXT,
            alignment: "center",
            margin: [0, 0, 0, 16],
            color: "#B45309",
            bold: true,
            fontSize: 11,
          },
          ...(Array.isArray(baseDoc.content) ? baseDoc.content : []),
        ]
      : baseDoc.content,
    styles: getPdfStyles(),
  };

  const doc = printer.createPdfKitDocument(docDefinition);

  // اجمع الـ PDF في Buffer
  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  });
}
