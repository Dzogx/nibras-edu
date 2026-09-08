import { handleRoute, ok, fail, isMissingTableError } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";

/** حذف نص من البنك */
export const dynamic = "force-dynamic";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await params;
    const repo = await getRepository();
    try {
      const deleted = await repo.deleteBankText(user.id, id);
      if (!deleted) return fail("النص غير موجود.", "NOT_FOUND", 404);
      return ok({ deleted: true });
    } catch (error) {
      if (isMissingTableError(error, "document_bank")) {
        return fail(
          "جدول بنك النصوص غير مُنشأ بعد — شغّل سكربته من صفحة «بنك السندات» (مرة واحدة).",
          "BANK_TEXTS_TABLE_MISSING",
          503,
        );
      }
      throw error;
    }
  });
}
