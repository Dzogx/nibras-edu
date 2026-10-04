import * as React from "react";
import type { LessonPlanContent } from "@/schemas/lesson";

/* ============================================================
 * الأقسام المعيارية لمذكرة المفتش (2026-10-04):
 * الكفاءتان، الانطلاقية مقابل الجزئية، الجدول المنهجي، الخطاطة،
 * التقويم الصريح، النشاط المنزلي، الكفاءة العرضية، تركيز BEM.
 * تُعرض فقط الحقول الممتلئة — التوافق الخلفي محفوظ.
 * ============================================================ */

export function InspectorSections({ content }: { content: LessonPlanContent }) {
  const dm = content.dailyMemo;
  const rows: { label: string; node: React.ReactNode }[] = [];
  if (content.competencyGlobal) rows.push({ label: "الكفاءة الشاملة (للمقطع)", node: <p>{content.competencyGlobal}</p> });
  if (content.competencyFinal) rows.push({ label: "الكفاءة الختامية (للوضعية)", node: <p>{content.competencyFinal}</p> });
  if (content.segmentLaunchSituation)
    rows.push({
      label: "الوضعية المشكلة الانطلاقية (للمقطع ككل — تُطرح مرة واحدة)",
      node: (
        <>
          <p>{content.segmentLaunchSituation}</p>
          <p className="mt-1 text-[10px] opacity-70">تُحل تدريجيًا عبر الوضعيات التعلمية للمقطع.</p>
        </>
      ),
    });
  if (dm?.entrySituation)
    rows.push({ label: "الوضعية المشكلة الجزئية (لهذا الدرس — مشتقة من الانطلاقية)", node: <p>{dm.entrySituation}</p> });
  if (content.methodologyTable?.steps?.length)
    rows.push({
      label: content.methodologyTable.title || "الجدول المنهجي المرجعي",
      node: (
        <ol className="space-y-0.5">
          {content.methodologyTable.steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      ),
    });
  if (content.summaryDiagram) rows.push({ label: "خطاطة التركيب", node: <pre className="whitespace-pre-wrap">{content.summaryDiagram}</pre> });
  if (content.evaluation?.formative?.length || content.evaluation?.summative?.length)
    rows.push({
      label: "التقويم: مرحلي وختامي",
      node: (
        <>
          {content.evaluation?.formative?.length ? (
            <p>
              <b>مرحلي:</b> {content.evaluation.formative.join(" · ")}
            </p>
          ) : null}
          {content.evaluation?.summative?.length ? (
            <p className="mt-0.5">
              <b>ختامي:</b> {content.evaluation.summative.join(" · ")}
            </p>
          ) : null}
        </>
      ),
    });
  if (content.homework) rows.push({ label: "النشاط المنزلي", node: <p>{content.homework}</p> });
  if (content.transversalCompetency) rows.push({ label: "الكفاءة العرضية (القيم والمواقف)", node: <p>{content.transversalCompetency}</p> });
  if (content.bemFocus) rows.push({ label: "تركيز شهادة التعليم المتوسط", node: <p>{content.bemFocus}</p> });
  if (rows.length === 0) return null;
  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <div key={i} className="rounded-lg border border-sand-200 bg-sand-50/60 p-2 text-[11px] leading-relaxed">
          <p className="mb-0.5 text-[10.5px] font-black text-brand-800">{r.label}</p>
          {r.node}
        </div>
      ))}
    </div>
  );
}
