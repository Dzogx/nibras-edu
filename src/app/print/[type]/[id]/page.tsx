import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { PrintDocument } from "@/components/export/print-document";
import { PrintTrigger } from "@/components/export/print-trigger";
import { resourceTypeSchema } from "@/schemas/common";
import { lessonPlanContentSchema } from "@/schemas/lesson";
import { activeCardContentSchema } from "@/schemas/active-learning";
import { mindMapContentSchema } from "@/schemas/mind-map";
import { activitiesContentSchema } from "@/schemas/activities";
import { assessmentContentSchema } from "@/schemas/assessment";
import { rubricContentSchema } from "@/schemas/rubric";

export const metadata = { title: "طباعة" };

import { Amiri } from "next/font/google";

const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-amiri",
});

/** صفحة طباعة A4 — تُفتح في تبويب جديد ثم window.print() → PDF */
export default async function PrintPage({
  params,
}: {
  params: Promise<{ type: string; id: string }>;
}) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");

  const { type, id } = await params;
  const parsedType = resourceTypeSchema.safeParse(type);
  if (!parsedType.success) notFound();

  const repo = await getRepository();
  const resource = await repo.getResource(user.id, parsedType.data, id);
  if (!resource) notFound();

  return (
    <div className={`${amiri.variable} min-h-screen bg-sand-100 py-6 print:bg-white print:py-0`} dir="rtl">
      <div className="mx-auto max-w-[820px] px-4 print:max-w-none print:px-0">
        <PrintTrigger className="mb-4" title={resource.title} />
        <div
          className="print-sheet rounded-2xl border border-sand-200 bg-white p-8 shadow-soft md:p-10"
          style={{ fontFamily: "var(--font-amiri), 'Noto Naskh Arabic', serif" }}
        >
          <PrintDocument
            type={parsedType.data}
            title={resource.title}
            content={resource.content}
          />
        </div>
      </div>
    </div>
  );
}

/* التحقق من الأنواع يمر عبر المكونات الفرعية */
export const dynamic = "force-dynamic";
void lessonPlanContentSchema;
void activeCardContentSchema;
void mindMapContentSchema;
void activitiesContentSchema;
void assessmentContentSchema;
void rubricContentSchema;
