import { fail, isMissingTableError } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { logger } from "@/lib/logger";
import * as XLSX from "@e965/xlsx";
import {
  ATTENDANCE_LABELS,
  continuousScore,
  type GradebookContent,
  type MarkColumn,
  type StudentRow,
} from "@/schemas/gradebook";

/** تسمية الشهر بالعربية من مفتاح «2026-10» */
function monthLabel(key: string): string {
  const months = [
    "جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان",
    "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
  ];
  const m = Number(key.split("-")[1]);
  return `${months[m - 1] ?? m} ${key.split("-")[0]}`;
}

export const dynamic = "force-dynamic";

/* ============================================================
 * تصدير دفتر التنقيط إلى Excel — كشف نقاط شامل RTL:
 * ورقة 1: النقاط (المعايير + الفروض + الاختبار + المستمر /20)
 * ورقة 2: الاستيفائي الشهري · ورقة 3: الحضور والغياب (إن وُجد)
 * ============================================================ */

function fallbackContent(raw: unknown): GradebookContent {
  const c = (raw ?? {}) as Partial<GradebookContent>;
  return {
    columns: c.columns ?? [],
    students: c.students ?? [],
    months: c.months ?? {},
    reminders: c.reminders ?? [],
    attendance: c.attendance ?? {},
    seating: c.seating ?? { rows: 4, cols: 5, seats: {} },
  };
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser(request);
    const { id } = await params;

    const repo = await getRepository();
    const gradebook = await repo.getGradebook(user.id, id);
    if (!gradebook) return fail("الدفتر غير موجود.", "NOT_FOUND", 404);

    const content = fallbackContent(gradebook.content);
    const className = gradebook.className;

    /* ─── الورقة 1: كشف النقاط ─── */
    const head = ["الرقم", "الاسم واللقب"];
    const colLabel = (c: MarkColumn) => `${c.label}${c.kind === "devoir" || c.kind === "assessment" ? " /20" : " /5"}`;
    for (const c of content.columns) head.push(colLabel(c));
    head.push("التقويم المستمر /20");

    const rows: (string | number)[][] = [head];
    content.students.forEach((s: StudentRow, i: number) => {
      const row: (string | number)[] = [i + 1, s.name];
      for (const c of content.columns) {
        const mark = s.marks[c.id];
        row.push(typeof mark === "number" ? mark : "");
      }
      const continuous = continuousScore(s, content.columns);
      row.push(continuous ?? "");
      rows.push(row);
    });

    const wsMarks = XLSX.utils.aoa_to_sheet(rows);
    wsMarks["!cols"] = [
      { wch: 5 },
      { wch: 30 },
      ...content.columns.map(() => ({ wch: 12 })),
      { wch: 16 },
    ];

    /* ─── الورقة 2: الاستيفائي الشهري ─── */
    const monthKeys = Object.keys(content.months).sort();
    const monthlyRows: (string | number)[][] = [
      ["الاسم واللقب", "الشهر", "الانضباط /5", "الأدوات /5", "المشاركة /5", "الواجبات /5", "المجموع /20"],
    ];
    for (const s of content.students) {
      for (const key of monthKeys) {
        const entry = content.months[key]?.entries[s.id];
        if (!entry) continue;
        const sum =
          (entry.discipline ?? 0) + (entry.tools ?? 0) + (entry.participation ?? 0) + (entry.homework ?? 0);
        monthlyRows.push([
          s.name,
          monthLabel(key),
          entry.discipline ?? "",
          entry.tools ?? "",
          entry.participation ?? "",
          entry.homework ?? "",
          sum,
        ]);
      }
    }
    const wsMonthly = XLSX.utils.aoa_to_sheet(monthlyRows);
    wsMonthly["!cols"] = [{ wch: 30 }, { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }];

    /* ─── الورقة 3: الحضور والغياب ─── */
    const wsAttendance = (() => {
      const dates = Object.keys(content.attendance).sort();
      const aRows: (string | number)[][] = [["الاسم واللقب", "التاريخ", "الحالة"]];
      for (const s of content.students) {
        for (const d of dates) {
          const status = content.attendance[d]?.[s.id];
          if (!status || status === "present") continue;
          aRows.push([s.name, d, ATTENDANCE_LABELS[status]]);
        }
      }
      const ws = XLSX.utils.aoa_to_sheet(aRows);
      ws["!cols"] = [{ wch: 30 }, { wch: 14 }, { wch: 10 }];
      return ws;
    })();

    const wb = XLSX.utils.book_new();
    wb.Workbook = { Views: [{ RTL: true }] };
    XLSX.utils.book_append_sheet(wb, wsMarks, "كشف النقاط");
    if (monthKeys.length > 0) XLSX.utils.book_append_sheet(wb, wsMonthly, "الاستيفائي الشهري");
    if (Object.keys(content.attendance).length > 0) {
      XLSX.utils.book_append_sheet(wb, wsAttendance, "الحضور والغياب");
    }

    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
    const arabicName = `كشف-نقاط-${className || "الدفتر"}.xlsx`;

    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="gradebook.xlsx"; filename*=UTF-8''${encodeURIComponent(arabicName)}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "UnauthorizedError") {
      return fail("الجلسة منتهية — سجّل الدخول من جديد.", "UNAUTHORIZED", 401);
    }
    if (isMissingTableError(error, "gradebooks")) {
      return fail("جدول الدفاتر غير مهيأ بعد.", "NOT_SETUP", 400);
    }
    logger.error("gradebook xlsx export failed", {
      message: error instanceof Error ? error.message : String(error),
    });
    return fail("تعذّر إنشاء ملف Excel. حاول مرة أخرى.", "EXPORT_ERROR", 500);
  }
}
