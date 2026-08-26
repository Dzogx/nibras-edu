import { describe, expect, it } from "vitest";
import { validateLessonPlan } from "./pedagogical";
import { lessonPlanContentSchema, type LessonPlanContent } from "@/schemas/lesson";
import { lessonPlanDemo, objectivesDemo, competencyDemo } from "@/lib/ai/demo-engine";

const meta = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: "السنة الثانية متوسط",
  subject: "علوم الطبيعة والحياة",
  unit: "التغذية",
  sequence: "",
  domain: "",
  title: "الوجبة المتوازنة",
  durationMin: 55,
  learnerCount: 32,
};

function makePlan(overrides: Partial<Record<string, unknown>> = {}): LessonPlanContent {
  const base = lessonPlanDemo({
    meta,
    objectives: objectivesDemo(meta),
    competency: competencyDemo(meta),
    strategy: "inquiry_based",
  });
  const merged = { ...base, ...overrides };
  return lessonPlanContentSchema.parse(merged);
}

describe("طبقة التحقق التربوي", () => {
  it("تعطي مذكرة المحرك درجة عالية مع نقاط قوة", () => {
    const score = validateLessonPlan(makePlan());
    expect(score.score).toBeGreaterThanOrEqual(70);
    expect(score.strengths.length).toBeGreaterThan(0);
    expect(score.weaknesses.length).toBe(0);
  });

  it("تكشف غياب الأهداف", () => {
    const score = validateLessonPlan(
      makePlan({ objectives: { cognitive: [], skill: [], affective: [] } }),
    );
    expect(score.weaknesses).toContain("لا توجد أهداف تعليمية.");
    expect(score.score).toBeLessThan(80);
  });

  it("تكشف عدم تناسب الزمن", () => {
    const plan = makePlan();
    const tampered = {
      ...plan,
      phases: plan.phases.map((p) => ({ ...p, durationMin: 20 })),
    };
    const score = validateLessonPlan(tampered);
    expect(score.weaknesses.some((w) => w.includes("يختلف عن مدة الحصة"))).toBe(true);
  });

  it("تكشف غياب التقويم", () => {
    const plan = makePlan();
    const tampered = {
      ...plan,
      phases: plan.phases.map((p) => ({ ...p, assessment: "" })),
      assessment: "",
    };
    const score = validateLessonPlan(tampered);
    expect(score.weaknesses).toContain("لا يوجد تقويم في أي مرحلة.");
  });

  it("تقترح تحسينات لمذكرة ناقصة", () => {
    const score = validateLessonPlan(
      makePlan({ prerequisites: [], materials: [], keyTerms: [], summary: "" }),
    );
    expect(score.suggestions.length).toBeGreaterThan(0);
  });
});
