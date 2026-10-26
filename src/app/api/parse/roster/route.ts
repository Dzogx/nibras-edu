import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { isDeclaredContentLengthOverLimit } from "@/lib/request-body-limit";
import { extractRoster } from "@/lib/parse-roster";
import { parseRaqmanaPages } from "@/lib/raqmana";
import { extractPdfPages } from "@/lib/raqmana-pdf";
import * as XLSX from "@e965/xlsx";

/**
 * تحليل ملف الرقمنة واستخراج قائمة التلاميذ —
 * Excel/CSV بقائمة واحدة، أو PDF الرسمي (فوج واحد أو توجيه للزر الشامل).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_FILE_BYTES = 2_000_000;
const MAX_REQUEST_BYTES = MAX_FILE_BYTES + 64 * 1024;

export async function POST(request: Request) {
  return handleRoute(async () => {
    await requireUser(request);

    if (isDeclaredContentLengthOverLimit(request.headers, MAX_REQUEST_BYTES)) {
      return fail("حجم الطلب أكبر من الحد المسموح به للملف.", "BAD_REQUEST", 413);
    }

    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) {
      return fail("اختر ملف الرقمنة أولًا (Excel أو CSV).", "BAD_REQUEST", 400);
    }
    if (file.size > MAX_FILE_BYTES) {
      return fail("الملف أكبر من 2MB — ملفات الرقمنة أصغر من ذلك عادة.", "BAD_REQUEST", 413);
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    /* ملف PDF الرسمي (حجز النقاط) */
    if (file.name.toLowerCase().endsWith(".pdf") || file.type.includes("pdf")) {
      let pages: string[];
      try {
        pages = extractPdfPages(buffer);
      } catch (err) {
        return fail(
          `تعذّرت قراءة الـPDF (${err instanceof Error ? err.message.slice(0, 90) : "خطأ غير معروف"}) — أعد المحاولة أو استعمل ملف Excel.`,
          "BAD_REQUEST",
          400,
        );
      }
      const { sections } = parseRaqmanaPages(pages);
      if (sections.length === 1) {
        return ok({
          names: sections[0]!.students.slice(0, 150),
          matched: "pdf",
          total: sections[0]!.students.length,
        });
      }
      if (sections.length > 1) {
        return fail(
          `هذا الملف يحوي ${sections.length} أقسام — استورد الكل من صفحة «دفتر التنقيط» الرئيسية بزر «استيراد ملف الرقمنة — كل الأقسام».`,
          "MULTI_SECTIONS",
          400,
        );
      }
      return fail(
        "لم أجد قائمة تلاميذ في هذا الـPDF — تأكد أنه ملف حجز النقاط الرسمي.",
        "BAD_REQUEST",
        400,
      );
    }

    /* Excel / CSV — CSV يُقرأ نصًا UTF-8 */
    let rows: unknown[][];
    try {
      const isCsv = /\.csv$/i.test(file.name) || file.type.includes("csv") || file.type.includes("text/");
      const wb = isCsv
        ? XLSX.read(buffer.toString("utf-8"), { type: "string" })
        : XLSX.read(buffer, { type: "buffer" });
      const firstSheet = wb.SheetNames[0];
      if (!firstSheet) throw new Error("لا أوراق في الملف");
      const sheet = wb.Sheets[firstSheet];
      if (!sheet) throw new Error("ورقة فارغة");
      rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        blankrows: false,
        raw: false,
        defval: "",
      });
    } catch {
      return fail(
        "تعذّرت قراءة الملف — تأكد أنه ملف Excel (xlsx/xls) أو CSV أو PDF سليم.",
        "BAD_REQUEST",
        400,
      );
    }

    if (rows.length === 0) {
      return fail("الملف فارغ.", "BAD_REQUEST", 400);
    }

    const extraction = extractRoster(rows);
    if (extraction.names.length === 0) {
      return fail(
        "لم أتعرف على قائمة التلاميذ في هذا الملف — تأكد أنه ملف الرقمنة (يحتوي عمود اللقب والاسم)، أو الصق القائمة يدويًا.",
        "BAD_REQUEST",
        400,
      );
    }

    return ok({
      names: extraction.names.slice(0, 150),
      matched: extraction.matched,
      total: extraction.names.length,
    });
  });
}
