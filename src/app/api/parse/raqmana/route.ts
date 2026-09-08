import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { parseRaqmanaPages, type RaqmanaSection } from "@/lib/raqmana";
import { extractPdfPages } from "@/lib/raqmana-pdf";
import { extractRoster } from "@/lib/parse-roster";
import * as XLSX from "xlsx";

/**
 * تحليل ملف الرقمنة الكامل (كل أقسام الأستاذ) — PDF أو Excel:
 * - PDF الرسمي (حجز النقاط): مجموعة صفحات لكل فوج×مادة، ترويسة النقاط
 *   تحمل المستوى والفوج → أقسام فريدة بقوائمها
 * - Excel بأوراق متعددة: كل ورقة قسم (اسمها مثل 4-1 أو 4/1)
 * - Excel/CSV بقائمة واحدة: قسم واحد بلا اسم قسم (يُستعمل من صفحة الدفتر)
 */
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_FILE_BYTES = 15_000_000;

export async function POST(request: Request) {
  return handleRoute(async () => {
    await requireUser(request);

    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) {
      return fail("اختر ملف الرقمنة أولًا (PDF أو Excel).", "BAD_REQUEST", 400);
    }
    if (file.size > MAX_FILE_BYTES) {
      return fail("الملف أكبر من 15MB.", "BAD_REQUEST", 413);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const isPdf = file.name.toLowerCase().endsWith(".pdf") || file.type.includes("pdf");

    let sections: RaqmanaSection[] = [];
    let semester: 1 | 2 | 3 | null = null;

    if (isPdf) {
      let pages: string[];
      try {
        pages = extractPdfPages(buffer);
      } catch (err) {
        return fail(
          `تعذّرت قراءة الـPDF (${err instanceof Error ? err.message.slice(0, 90) : "خطأ غير معروف"}) — أعد المحاولة.`,
          "BAD_REQUEST",
          400,
        );
      }
      const result = parseRaqmanaPages(pages);
      sections = result.sections;
      semester = result.semester;
    } else {
      /* Excel/CSV: أوراق متعددة = أقسام متعددة */
      let wb: XLSX.WorkBook;
      try {
        wb = XLSX.read(buffer, { type: "buffer" });
      } catch {
        return fail("تعذّرت قراءة الملف — تأكد أنه Excel أو CSV سليم.", "BAD_REQUEST", 400);
      }
      for (const sheetName of wb.SheetNames) {
        const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[sheetName]!, {
          header: 1,
          blankrows: false,
          raw: false,
          defval: "",
        });
        const extraction = extractRoster(rows);
        if (extraction.names.length === 0) continue;
        /* اسم الورقة قسم؟ (4-1 أو 4/1 أو «الفوج 2») */
        const m = /(\d)\s*[-\/]\s*(\d+)|فوج\s*(\d+)/.exec(sheetName);
        let level = "";
        let fouj = 0;
        let className = sheetName.trim();
        if (m) {
          fouj = Number(m[2] ?? m[3]);
          const levelNum = m[1] ? Number(m[1]) : null;
          if (levelNum) {
            level = `${levelNum}AM`;
            className = `${levelNum}/${fouj}`;
          }
        }
        sections.push({
          level,
          levelName: level ? `السنة ${["", "الأولى", "الثانية", "الثالثة", "الرابعة"][Number(level[0])] ?? ""} متوسط` : "",
          fouj,
          className: className || `قسم ${sheetName}`,
          students: extraction.names,
        });
      }
    }

    if (sections.length === 0) {
      return fail(
        "لم أتعرف على أقسام وتلاميذ في هذا الملف — تأكد أنه ملف حجز النقاط الرسمي (PDF) أو Excel بورقة لكل قسم.",
        "BAD_REQUEST",
        400,
      );
    }

    return ok({
      sections,
      semester,
      totalStudents: sections.reduce((a, s) => a + s.students.length, 0),
    });
  });
}
