import { describe, expect, it } from "vitest";
import { applyClassContinuity, continuityPromptSection, type ClassContinuity } from "./class-continuity";
import type { LessonPlanContent } from "@/schemas/lesson";

const C: ClassContinuity = {
  prevLessonId: "L1", prevRemediationId: "RM-A", prevDiagnosisId: "D-A", prevAssessmentId: "A1",
  weakestKey: "toolsScore", weakestCriterion: "الاستعمال السليم لأدوات المادة", weakestAvg: 0.6, weakCount: 3,
  capturedAt: "2026-10-02T00:00:00Z",
};
const plan = () =>
  ({ objectives: { cognitive: [], skill: [], affective: [] }, dailyMemo: {} } as unknown as LessonPlanContent);

describe("استمرارية القسم (Remediation → Next Lesson)", () => {
  it("تختم provenance بالمعرّفات وهدف تعزيز حتمي باسم المعيار", () => {
    const p = plan();
    applyClassContinuity(p, C);
    const cont = (p as unknown as { continuity: Record<string, unknown> }).continuity;
    expect(cont.prevRemediationId).toBe("RM-A");
    expect(cont.prevDiagnosisId).toBe("D-A");
    expect(cont.prevAssessmentId).toBe("A1");
    expect(cont.weakestCriterion).toBe("الاستعمال السليم لأدوات المادة");
    expect(p.objectives.skill.some((o) => o.text.includes("الاستعمال السليم لأدوات المادة"))).toBe(true);
  });
  it("لا تكرار لهدف التعزيز عند تطبيق مزدوج، وبلا continuity لا ختم", () => {
    const p = plan();
    applyClassContinuity(p, C);
    applyClassContinuity(p, C);
    expect(p.objectives.skill.filter((o) => o.text.includes("تعزيز الاستمرارية")).length).toBe(1);
    const p2 = plan();
    applyClassContinuity(p2, null);
    expect((p2 as unknown as { continuity?: unknown }).continuity).toBeUndefined();
  });
  it("مقطع المطالبة يحمل المعيار والأمر الصريح ولا يسأل الأستاذ", () => {
    const t = continuityPromptSection(C);
    expect(t).toContain("الاستعمال السليم لأدوات المادة");
    expect(t).toContain("RM-A");
    expect(t).toContain("لا تسأل الأستاذ");
  });
});
