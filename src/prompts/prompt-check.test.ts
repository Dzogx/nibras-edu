import { describe, expect, it } from "vitest";
import { buildLessonPlanPrompt } from "./lesson-plan";
import { objectivesDemo, competencyDemo } from "@/lib/ai/demo-engine";
import type { LessonMeta } from "@/schemas/lesson";
import { topStrategyForMeta } from "@/lib/strategies/recommend";

describe("حقن الولاية في مطالبة المذكرة", () => {
  it("المطالبة تتضمن مرتكزات الولاية وتوجيه البنية لا النسخ", () => {
    const meta: LessonMeta = {
      country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الأولى متوسط",
      subject: "الجغرافيا", unit: "المجال الجغرافي", sequence: "الأرض في الفضاء",
      domain: "", title: "الأرض في الفضاء", situationType: "learning",
      situationKind: "cognitive", durationMin: 55, learnerCount: 32, region: "وهران",
    };
    const spec = buildLessonPlanPrompt({
      meta, objectives: objectivesDemo(meta), competency: competencyDemo(meta),
      strategy: topStrategyForMeta({ subject: meta.subject, level: meta.level, title: meta.title, unit: meta.unit, situationKind: "cognitive" }).strategy,
    });
    // مرتكزات وهران موجودة
    expect(spec.user).toContain("ولاية وهران");
    expect(spec.user).toContain("مرجاجو");
    expect(spec.user).toContain("واقع المتعلمين");
    // إعادة التأطير: البنية لا المحتوى
    expect(spec.user).toContain("البنية الرسمية للوضعية المشكلة");
    expect(spec.user).toContain("لا تنسخ محتواها");
    // بلا ولاية: لا قسم للمنطقة
    const spec2 = buildLessonPlanPrompt({
      ...{ meta: { ...meta, region: undefined } },
      objectives: objectivesDemo(meta), competency: competencyDemo(meta),
      strategy: "case_study",
    });
    expect(spec2.user).not.toContain("واقع المتعلمين — ولاية");
    // الخصوصيات تتصدر
    const spec3 = buildLessonPlanPrompt({
      meta: { ...meta, regionNotes: "أحياء شعبية قرب الميناء" },
      objectives: objectivesDemo(meta), competency: competencyDemo(meta),
      strategy: "case_study",
    });
    expect(spec3.user).toContain("أحياء شعبية قرب الميناء");
    expect(spec3.user).toContain("أولوية قصوى");
  });
});
