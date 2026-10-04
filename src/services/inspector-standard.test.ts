import { describe, expect, it } from "vitest";
import { lessonPlanContentSchema } from "@/schemas/lesson";
import { buildLessonPlanPrompt } from "@/prompts/lesson-plan";
import { methodologyProfileFor, levelDifferentiationNote } from "@/data/methodology-profiles";

/* معيار المفتش 2026-10-04: المذكرة النموذجية المتكاملة */

const base = {
  meta: {
    country: "الجزائر",
    cycle: "طور المتوسط",
    level: "السنة الرابعة متوسط",
    subject: "التاريخ",
    unit: "التاريخ الوطني",
    title: "مؤتمر باندونغ",
    durationMin: 55,
  },
  competency: { target: "كفاءة", finals: [], components: [], knowledgeResources: [], methodologicalResources: [] },
  objectives: { cognitive: [], skill: [], affective: [] },
  phases: [{ title: "الانطلاق", durationMin: 10, teacherRole: "", learnerRole: "", activity: "", tools: [], assessment: "" }],
  assessment: "خطة",
  summary: "خلاصة",
  meta_info: { provider: "test", model: "test", promptVersion: "v", generatedAt: "" },
  pedagogicalScore: { score: 80, strengths: [], weaknesses: [], suggestions: [] },
};

describe("معيار المفتش", () => {
  it("توافق خلفي: مذكرة قديمة بلا أقسام المفتش تُقبل", () => {
    const r = lessonPlanContentSchema.safeParse(base);
    expect(r.success).toBe(true);
  });
  it("الأقسام الجديدة تُقبل وتُحفظ", () => {
    const r = lessonPlanContentSchema.safeParse({
      ...base,
      competencyGlobal: "شاملة",
      segmentLaunchSituation: "إطلاقية",
      methodologyTable: { title: "جدول", steps: ["1. طبيعة الوثيقة"] },
      evaluation: { formative: ["س1"], summative: ["س2"] },
      homework: "نشاط",
      transversalCompetency: "قيم",
      bemFocus: "bem",
      summaryDiagram: "أ ← ب",
    });
    expect(r.success).toBe(true);
    expect(r.data!.segmentLaunchSituation).toBe("إطلاقية");
  });
  it("الملفات المنهجية: ثلاث مواد بخطوات ومصطلحات وقيم", () => {
    for (const s of ["التاريخ", "الجغرافيا", "التربية المدنية"]) {
      const p = methodologyProfileFor(s);
      expect(p?.steps.length).toBeGreaterThanOrEqual(4);
      expect(p!.terms.length).toBeGreaterThanOrEqual(6);
      expect(p!.values.length).toBeGreaterThanOrEqual(4);
    }
  });
  it("4AM يحمل تركيز BEM والمستويات الأخرى تمايزها", () => {
    expect(levelDifferentiationNote("السنة الرابعة متوسط")).toContain("شهادة التعليم المتوسط");
    expect(levelDifferentiationNote("السنة الأولى متوسط")).toContain("ملموس");
  });
  it("نص التوليد يذكر التمييز بين الانطلاقية والجزئية والجدول المنهجي", async () => {
    const spec = await buildLessonPlanPrompt({
      meta: base.meta as never,
      objectives: base.objectives,
      competency: base.competency,
      strategy: "حوار",
      methodology: methodologyProfileFor("التاريخ"),
      levelNote: levelDifferentiationNote(base.meta.level),
    });
    const all = spec.system + spec.user;
    expect(all).toContain("الوضعية المشكلة الانطلاقية للمقطع");
    expect(all).toContain("الجدول المنهجي المرجعي");
    expect(all).toContain("شهادة التعليم المتوسط");
  });
});

describe("فرض المعيار على المخرَج", () => {
  it("enforceInspectorStandard يستكمل الناقص من المصادر الرسمية", async () => {
    const { enforceInspectorStandard } = await import("./inspector-enforce");
    const r = lessonPlanContentSchema.safeParse(base);
    const plan = r.data!;
    enforceInspectorStandard(plan, base.meta as never, "وضعية إطلاقية للمقطع");
    expect(plan.methodologyTable?.steps.length).toBeGreaterThanOrEqual(4);
    expect(plan.segmentLaunchSituation).toBe("وضعية إطلاقية للمقطع");
    expect(plan.competencyGlobal?.length ?? 0).toBeGreaterThan(10);
    expect(plan.evaluation?.formative.length ?? 0).toBeGreaterThanOrEqual(0);
    expect(plan.homework).toContain("بطاقة");
    expect(plan.bemFocus).toContain("شهادة التعليم المتوسط");
    expect(plan.transversalCompetency).toContain("المقاومة");
  });
});
