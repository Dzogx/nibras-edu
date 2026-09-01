import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { PrintTrigger } from "@/components/export/print-trigger";
import { GradebookPrintSheet } from "@/components/export/gradebook-print-sheet";
import { gradebookContentSchema } from "@/schemas/gradebook";

import { Amiri } from "next/font/google";

const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-amiri",
});

export const metadata = { title: "طباعة دفتر التنقيط" };

/** صفحة طباعة دفتر التنقيط — A4 أفقي، تُفتح في تبويب جديد */
export default async function PrintGradebookPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");

  const { id } = await params;
  const repo = await getRepository();
  const record = await repo.getGradebook(user.id, id).catch(() => null);
  if (!record) notFound();

  const parsed = gradebookContentSchema.safeParse(record.content ?? {});
  const content = parsed.success ? parsed.data : { columns: [], students: [] };

  return (
    <div
      className={`${amiri.variable} min-h-screen bg-sand-100 py-6 print:bg-white print:py-0`}
      dir="rtl"
    >
      <style>{`@media print { @page { size: A4 landscape; margin: 10mm; } }`}</style>
      <div className="mx-auto max-w-[1100px] px-4 print:max-w-none print:px-0">
        <PrintTrigger
          className="mb-4"
          title={`دفتر التنقيط — ${record.className || "القسم"}`}
        />
        <div
          className="print-sheet rounded-2xl border border-sand-200 bg-white p-6 shadow-soft md:p-8"
          style={{ fontFamily: "var(--font-amiri), 'Noto Naskh Arabic', serif" }}
        >
          <GradebookPrintSheet
            className={record.className}
            level={record.level}
            semester={record.semester}
            columns={content.columns}
            students={content.students}
          />
        </div>
      </div>
    </div>
  );
}

export const dynamic = "force-dynamic";
