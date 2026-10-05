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
  it("enforceInspectorStandard: أسئلة حقيقية، خطاطة هرمية، عرضية منتخبة، منزلي حسب المادة", async () => {
    const { enforceInspectorStandard } = await import("./inspector-enforce");
    const r = lessonPlanContentSchema.safeParse({
      ...base,
      keyTerms: [
        { term: "المقاومة الوطنية", definition: "مقاومة المحتل" },
        { term: "الوثيقة التاريخية", definition: "مصدر" },
      ],
      dailyMemo: {
        competencyComponent: "",
        product: "جدول",
        entrySituation: "في نقاش حول المقاومة اختلف زميلان. كيف نثبت؟",
        partialSituations: [],
        instructions: [
          { text: "صنّف أشكال المقاومة", knowledge: "المقاومة السياسية: أحزاب وجمعيات", sources: "" },
        ],
        integrationSituation: "وضعية إدماج",
      },
    });
    const plan = r.data!;
    enforceInspectorStandard(plan, base.meta as never, "");
    expect(plan.evaluation?.formative[0]).toContain("؟");
    expect(plan.evaluation?.formative[0]).toContain("المقاومة السياسية");
    expect(plan.summaryDiagram).toContain("↓");
    expect(plan.summaryDiagram).toContain("الإشكالية:");
    expect((plan.transversalCompetency ?? "").split("، ").length).toBeLessThanOrEqual(3);
    expect(plan.transversalCompetency).toContain("المقاومة");
    expect(plan.homework).toContain("حكاية");
    expect(plan.bemFocus).toContain("تحليل وثيقة");
    expect(plan.segmentLaunchSituation).toContain("مولّدة معياريًا");
    expect(plan.segmentLaunchSituation).toContain("المقاومة الوطنية");
  });
});

describe("المنتوج الكتابي (الدرس الكامل للكراس)", () => {
  it("يُبنى حتميًا من مضامين المذكرة عند غيابه", async () => {
    const { enforceInspectorStandard } = await import("./inspector-enforce");
    const r = lessonPlanContentSchema.safeParse({
      ...base,
      keyTerms: [{ term: "الوثيقة التاريخية", definition: "مصدر أولي للمعرفة" }],
      summary: "خلاصة معرفية جامعة للدرس",
      dailyMemo: {
        competencyComponent: "",
        product: "جدول",
        entrySituation: "وضعية",
        partialSituations: [],
        instructions: [{ text: "صنّف الآثار", knowledge: "الآثار المادية: أدوات حجرية ومسكوكات", sources: "" }],
        integrationSituation: "",
      },
    });
    const plan = r.data!;
    enforceInspectorStandard(plan, base.meta as never, "");
    expect(plan.writtenProduct?.length).toBe(3);
    expect(plan.writtenProduct![0]!.body).toContain("1. الوثيقة التاريخية: مصدر أولي");
    expect(plan.writtenProduct![2]!.title).toBe("الخلاصة");
  });
});
