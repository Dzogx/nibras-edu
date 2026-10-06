import * as React from "react";
import type { LessonPlanContent } from "@/schemas/lesson";
import { CapIcon } from "./mini-icons";

/* ============================================================
 * بطاقة المفتش (2026-10-05): رأسٌ وذيلٌ بترتيب المواصفة الرسمية:
 * الرأس (الكفاءتان/الوضعيتان/المنهجية) قبل سير الحصة،
 * الذيل (الخطاطة/التقويم/المنزلي/العرضية/BEM) بعد المفاهيم والخلاصة.
 * شاشة: بطاقات قابلة للطي — طباعة: حدود سوداء رفيعة بلا خلفيات.
 * ============================================================ */

type Variant = "screen" | "print";

function Box({ label, children, variant }: { label: string; children: React.ReactNode; variant: Variant }) {
  if (variant === "print")
    return (
      <div style={{ border: "0.25mm solid #000", padding: "1mm 1.5mm", marginBottom: "1mm", breakInside: "avoid" }}>
        <p style={{ fontSize: "8.5pt", fontWeight: 800, margin: 0 }}>{label}</p>
        <div style={{ fontSize: "8.5pt" }}>{children}</div>
      </div>
    );
  return (
    <div className="rounded-lg border border-sand-200 bg-sand-50/60 p-2 text-[11px] leading-relaxed">
      <p className="mb-0.5 text-[10.5px] font-black text-brand-800">{label}</p>
      {children}
    </div>
  );
}

export function InspectorHead({ content, variant = "screen" }: { content: LessonPlanContent; variant?: Variant }) {
  const dm = content.dailyMemo;
  const rows: { label: string; node: React.ReactNode }[] = [];
  if (content.competencyGlobal) rows.push({ label: "الكفاءة الشاملة (للمقطع)", node: <p>{content.competencyGlobal}</p> });
  if (content.competencyFinal) rows.push({ label: "الكفاءة الختامية (للوضعية)", node: <p>{content.competencyFinal}</p> });
  if (content.segmentLaunchSituation)
    rows.push({
      label: "الوضعية المشكلة الانطلاقية (للمقطع ككل — تُطرح مرة واحدة وتُحل تدريجيًا)",
      node: <p>{content.segmentLaunchSituation}</p>,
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
  if (rows.length === 0) return null;
  const inner = <div className={variant === "screen" ? "space-y-2" : ""}>{rows.map((r, i) => <Box key={i} label={r.label} variant={variant}>{r.node}</Box>)}</div>;
  if (variant === "print") return <div>{inner}</div>;
  return (
    <details className="group">
      <summary className="cursor-pointer rounded-xl border border-brand-200 bg-brand-50/60 px-3 py-2 text-xs font-black text-brand-900">
        <CapIcon className="inline size-4" /> بطاقة المفتش — الرأس: الكفاءتان والوضعيتان والمنهجية ({rows.length} أقسام)
      </summary>
      <div className="mt-2 space-y-2">{inner}</div>
    </details>
  );
}

export function InspectorTail({ content, variant = "screen" }: { content: LessonPlanContent; variant?: Variant }) {
  const rows: { label: string; node: React.ReactNode }[] = [];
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
  if (content.transversalCompetency) rows.push({ label: "الكفاءة العرضية (القيم والمواقف المستخلصة)", node: <p>{content.transversalCompetency}</p> });
  if (content.bemFocus) rows.push({ label: "تركيز شهادة التعليم المتوسط", node: <p>{content.bemFocus}</p> });
  if (rows.length === 0) return null;
  const inner = <div className={variant === "screen" ? "space-y-2" : ""}>{rows.map((r, i) => <Box key={i} label={r.label} variant={variant}>{r.node}</Box>)}</div>;
  if (variant === "print") return <div>{inner}</div>;
  return (
    <details className="group">
      <summary className="cursor-pointer rounded-xl border border-brand-200 bg-brand-50/60 px-3 py-2 text-xs font-black text-brand-900">
        <CapIcon className="inline size-4" /> بطاقة المفتش — الذيل: الخطاطة والتقويم والمنزلي والقيم ({rows.length} أقسام)
      </summary>
      <div className="mt-2 space-y-2">{inner}</div>
    </details>
  );
}
