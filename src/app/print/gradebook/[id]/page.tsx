import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { PrintTrigger } from "@/components/export/print-trigger";
import { GradebookPrintSheet } from "@/components/export/gradebook-print-sheet";
import { MonthlyPrintSheet } from "@/components/export/monthly-print-sheet";
import { normalizeGradebookContent, parseMonthKey } from "@/schemas/gradebook";
import type { Metadata } from "next";

import { Amiri } from "next/font/google";

const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-amiri",
});

/** اسم ملف PDF نظيف بلا رموز يرفضها نظام الملفات — اسم الوثيقة نفسها */
function pdfFileName(raw: string): string {
  return raw
    .replace(/[:：/\\?*"<>|]/g, " -")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 90);
}

/** عنوان ديناميكي باسم دفتر التنقيط (يتجاوز قالب «| منصة نبراس») */
export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ month?: string }>;
}): Promise<Metadata> {
  const user = await getSessionUser().catch(() => null);
  if (!user) return { title: "طباعة دفتر التنقيط" };
  const { id } = await params;
  const { month } = await searchParams;
  const repo = await getRepository();
  const record = await repo.getGradebook(user.id, id).catch(() => null);
  if (!record) return { title: "طباعة دفتر التنقيط" };
  const base = `دفتر التنقيط - ${record.className} - ${record.level} - الفصل ${record.semester}`;
  const monthInfo = month ? parseMonthKey(month) : null;
  return {
    title: {
      absolute: pdfFileName(
        monthInfo ? `${base} - ${monthInfo.label} ${monthInfo.yearLabel}` : base,
      ),
    },
  };
}

/**
 * صفحة طباعة الدفتر — تبويب جديد:
 * - بلا معامل: ورقة الفصل كاملة (A4 أفقي)
 * - ?month=2026-10: الاستيفائي الشهري للتقويم المستمر (A4 عمودي)
 */
export default async function PrintGradebookPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");

  const { id } = await params;
  const { month } = await searchParams;
  const repo = await getRepository();
  const record = await repo.getGradebook(user.id, id).catch(() => null);
  if (!record) notFound();

  const content = normalizeGradebookContent(record.content ?? {});
  const monthValid = month ? parseMonthKey(month) : null;

  return (
    <div
      data-paper className={`${amiri.variable} min-h-screen bg-sand-100 py-6 print:bg-white print:py-0`}
      dir="rtl"
    >
      <style>{`@media print { @page { size: A4 ${monthValid ? "portrait" : "landscape"}; margin: ${monthValid ? "18mm 14mm" : "10mm"}; } }`}</style>
      <div
        className={`mx-auto px-4 print:max-w-none print:px-0 ${monthValid ? "max-w-[820px]" : "max-w-[1100px]"}`}
      >
        <PrintTrigger
          className="mb-4"
          title={
            monthValid
              ? `الاستيفائي الشهري — ${record.className || "القسم"} — ${monthValid.label}`
              : `دفتر التنقيط — ${record.className || "القسم"}`
          }
        />
        <div
          className="print-sheet rounded-2xl border border-sand-200 bg-white p-6 shadow-soft md:p-8"
          style={{ fontFamily: "var(--font-amiri), 'Noto Naskh Arabic', serif" }}
        >
          {monthValid ? (
            <MonthlyPrintSheet
              className={record.className}
              level={record.level}
              monthKey={month!}
              rows={content.students.map((s) => ({
                name: s.name,
                entry: content.months?.[month!]?.entries?.[s.id],
              }))}
            />
          ) : (
            <GradebookPrintSheet
              className={record.className}
              level={record.level}
              semester={record.semester}
              columns={content.columns}
              students={content.students}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export const dynamic = "force-dynamic";
