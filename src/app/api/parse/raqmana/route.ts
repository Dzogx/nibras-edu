import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { isDeclaredContentLengthOverLimit } from "@/lib/request-body-limit";
import {
  parseRaqmanaPages,
  parseRaqmanaSheet,
  mergeRaqmanaSections,
  type RaqmanaSection,
} from "@/lib/raqmana";
import { extractPdfPages } from "@/lib/raqmana-pdf";
import { extractRoster } from "@/lib/parse-roster";
import * as XLSX from "@e965/xlsx";

/**
 * تحليل ملفات الرقمنة (كل أقسام الأستاذ) — يقبل عدة ملفات دفعة واحدة:
 * - PDF الرسمي (حجز النقاط): مجموعة صفحات لكل فوج×مادة
 * - CSV الرسمي: ملف لكل فوج×مادة (ترويسة «الفوج التربوي : ثانية متوسط 1»)
 * - Excel بأوراق متعددة: ورقة لكل قسم (رسمية بالترويسة أو بأسماء أوراق 4-1)
 * الأقسام الفريدة فقط (المادتان لنفس الفوج = نفس القائمة فتُدمج).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_TOTAL_BYTES = 30_000_000;
const MAX_REQUEST_BYTES = MAX_TOTAL_BYTES + 512 * 1024;

export async function POST(request: Request) {
  return handleRoute(async () => {
    await requireUser(request);

    if (isDeclaredContentLengthOverLimit(request.headers, MAX_REQUEST_BYTES)) {
      return fail("حجم الطلب أكبر من الحد المسموح به للملفات.", "BAD_REQUEST", 413);
    }

    const form = await request.formData().catch(() => null);
    const files = [...(form?.getAll("file") ?? []), ...(form?.getAll("files") ?? [])].filter(
      (f): f is File => f instanceof File,
    );
    if (files.length === 0) {
      return fail("اختر ملفات الرقمنة أولًا (PDF أو Excel أو CSV).", "BAD_REQUEST", 400);
    }
    const totalBytes = files.reduce((a, f) => a + f.size, 0);
    if (totalBytes > MAX_TOTAL_BYTES) {
      return fail("حجم الملفات كبير جدًا (الحد 30MB مجتمعة).", "BAD_REQUEST", 413);
    }

    const sections: RaqmanaSection[] = [];
    let semester: 1 | 2 | 3 | null = null;

    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const isPdf = file.name.toLowerCase().endsWith(".pdf") || file.type.includes("pdf");

      if (isPdf) {
        let pages: string[];
        try {
          pages = extractPdfPages(buffer);
        } catch (err) {
          return fail(
            `تعذّرت قراءة الـPDF «${file.name}» (${err instanceof Error ? err.message.slice(0, 70) : "خطأ"}) — أعد المحاولة.`,
            "BAD_REQUEST",
            400,
          );
        }
        const result = parseRaqmanaPages(pages);
        sections.push(...result.sections);
        semester = semester ?? result.semester;
        continue;
      }

      /* Excel / CSV — CSV يُقرأ نصًا UTF-8 (القراءة كـ buffer تفسد العربية) */
      let wb: XLSX.WorkBook;
      const isCsv = /\.csv$/i.test(file.name) || file.type.includes("csv") || file.type.includes("text/");
      try {
        if (isCsv) {
          wb = XLSX.read(buffer.toString("utf-8"), { type: "string" });
        } else {
          wb = XLSX.read(buffer, { type: "buffer" });
        }
      } catch (err) {
        /* ملف فارغ (مثل Worksheet.csv) — يُتخطى بسلام */
        if (buffer.length < 10) continue;
        return fail(
          `تعذّرت قراءة «${file.name}» (${err instanceof Error ? err.message.slice(0, 80) : "خطأ في القراءة"}) — تأكد أنه ملف Excel سليم.`,
          "BAD_REQUEST",
          400,
        );
      }
      for (const sheetName of wb.SheetNames) {
        const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[sheetName]!, {
          header: 1,
          blankrows: false,
          raw: false,
          defval: "",
        });

        /* 1) الترويسة الرسمية: «الفوج التربوي : ثانية متوسط 1» */
        const official = parseRaqmanaSheet(rows);
        if (official) {
          sections.push(official);
          const sem = /الفصل ال(أول|ثاني|ثالث)/.exec(rows.map((r) => r.join(" ")).slice(0, 10).join(" "));
          if (semester === null && sem) {
            semester = sem[1] === "أول" ? 1 : sem[1] === "ثاني" ? 2 : 3;
          }
          continue;
        }

        /* 2) ورقة باسم قسم (4-1 / 4/1 / الفوج 2) بقائمة عادية */
        const extraction = extractRoster(rows);
        if (extraction.names.length === 0) continue;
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
          levelName: level
            ? `السنة ${["", "الأولى", "الثانية", "الثالثة", "الرابعة"][Number(level[0])] ?? ""} متوسط`
            : "",
          fouj,
          className: className || `قسم ${sheetName}`,
          students: extraction.names,
        });
      }
    }

    const merged = mergeRaqmanaSections(sections);
    if (merged.length === 0) {
      const sheetInfo = files
        .map((f) => {
          if (/\.pdf$/i.test(f.name)) return `${f.name} (PDF)`;
          return f.name;
        })
        .join("، ");
      return fail(
        `لم أتعرف على أقسام في: ${sheetInfo.slice(0, 100)} — تأكد أنه ملف حجز النقاط الرسمي (XLSX من نظام الرقمنة)، أو جرّب تصديره كـ CSV.`,
        "BAD_REQUEST",
        400,
      );
    }

    return ok({
      sections: merged,
      semester,
      totalStudents: merged.reduce((a, s) => a + s.students.length, 0),
    });
  });
}
