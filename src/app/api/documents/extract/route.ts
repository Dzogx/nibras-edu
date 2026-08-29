import { fail, handleRoute, ok } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import {
  detectFileType,
  detectUnitCandidates,
  extractDocumentText,
  normalizeArabicText,
} from "@/lib/curriculum/extract";
import { logger } from "@/lib/logger";

/**
 * استخراج نص الوثيقة (PDF/DOCX/TXT) وكشف مرشحي الوحدات.
 * رفع multipart مع حقول اختيارية: firstPage / lastPage (للوثائق الضخمة).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MAX_FILE_SIZE = 150 * 1024 * 1024; // 150MB
const MAX_TEXT_RETURN = 400_000; // حد النص المُعاد للواجهة

export async function POST(request: Request) {
  return handleRoute(async () => {
    await requireUser(request);

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return fail("تعذّر قراءة الملف المرفوع.", "BAD_REQUEST", 400);
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      return fail("لم يُرفع أي ملف.", "BAD_REQUEST", 400);
    }
    if (file.size > MAX_FILE_SIZE) {
      return fail("حجم الملف يتجاوز 150MB.", "FILE_TOO_LARGE", 413);
    }

    const fileType = detectFileType(file.name);
    if (!fileType) {
      return fail(
        "صيغة غير مدعومة — المسموح: PDF أو DOCX أو TXT/CSV.",
        "UNSUPPORTED_TYPE",
        400,
      );
    }

    const firstPage = Number(formData.get("firstPage")) || undefined;
    const lastPage = Number(formData.get("lastPage")) || undefined;

    const buffer = Buffer.from(await file.arrayBuffer());
    const started = Date.now();

    let extracted: { text: string; pages?: number; warning?: string };
    try {
      extracted = await extractDocumentText(buffer, fileType, { firstPage, lastPage });
    } catch (error) {
      logger.error("document extraction failed", {
        fileName: file.name,
        error: String(error),
      });
      return fail(
        "تعذّر استخراج النص من الملف — قد يكون تالفًا أو محميًا بكلمة مرور.",
        "EXTRACTION_FAILED",
        422,
      );
    }

    const normalized = normalizeArabicText(extracted.text);
    const candidates = detectUnitCandidates(normalized);

    return ok({
      document: {
        fileName: file.name,
        fileType,
        pages: extracted.pages,
        characters: extracted.text.length,
        durationMs: Date.now() - started,
        warning: extracted.warning,
      },
      text: normalized.slice(0, MAX_TEXT_RETURN),
      truncated: normalized.length > MAX_TEXT_RETURN,
      candidates,
    });
  });
}
