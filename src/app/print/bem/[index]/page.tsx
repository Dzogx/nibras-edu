import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { BEM_SITUATIONS } from "@/data/bem-exams";
import { PrintTrigger } from "@/components/export/print-trigger";
import { GovHeader, InfoGrid, TitleBand, FormalSignature, FormalFooter, INTEGRATION_RUBRIC_PRINT } from "@/components/export/formal-sheet";
import type { Metadata } from "next";

import { Amiri } from "next/font/google";

const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-amiri",
});

function pdfFileName(raw: string): string {
  return raw.replace(/[:：/\\?*"<>|]/g, " -").replace(/\s{2,}/g, " ").trim().slice(0, 90);
}

/** عنوان ديناميكي — اسم ملف PDF عند الحفظ */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ index: string }>;
}): Promise<Metadata> {
  const i = (await params).index;
  const situation = BEM_SITUATIONS[Number(i)];
  if (!situation) return { title: "ورقة تدريب" };
  return {
    title: { absolute: pdfFileName(`ورقة تدريب BEM - ${situation.subject} - دورة ${situation.year}`) },
  };
}

/**
 * ورقة تدريب من وضعية شهادة حقيقية — تُطبع للتلميذ:
 * ترويسة حكومية + السياق + السندات + التعليمة + مساحة إجابة مسطرة،
 * ثم صفحة أستاذ بشبكة المعايير الرسمية.
 */
export default async function BemPracticePage({
  params,
}: {
  params: Promise<{ index: string }>;
}) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");

  const i = Number((await params).index);
  const situation = BEM_SITUATIONS[i];
  if (!situation) notFound();

  const sources = situation.sources
    .split(/(?=\d\s*[-–—])|(?=\d\))/)
    .map((s) => s.trim())
    .filter(Boolean);
  const answerLines = 22;

  return (
    <div data-paper className={`${amiri.variable} min-h-screen bg-sand-100 py-6 print:bg-white print:py-0`} dir="rtl">
      <div className="mx-auto max-w-[820px] px-4 print:max-w-none print:px-0">
        <PrintTrigger className="mb-4" title={`ورقة تدريب — دورة ${situation.year} (${situation.subject})`} />
        <div
          className="print-sheet rounded-2xl border border-sand-200 bg-white p-8 shadow-soft md:p-10"
          style={{ fontFamily: "var(--font-amiri), 'Noto Naskh Arabic', serif" }}
        >
          <GovHeader teacher={{ name: [user.firstName, user.lastName].filter(Boolean).join(" ") || undefined, wilaya: user.wilaya, school: user.school }} />
          <InfoGrid
            rows={[
              { label: "المادة", value: situation.subject },
              { label: "المستوى", value: "السنة الرابعة متوسط" },
              { label: "المدة المقترحة", value: "60 دقيقة" },
              { label: "المقطع", value: "وضعية إدماجية — تدريب على الشهادة" },
              { label: "الوضعية", value: `دورة ${situation.year} الرسمية` },
              { label: "التاريخ", value: "….... / ….... / 2026" },
            ]}
          />
          <TitleBand>ورقة تدريب — وضعية إدماجية من امتحان شهادة التعليم المتوسط (دورة {situation.year})</TitleBand>

          <div className="mt-4 rounded-lg border border-[#e4dcc3] border-r-4 border-r-[#046a38] bg-[#faf8f1] p-4">
            <p className="text-[13px] font-bold text-[#046a38]">الوضعية:</p>
            <p className="mt-1 text-[14px] leading-8">{situation.context}</p>
          </div>

          <div className="mt-4">
            <p className="mb-1.5 text-[13px] font-bold text-[#046a38]">السندات:</p>
            <ol className="list-decimal space-y-1.5 pe-5 text-[13px] leading-7">
              {sources.map((src, j) => (
                <li key={j}>{src}</li>
              ))}
            </ol>
            {[...sources, situation?.context ?? "", situation?.instruction ?? ""].join(" ").match(/\.{3}|…/) ? (
              <p className="mt-1 text-[10.5px] font-bold text-[#b45309]">
                ◆ سند/نص مقتطف: ما حُذف بالنقاط يُستكمل من حولية الشهادة الرسمية — المنصة لا تُكمل عنك نصًا رسميًا.
              </p>
            ) : null}
          </div>

          <div className="mt-4 rounded-lg border-2 border-[#c9a227] bg-[#faf8f1] p-3.5 text-center">
            <p className="text-[14px] font-bold leading-8">{situation.instruction}</p>
          </div>

          <div className="mt-4">
            <p className="mb-1 text-[12px] font-bold text-ink-500">الإجابة:</p>
            <div className="space-y-[1.55rem] pt-2">
              {Array.from({ length: answerLines }).map((_, j) => (
                <div key={j} className="border-b border-dotted border-gray-400" aria-hidden />
              ))}
            </div>
          </div>

          <FormalSignature teacher={{ name: [user.firstName, user.lastName].filter(Boolean).join(" ") || undefined }} />
          <FormalFooter />

          {/* صفحة الأستاذ: شبكة المعايير الرسمية */}
          <div className="print-break" />
          <h2 className="mt-2 border-b-2 border-[#c9a227] pb-1 text-base font-black text-[#046a38]">
            شبكة التصحيح — نسخة الأستاذ (لا تُوزَّع مع الورقة)
          </h2>
          <p className="mt-1.5 text-[12px] text-ink-600">
            التقييم بالمعايير الأربعة الرسمية — كل معيار من 5 نقاط (المجموع 20). عناصر الإجابة تُستخلص من
            السندات والمكتسبات وفق {situation.topics.join("، ")}.
          </p>
          <table className="mt-3 w-full border-collapse text-[12px]">
            <thead>
              <tr className="bg-[#046a38] text-white">
                <th className="border border-gray-300 p-2">المعيار</th>
                <th className="border border-gray-300 p-2">المؤشرات</th>
                <th className="border border-gray-300 p-2">النقطة</th>
              </tr>
            </thead>
            <tbody>
              {INTEGRATION_RUBRIC_PRINT.map((c) => (
                <tr key={c.name}>
                  <td className="border border-gray-300 p-2 font-bold text-[#046a38]">{c.name}</td>
                  <td className="border border-gray-300 p-2 leading-6">{c.indicators}</td>
                  <td className="border border-gray-300 p-2 text-center">… / 5</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-center text-[13px] font-bold">المجموع: ……… / 20</p>
        </div>
      </div>
    </div>
  );
}

export const dynamic = "force-dynamic";
