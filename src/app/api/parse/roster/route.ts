import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { extractRoster } from "@/lib/parse-roster";
import * as XLSX from "xlsx";

/**
 * تحليل ملف الرقمنة (Excel/CSV) واستخراج قائمة التلاميذ —
 * يُستعمل عند إنشاء دفتر التنقيط (استيراد القسم كاملًا بضغطة).
 */
export const dynamic = "force-dynamic";

const MAX_FILE_BYTES = 2_000_000;

export async function POST(request: Request) {
  return handleRoute(async () => {
    await requireUser(request);

    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) {
      return fail("اختر ملف الرقمنة أولًا (Excel أو CSV).", "BAD_REQUEST", 400);
    }
    if (file.size > MAX_FILE_BYTES) {
      return fail("الملف أكبر من 2MB — ملفات الرقمنة أصغر من ذلك عادة.", "BAD_REQUEST", 413);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let rows: unknown[][];
    try {
      // بلا codepage: يفسد CSV العربي — الكشف التلقائي أصلح (يدعم UTF-8/BOM تلقائيًا)
      const wb = XLSX.read(buffer, { type: "buffer" });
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
        "تعذّرت قراءة الملف — تأكد أنه ملف Excel (xlsx/xls) أو CSV سليم.",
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
