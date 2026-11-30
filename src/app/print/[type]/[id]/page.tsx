import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { PrintDocument } from "@/components/export/print-document";
import { DailySheet } from "@/components/export/daily-sheet";
import { OfficialMemoSheet } from "@/components/export/official-memo-sheet";
import { PrepCards } from "@/components/export/prep-cards";
import { BrokenDocSheet } from "@/components/export/broken-doc-sheet";
import { SheetIcon, BookIcon } from "@/components/lesson/mini-icons";
import { PrintTrigger } from "@/components/export/print-trigger";
import { BackupVariantButton } from "@/components/export/backup-variant-button";
import { resourceTypeSchema, resourceTypeLabels } from "@/schemas/common";
import type { Metadata } from "next";
import { lessonPlanContentSchema } from "@/schemas/lesson";
import { activeCardContentSchema } from "@/schemas/active-learning";
import { mindMapContentSchema } from "@/schemas/mind-map";
import { activitiesContentSchema } from "@/schemas/activities";
import { assessmentContentSchema } from "@/schemas/assessment";
import { rubricContentSchema } from "@/schemas/rubric";
import { deriveDocumentStatus, DRAFT_BANNER_TEXT, printDraftMark } from "@/lib/document-lifecycle";

/** اسم ملف PDF نظيف: بلا رموز يرفضها نظام الملفات وبلا اسم المنصة
    — المتصفح يعتمد عنوان الصفحة اسمًا افتراضيًا عند «حفظ كـ PDF» */
function pdfFileName(raw: string): string {
  return raw
    .replace(/[:：/\\?*"<>|]/g, " -")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 90);
}

/** عنوان ديناميكي = اسم الوثيقة نفسها (يتجاوز قالب «| منصة نبراس») */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ type: string; id: string }>;
}): Promise<Metadata> {
  const user = await getSessionUser().catch(() => null);
  if (!user) return { title: "طباعة" };
  const { type, id } = await params;
  const parsedType = resourceTypeSchema.safeParse(type);
  if (!parsedType.success) return { title: "طباعة" };
  const repo = await getRepository();
  const resource = await repo.getResource(user.id, parsedType.data, id).catch(() => null);
  if (!resource) return { title: "طباعة" };
  return {
    title: {
      absolute: pdfFileName(resource.title || resourceTypeLabels[parsedType.data]),
    },
  };
}

import { Amiri } from "next/font/google";
import QRCode from "qrcode";

/* ذاكرة مثيل دافئة: QR لكل درس (ثابت) — توفير ~200-400ms لكل فتح */
const QR_CACHE = new Map<string, string>();

const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-amiri",
});

/** صفحة طباعة A4 — تُفتح في تبويب جديد ثم window.print() → PDF */
export default async function PrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ type: string; id: string }>;
  searchParams: Promise<{ mode?: string; comfort?: string; answerKey?: string }>;
}) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");

  const { type, id } = await params;
  const sp = await searchParams;
  const mode = sp.mode ?? "";
  const comfortOn = sp.comfort === "1";
  const includeAnswerKey = sp.answerKey === "1";
  const parsedType = resourceTypeSchema.safeParse(type);
  if (!parsedType.success) notFound();

  const repo = await getRepository();
  const resource = await repo.getResource(user.id, parsedType.data, id);
  if (!resource) notFound();
  const isExamPaper = resource.type === "assessment" && (resource.kind === "exam" || (resource.content as { kind?: string } | null)?.kind === "exam");

  /* معلومات الدرس والملف بالتوازي (علاج التأخير: لا انتظار تسلسلي 2026-10-14) */
  const [lesson, profile] = await Promise.all([
    resource.lessonId ? repo.getLesson(user.id, resource.lessonId).catch(() => null) : Promise.resolve(null),
    repo.getProfile(user.id).catch(() => null),
  ]);
  const lessonMeta = lesson?.meta ?? null;
  const schoolName =
    ((profile as { settings?: Record<string, unknown> } | null)?.settings?.timetable as { schoolName?: string } | undefined)
      ?.schoolName ?? "";

  /* حالة الوثيقة (P2.1-C): طباعة المسودة تظل ممكنة (زر المتصفح) لكنها
     موسومة بلا لبس — لا تُطبع وثيقة تحتاج مراجعة كأنها نهائية */
  /* تتبع رقمي (اقتراح الأستاذ): QR نحو صفحة الدرس — بلا خدمة خارجية */
  const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://nibras-edu.vercel.app";
  /* ذاكرة QR على مستوى المثيل: الرابط ثابت لكل درس، فلا يُعاد رسمه لكل فتح */
  const qrKey = resource.lessonId ?? "";
  let qrDataUrl = QR_CACHE.get(qrKey) ?? "";
  if (qrKey && !qrDataUrl) {
    qrDataUrl =
      (await QRCode.toDataURL(`${APP_URL}/lessons/${qrKey}`, {
        width: 160,
        margin: 1,
        color: { dark: "#0e211d", light: "#ffffff" },
      }).catch(() => "")) || "";
    if (qrDataUrl) QR_CACHE.set(qrKey, qrDataUrl);
  }

  const status = deriveDocumentStatus(resource.content);
  const needsBanner = status.status === "needs_review";
  /* D-1: ورقة تحصيلي مولَّدة لم يعتمدها الأستاذ تُطبع موسومة دائمًا
     (الشريط أعلاه مخفي عند الطباعة في أوراق الاختبار، فلا يكفي وحده) */
  const draftMark = isExamPaper ? printDraftMark(resource.content) : null;

  /* المذكرات تُحلَّل بمخططها قبل العرض. القاعدة الميدانية: لا «Application
     error» ولا 500 بين يدي أستاذ معه قسم — إن كان المحتوى المخزون منحرفًا
     (صيغة أقدم/انحراف مخطط) نُظهر ورقة مراجعة واضحة بدل الانهيار.
     كان هنا `.parse()` مباشرة → 500 في الإنتاج (قياس جولة الأستاذ 2026-10-12). */
  const planParsed =
    parsedType.data === "lesson_plan" ? lessonPlanContentSchema.safeParse(resource.content) : null;
  if (parsedType.data === "lesson_plan" && planParsed && !planParsed.success) {
    return (
      <BrokenDocSheet
        title={resource.title || resourceTypeLabels[parsedType.data]}
        lessonId={resource.lessonId}
        issues={planParsed.error.issues.slice(0, 4).map((i) => {
          const where = i.path.length ? i.path.join(" ← ") : "المحتوى";
          return `${where}: ${i.code === "invalid_enum_value" ? "قيمة غير معروفة" : i.code === "invalid_type" ? "بنية غير متوقعة" : i.message}`;
        })}
      />
    );
  }
  const planContent = planParsed?.success ? planParsed.data : null;

  return (
    <div data-paper className={`${amiri.variable} min-h-screen bg-sand-100 py-6 print:bg-white print:py-0`} dir="rtl">
      <div className="mx-auto max-w-[820px] px-4 print:max-w-none print:px-0">
        <PrintTrigger className="mb-4" />
        {isExamPaper ? (
          <div className="no-print mb-4 flex flex-wrap items-center justify-center gap-3 rounded-xl border border-brand-200 bg-white p-3 text-sm font-bold">
            <a className="text-brand-800 underline" href={`/exam-builder/paper/${resource.id}`}>عودة إلى محرر ورقة الاختبار</a>
            <a className="text-brand-800 underline" href={`/api/export/docx/assessment/${resource.id}?draft=1${includeAnswerKey ? "&answerKey=1" : ""}`}>تنزيل هذه النسخة Word</a>
            <BackupVariantButton resourceId={resource.id} />
            <span className="text-xs font-normal text-ink-500">حفظ كـ PDF: ألغِ «الترويسات والتذييلات» حتى لا يظهر رابط المنصة. ترقيم الصفحات في تذييل الورقة.</span>
          </div>
        ) : null}
        {draftMark ? (
          <div
            data-print-draft-mark
            role="note"
            className="mb-3 rounded-md border border-dashed border-ink-500 px-3 py-1 text-center text-xs font-bold text-ink-700 print:mb-2 print:border-black print:text-black"
          >
            {draftMark}
          </div>
        ) : null}
        {needsBanner ? (
          <div
            className={`mb-4 rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50 p-4 text-center text-sm font-bold text-amber-900 print:mb-3 ${isExamPaper ? "print:hidden" : ""}`}
            role="alert"
          >
            ⚠ {DRAFT_BANNER_TEXT}
            {status.issues.length > 0 ? (
              <ul className="mt-2 list-inside list-disc text-right text-xs font-semibold">
                {status.issues.map((issue, i) => (
                  <li key={i}>{issue}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        <div
          className={`print-sheet ${isExamPaper ? "bg-white p-0 shadow-soft" : "rounded-2xl border border-sand-200 bg-white p-8 shadow-soft md:p-10"} print:rounded-none print:border-0 print:p-0 print:shadow-none`}
          style={{ fontFamily: "var(--font-amiri), 'Noto Naskh Arabic', serif" }}
        >
          <div className="no-print" style={{ position: "sticky", top: 0, zIndex: 9, background: "#f0fdfa", border: "0.4mm solid #0d9488", borderRadius: 10, padding: "8px 14px", display: isExamPaper ? "none" : "flex", gap: 10, alignItems: "center", justifyContent: "center", marginBottom: "3mm" }}>
            <a href="?mode=daily" style={{ fontWeight: 800, color: mode === "daily" ? "#111" : "#0f766e", textDecoration: mode === "daily" ? "underline" : "none" }}><SheetIcon className="inline size-4" /> بطاقة القسم — اليومية (صفحة A4 واحدة)</a>
            <a href="?mode=official" style={{ fontWeight: 800, color: mode === "official" ? "#111" : "#0f766e", textDecoration: mode === "official" ? "underline" : "none" }}><BookIcon className="inline size-4" /> المذكرة — الورقة الرسمية (نموذج الأستاذ)</a>
            <a href="?" style={{ fontWeight: 800, color: mode === "daily" || mode === "official" ? "#0f766e" : "#111", textDecoration: mode === "" ? "underline" : "none" }}><BookIcon className="inline size-4" /> الملف التحضيري الكامل</a>
          </div>
          {mode === "official" ? (
            /* رأيي الذي اعتمده الأستاذ 2026-10-16: ترقيم الصفحات («1 / 6» كصورته)
               لا تستطيع نافذة الطباعة حقنه من داخل الصفحة في كروميوم — الطريق
               الصادق الوحيد: ترويسات المتصفح نفسها، بهامش 12مم يحملها بلا تراكب */
            <p className="no-print" style={{ fontSize: "11px", color: "#7a5b12", background: "#fff8e1", border: "0.3mm solid #b8860b", borderRadius: 8, padding: "6px 10px", textAlign: "center", marginBottom: "3mm" }}>
              لترقيم الصفحات في ملف الـPDF («1 / 6» كما في ورقتك): في نافذة الطباعة ← «المزيد من الإعدادات» ← فعّل «الترويسات والتذييلات» مرة واحدة — يحمل الملفُ الرقمَ في تذييل كل صفحة.
            </p>
          ) : null}
          {/* ارتجاع فوري عند النقر: فتح الملف الكامل يستغرق ثواني خادمًا —
              لا يجوز أن يشعر الأستاذ أن الزر «لا يستجيب» (بلاغ 2026-10-14) */}
          <script
            dangerouslySetInnerHTML={{
              __html:
"document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('a.prep-toggle'):null;if(!a)return;e.preventDefault();var ov=document.getElementById('prep-overlay');if(!ov){ov=document.createElement('div');ov.id='prep-overlay';ov.style.cssText='position:fixed;inset:0;background:rgba(246,243,236,.92);display:flex;align-items:center;justify-content:center;z-index:99;font-family:inherit';ov.innerHTML='<div style=&quot;border:0.6mm solid #000;background:#fff;padding:6mm 10mm;font-weight:800;font-size:14px&quot;>⏳ جارٍ فتح الملف… ثوانٍ</div>';document.body.appendChild(ov);}setTimeout(function(){location.href=a.href;},150);},true);",
            }}
          />
          {mode === "daily" && parsedType.data === "lesson_plan" ? (
            <DailySheet content={planContent!} school={schoolName} comfort={mode === "daily" && comfortOn} wilaya={user.wilaya} />
          ) : mode === "official" && parsedType.data === "lesson_plan" ? (
            /* نموذج الأستاذ 2026-10-15: ورقة A4 عمودية بهيئة المذكرة الرسمية
               (بطاقة معلومات + أشرطة كفاءات + جدول أربعة أعمدة + إدماج جزئي
               + مصطلحات بمربعات تأشير) — تُبنى من المخزون وحده */
            <OfficialMemoSheet
              content={planContent!}
              school={schoolName || user.school || undefined}
              wilaya={user.wilaya}
              teacherName={[user.firstName, user.lastName].filter(Boolean).join(" ") || undefined}
            />
          ) : parsedType.data === "lesson_plan" ? (
            <PrepCards content={planContent!} school={schoolName} />
          ) : (
          <PrintDocument
            type={parsedType.data}
            content={resource.content}
            teacher={{
              name: [user.firstName, user.lastName].filter(Boolean).join(" ") || undefined,
              wilaya: user.wilaya,
              school: user.school,
            }}
            lessonMeta={
              lessonMeta
                ? {
                    subject: lessonMeta.subject,
                    level: lessonMeta.level,
                    unit: lessonMeta.unit,
                    sequence: lessonMeta.sequence,
                    title: lessonMeta.title,
                    durationMin: lessonMeta.durationMin,
                  }
                : null
            }
            qrDataUrl={qrDataUrl}
            includeAnswerKey={includeAnswerKey}
          />
          )}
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
