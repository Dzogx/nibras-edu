import { z } from "zod";
import { handleRoute, ok, fail, isMissingTableError } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";

/**
 * بنك نصوص السندات — نصوص مرجعية يلصقها الأستاذ مرة
 * وتُحقن تلقائيًا في توليد المذكرات والتقويمات المتوافقة.
 */
export const dynamic = "force-dynamic";

const MISSING = () =>
  fail(
    "جدول بنك النصوص غير مُنشأ بعد — شغّل سكربته من صفحة «بنك السندات» (مرة واحدة).",
    "BANK_TEXTS_TABLE_MISSING",
    503,
  );

/** GET: كل نصوص البنك */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();
    try {
      const texts = await repo.listBankTexts(user.id);
      return ok({ texts });
    } catch (error) {
      if (isMissingTableError(error, "document_bank")) return MISSING();
      throw error;
    }
  });
}

const createSchema = z.object({
  title: z.string().min(2, "العنوان مطلوب").max(120),
  level: z.string().default(""),
  subject: z.string().default(""),
  text: z.string().min(20, "النص قصير جدًا — الصق نص السند كاملًا").max(20_000),
  source: z.string().max(200).optional(),
});

/** POST: إضافة نص إلى البنك */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const body = await createSchema.parseAsync(await request.json().catch(() => ({})));
    const repo = await getRepository();
    try {
      const record = await repo.createBankText(user.id, body);
      return ok({ text: record });
    } catch (error) {
      if (isMissingTableError(error, "document_bank")) return MISSING();
      throw error;
    }
  });
}
