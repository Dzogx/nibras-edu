import { describe, expect, it } from "vitest";
import { buildLessonPlanPrompt } from "./lesson-plan";
import { objectivesDemo, competencyDemo } from "@/lib/ai/demo-engine";
import type { LessonMeta } from "@/schemas/lesson";
import { topStrategyForMeta } from "@/lib/strategies/recommend";

describe("حقن الولاية في مطالبة المذكرة", () => {
  it("المطالبة تتضمن مرتكزات الولاية وتوجيه البنية لا النسخ", async () => {
    const meta: LessonMeta = {
      country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الأولى متوسط",
      subject: "الجغرافيا", unit: "المجال الجغرافي", sequence: "المعالم والإحداثيات الجغرافية",
      domain: "", title: "المعالم والإحداثيات الجغرافية", situationType: "learning",
      situationKind: "cognitive", durationMin: 55, learnerCount: 32, region: "وهران",
    };
    const spec = await buildLessonPlanPrompt({
      meta, objectives: objectivesDemo(meta), competency: competencyDemo(meta),
      strategy: topStrategyForMeta({ subject: meta.subject, level: meta.level, title: meta.title, unit: meta.unit, situationKind: "cognitive" }).strategy,
    });
    // مرتكزات وهران موجودة
    expect(spec.user).toContain("ولاية وهران");
    expect(spec.user).toContain("مرجاجو");
    expect(spec.user).toContain("واقع المتعلمين");
    // أمثلة مرجعية من نفس الدرس (لا بنية عامة من درس آخر) + عدم النسخ
    expect(spec.user).toContain("وضعيات-مشكلات مرجعية حقيقية لنفس الدرس");
    expect(spec.user).toContain("«المعالم والإحداثيات الجغرافية»");
    expect(spec.user).toContain("دون نسخ حرفي");
    // قاعدة منع الخلط مع الوضعيات الشقيقة في المقطع
    expect(spec.user).toContain("قاعدة صارمة لعدم الخلط");
    expect(spec.user).toContain("المجموعات الكبرى على سطح الأرض");
    // بلا ولاية: لا قسم للمنطقة
    const spec2 = await buildLessonPlanPrompt({
      ...{ meta: { ...meta, region: undefined } },
      objectives: objectivesDemo(meta), competency: competencyDemo(meta),
      strategy: "case_study",
    });
    expect(spec2.user).not.toContain("واقع المتعلمين — ولاية");
    // الخصوصيات تتصدر
    const spec3 = await buildLessonPlanPrompt({
      meta: { ...meta, regionNotes: "أحياء شعبية قرب الميناء" },
      objectives: objectivesDemo(meta), competency: competencyDemo(meta),
      strategy: "case_study",
    });
    expect(spec3.user).toContain("أحياء شعبية قرب الميناء");
    expect(spec3.user).toContain("أولوية قصوى");
  });
});
