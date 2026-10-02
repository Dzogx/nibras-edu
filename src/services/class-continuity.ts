/**
 * استمرارية القسم (إغلاق الحلقة Remediation → Next Lesson) — قرار الأستاذ 2026-10-02.
 * الحلقة تُغلق ببيانات حقيقية لا بنص: كيان تشخيص مستقل (kind=diagnosis)،
 * لقطة معالجة تشير إليه (remediationMeta.diagnosisId)، والحصة التالية تقرأ
 * آخر معالجة/تشخيص للقسم نفسه من المخزن الدائم وتحمل provenance بالمعرّفات
 * في content.continuity + هدف تعزيز حتمي موجّه للمعيار الأضعف.
 * لا شيء هنا يُستمد من تاريخ المحادثة.
 */
import type { LessonMeta, LessonPlanContent } from "@/schemas/lesson";

export interface ClassContinuity {
  prevLessonId: string;
  prevRemediationId: string;
  prevDiagnosisId?: string;
  prevAssessmentId?: string;
  weakestKey?: string;
  weakestCriterion?: string;
  weakestAvg?: number;
  weakCount?: number;
  capturedAt: string;
}

/** مقطع مطالبة حتمي: الذاكرة التشغيلية للقسم كما هي، بلا سؤال الأستاذ */
export function continuityPromptSection(c: ClassContinuity): string {
  return (
    `\n## ═══ استمرارية القسم (من الذاكرة التشغيلية الدائمة — لا تسأل الأستاذ عنها) ═══\n` +
    `- آخر مذكرة معالجة لهذا القسم: ${c.prevRemediationId}\n` +
    `- مبنية على تشخيص: ${c.prevDiagnosisId ?? "غير مسجل"} لتقويم: ${c.prevAssessmentId ?? "غير مسجل"}\n` +
    `- أضعف معيار عند القسم: «${c.weakestCriterion ?? "غير محدد"}» (متوسط ${c.weakestAvg ?? "؟"}، ضعاف: ${c.weakCount ?? "؟"})\n` +
    `- مطلب ملزم: ضمّن هذه الحصة هدفًا ونشاط تعزيز يعالجان هذا المعيار صراحةً، واذكر المعيار باسمه في نص الهدف.\n`
  );
}

/** ختم حتمي في محتوى الحصة: provenance بالمعرّفات + هدف تعزيز موجّه للمعيار الأضعف */
export function applyClassContinuity(
  plan: LessonPlanContent,
  c: ClassContinuity | null,
): void {
  if (!c || !c.weakestCriterion) return;
  (plan as Record<string, unknown>).continuity = {
    prevLessonId: c.prevLessonId,
    prevRemediationId: c.prevRemediationId,
    prevDiagnosisId: c.prevDiagnosisId,
    prevAssessmentId: c.prevAssessmentId,
    weakestKey: c.weakestKey,
    weakestCriterion: c.weakestCriterion,
    weakestAvg: c.weakestAvg,
    capturedAt: c.capturedAt,
  };
  const obj = {
    text: `تعزيز الاستمرارية: توظيف ما عولج في مذكرة المعالجة ${c.prevRemediationId.slice(0, 8)} حول معيار «${c.weakestCriterion}» في وضعية جديدة.`,
    bloom: "apply" as const,
  };
  plan.objectives = plan.objectives ?? { cognitive: [], skill: [], affective: [] };
  const skill = plan.objectives.skill ?? [];
  if (!skill.some((o) => o.text.includes("تعزيز الاستمرارية"))) skill.push(obj);
  plan.objectives.skill = skill;
}

/** قراءة الحالة من المخزن الدائم: آخر معالجة لقسم المعلم نفسه (نفس المادة والمقطع) */
export async function loadClassContinuity(
  userId: string,
  meta: LessonMeta,
  repo: {
    listLessons: (uid: string) => Promise<{ id: string; meta?: unknown }[]>;
    listKindRows: (uid: string, kinds: string[]) => Promise<
      { id: string; lessonId: string | null; kind: string | null; content: unknown }[]
    >;
  },
): Promise<ClassContinuity | null> {
  try {
    const lessons = await repo.listLessons(userId);
    const classIds = new Set(
      lessons
        .filter((l) => {
          const m = (l.meta ?? {}) as Record<string, unknown>;
          return m.subject === meta.subject && String(m.unit ?? "") === String(meta.unit ?? "");
        })
        .map((l) => l.id),
    );
    if (classIds.size === 0) return null;
    const rows = await repo.listKindRows(userId, ["remediation", "diagnosis"]);
    const rem = rows.find((r) => r.kind === "remediation" && r.lessonId && classIds.has(r.lessonId));
    if (!rem) return null;
    const content = (rem.content ?? {}) as Record<string, unknown>;
    const snap = (content.remediationMeta ?? {}) as Record<string, unknown>;
    const weakest = (snap.weakest ?? {}) as Record<string, unknown>;
    const avgs = (snap.criteriaAvgs ?? []) as { key?: string; avg?: number }[];
    const wAvg = avgs.find((a) => a.key === weakest.key)?.avg;
    return {
      prevLessonId: rem.lessonId as string,
      prevRemediationId: rem.id,
      prevDiagnosisId: (snap.diagnosisId as string) ?? undefined,
      prevAssessmentId: (snap.assessmentId as string) ?? undefined,
      weakestKey: (weakest.key as string) ?? undefined,
      weakestCriterion: (weakest.label as string) ?? undefined,
      weakestAvg: wAvg,
      weakCount: (snap.weakCount as number) ?? undefined,
      capturedAt: new Date().toISOString(),
    };
  } catch {
    return null; /* الاستمرارية تعزيز لا شرط: فشل القراءة لا يكسر التوليد */
  }
}
