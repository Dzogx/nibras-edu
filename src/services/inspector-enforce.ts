import type { LessonPlanContent } from "@/schemas/lesson";
import type { LessonMeta } from "@/schemas/lesson";
import { methodologyProfileFor, levelDifferentiationNote } from "@/data/methodology-profiles";
import { getCompetencyData } from "@/data/competencies";
import { levelShortFromName } from "@/data/strategy-labels";
import { REFERENCE_SITUATIONS } from "@/data/reference-situations";
import { getSituations } from "@/data/situations";

/* ============================================================
 * فرض معيار المفتش حتميًا على المخرَج (مسارا AI والمحلي):
 * الأقسام الثابتة تُستكمل من المصادر الرسمية لا من تذوق النموذج.
 * ============================================================ */
const REF_SUBJ: Record<string, string> = { التاريخ: "history", الجغرافيا: "geography", "التربية المدنية": "civics" };
const SUB_CODE: Record<string, string> = { التاريخ: "sub-hist", الجغرافيا: "sub-geo", "التربية المدنية": "sub-civ" };

/** الوضعية الانطلاقية الرسمية للمقطع من بنك المراجع (kind=launch) إن وجدت */
function officialSegmentLaunch(meta: LessonMeta): string {
  const lv = levelShortFromName(meta.level);
  const topics = new Set(getSituations(lv, SUB_CODE[meta.subject] ?? "", meta.unit ?? "").map((t) => t.title));
  const hit = REFERENCE_SITUATIONS.find(
    (r) => r.level === lv && r.subject === (REF_SUBJ[meta.subject] ?? "") && r.kind === "launch" && topics.has(r.topic ?? ""),
  );
  return hit?.text ?? "";
}

export function enforceInspectorStandard(
  plan: LessonPlanContent,
  meta: LessonMeta,
  officialLaunch?: string,
): void {
  const profile = methodologyProfileFor(meta.subject);
  if (profile) {
    if (!plan.methodologyTable?.steps?.length) {
      plan.methodologyTable = { title: profile.methodologyTitle, steps: profile.steps };
    }
    if (!plan.transversalCompetency) plan.transversalCompetency = profile.values.join("، ");
  }
  const official = getCompetencyData(levelShortFromName(meta.level), meta.subject, meta.unit ?? "");
  if (!plan.competencyGlobal) plan.competencyGlobal = official.comprehensive;
  if (!plan.competencyFinal) plan.competencyFinal = official.final || plan.competency?.target || "";
  if (!plan.segmentLaunchSituation && officialLaunch) plan.segmentLaunchSituation = officialLaunch;
  if (!plan.segmentLaunchSituation) plan.segmentLaunchSituation = officialSegmentLaunch(meta);
  if (!plan.segmentLaunchSituation) {
    /* لا نص رسمي للإطلاقية في هذا المقطع — توليد معياري من الكفاءة الشاملة الرسمية (يجيزه_spec) */
    plan.segmentLaunchSituation =
      `وضعية إطلاقية للمقطع (مولّدة معياريًا): في سياق مقطع «${meta.unit}»، يعيش المتعلمون مواقف تستدعي ${official.comprehensive.slice(0, 140)}… فكيف نربط هذه الكفاءة بواقعهم؟ تُحل هذه الإشكالية تدريجيًا عبر الوضعيات التعلمية للمقطع، ومنها وضعية درسنا الحالي.`;
  }
  if (!plan.summaryDiagram) {
    plan.summaryDiagram = `[${meta.unit}] ← [${meta.title}] ← المفاهيم: ${
      (plan.keyTerms ?? []).slice(0, 3).map((t) => t.term).join("، ") || "مفاهيم الدرس"
    } ← المنتوج: [${plan.dailyMemo?.product || "أثر كتابي كامل"}]`;
  }
  if (!plan.evaluation?.formative?.length || !plan.evaluation?.summative?.length) {
    plan.evaluation = {
      formative: plan.evaluation?.formative?.length
        ? plan.evaluation.formative
        : (plan.dailyMemo?.instructions ?? []).slice(0, 2).map((i) => i.text).filter(Boolean),
      summative: plan.evaluation?.summative?.length
        ? plan.evaluation.summative
        : [plan.dailyMemo?.integrationSituation || plan.dailyMemo?.product || ""].filter(Boolean),
    };
  }
  if (!plan.homework) {
    plan.homework = `أنجز(ي) بطاقة من خمسة أسطر حول «${meta.title}»: عرّف المفهومين الرئيسيين ثم اربطهما بواقع ولايتك.`;
  }
  if (meta.level.includes("الرابعة") && !plan.bemFocus) {
    plan.bemFocus = levelDifferentiationNote(meta.level);
  }
}
