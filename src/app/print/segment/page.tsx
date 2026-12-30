import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { PrintDocument } from "@/components/export/print-document";
import { PrintTrigger } from "@/components/export/print-trigger";
import { PrintTeacher } from "@/components/export/formal-sheet";
import type { LessonMetaInfo } from "@/components/export/formal-sheet";
import type { Metadata } from "next";
import { exportMarkingFor, DRAFT_BANNER_TEXT } from "@/lib/document-lifecycle";

import { Amiri } from "next/font/google";

const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-amiri",
});

function pdfFileName(raw: string): string {
  return raw
    .replace(/[:：/\\?*"<>|]/g, " -")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 90);
}

/** عنوان ديناميكي باسم السلسلة (اسم ملف PDF عند الحفظ) */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>;
}): Promise<Metadata> {
  const user = await getSessionUser().catch(() => null);
  if (!user) return { title: "طباعة السلسلة" };
  const { ids } = await searchParams;
  const lessonIds = (ids ?? "").split(",").filter(Boolean).slice(0, 8);
  const repo = await getRepository();
  const first = lessonIds[0]
    ? await repo.getLesson(user.id, lessonIds[0]!).catch(() => null)
    : null;
  if (!first?.meta) return { title: "طباعة السلسلة" };
  return {
    title: {
      absolute: pdfFileName(
        `سلسلة المقطع - ${first.meta.subject} - ${first.meta.level} - ${first.meta.unit ?? ""}`,
      ),
    },
  };
}

/**
 * طباعة سلسلة المقطع — كل مذكرات المقطع في وثيقة A4 واحدة،
 * كل مذكرة بصفحاتها وترويستها الرسمية وفاصل صفحة بينها.
 * المعرفات عبر معامل الاستعلام ids (الفاصلة في مسار URL تكسر التوجيه).
 */
export default async function PrintSegmentPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>;
}) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");

  const { ids } = await searchParams;
  const lessonIds = (ids ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 8);
  if (lessonIds.length === 0) notFound();

  const repo = await getRepository();
  const teacher: PrintTeacher = {
    name: [user.firstName, user.lastName].filter(Boolean).join(" ") || undefined,
    wilaya: user.wilaya,
    school: user.school,
  };

  const lessons = await Promise.all(
    lessonIds.map(async (lessonId) => {
      const lesson = await repo.getLesson(user.id, lessonId).catch(() => null);
      if (!lesson) return null;
      const resources = await repo
        .listResources(user.id, { lessonId })
        .catch(() => []);
      const plan = resources.find((r) => r.type === "lesson_plan");
      if (!plan) return null;
      const meta = lesson.meta;
      const lessonMeta: LessonMetaInfo = meta
        ? {
            subject: meta.subject,
            level: meta.level,
            unit: meta.unit,
            sequence: meta.sequence,
            title: meta.title,
            durationMin: meta.durationMin,
          }
        : null;
      return { plan, lessonMeta, title: lesson.title };
    }),
  );

  const valid = lessons.filter((l): l is NonNullable<typeof l> => Boolean(l));

  /* وسم الإخراج الموحد لكل مذكرة في السلسلة (نفس قاعدة المنافذ الفردية):
     المحجوب نهائياً يُطبع موسوماً مسودة داخل ورقته لا نظيف الشكل */
  const markings = new Map(
    valid.map((l) => [l.plan.id, exportMarkingFor(l.plan.content, true)] as const),
  );
  if (valid.length === 0) notFound();

  return (
    <div data-paper className={`${amiri.variable} min-h-screen bg-sand-100 py-6 print:bg-white print:py-0`} dir="rtl">
      <div className="mx-auto max-w-[820px] px-4 print:max-w-none print:px-0">
        <PrintTrigger className="mb-4" title="سلسلة المقطع" />
        {valid.map((lesson, i) => (
          <div
            key={lesson.plan.id}
            className={i > 0 ? "print-break mt-6" : "mt-0"}
          >
            <div
              className="print-sheet rounded-2xl border border-sand-200 bg-white p-8 shadow-soft md:p-10"
              style={{ fontFamily: "var(--font-amiri), 'Noto Naskh Arabic', serif" }}
            >
              {markings.get(lesson.plan.id)?.showDraftBanner ? (
                <div className="mb-4 rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50 p-4 text-center text-sm font-bold text-amber-900 print:mb-3">
                  ⚠ {DRAFT_BANNER_TEXT}
                </div>
              ) : null}
              <PrintDocument
                type="lesson_plan"
                content={lesson.plan.content}
                teacher={teacher}
                lessonMeta={lesson.lessonMeta}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export const dynamic = "force-dynamic";
