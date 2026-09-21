import { describe, it, expect } from "vitest";
import { buildStudioScenario, visualStyleForSubject } from "./scenario-builder";
import { lessonPlanContentSchema } from "@/schemas/lesson";

/* ============================================================
 * اختبارات باني سيناريو الاستوديو — حتمي وموثوق
 * ============================================================ */

const plan = lessonPlanContentSchema.parse({
  meta: {
    country: "الجزائر",
    cycle: "التعليم المتوسط",
    level: "السنة الرابعة متوسط",
    subject: "التاريخ",
    unit: "التاريخ الوطني",
    sequence: "الثورة التحريرية",
    domain: "",
    title: "الثورة التحريرية",
    durationMin: 55,
    learnerCount: 32,
    situationType: "learning",
  },
  competency: {
    target: "يوظّف الوثائق لإبراز مظاهر الثورة التحريرية.",
    components: ["تحليل الوثائق", "الربط بين الأحداث"],
  },
  objectives: {
    cognitive: [{ text: "يحدّد أسباب الثورة" }],
    skill: [{ text: "يحلّل وثيقة تاريخية" }],
    affective: [{ text: "يستشعر قيمة التضحية" }],
  },
  dailyMemo: {
    entrySituation: "في ذكرى الثورة بثّت القناة شريطًا وثائقيًا عن الفاتح من نوفمبر 1954، طُلب منك مقالًا عن الظروف التي سبقت اندلاعها.",
    product: "مقال تاريخي مختصر",
    instructions: [{ text: "استثمر الوثائق المعطاة" }],
  },
  phases: [
    {
      title: "مرحلة الانطلاق",
      durationMin: 10,
      teacherRole: "يطرح الوضعية",
      learnerRole: "يلاحظ ويسأل",
      activity: "ملاحظة صورة عن الاندلاع",
      tools: ["السبورة"],
      promptingQuestions: ["ما الحدث؟"],
      expectedOutput: "فرضيات",
      remediationTips: "",
    },
    {
      title: "بناء التعلمات",
      durationMin: 30,
      teacherRole: "يوجّه",
      learnerRole: "يحلل الوثائق",
      activity: "دراسة وثيقة بيان أول نوفمبر",
      tools: ["الوثيقة"],
      promptingQuestions: [],
      expectedOutput: "استخلاص المبادئ",
      remediationTips: "",
    },
    {
      title: "التقويم",
      durationMin: 15,
      teacherRole: "يقوّم",
      learnerRole: "ينتج",
      activity: "شبكة تقويم ذاتي",
      tools: [],
      promptingQuestions: [],
      expectedOutput: "إنتاج فردي",
      remediationTips: "",
    },
  ],
  keyTerms: [
    { term: "بيان أول نوفمبر", definition: "نص تأسيسي أعلن قيام الثورة" },
    { term: "جبهة التحرير الوطني", definition: "التنظيم السياسي القائد" },
  ],
  assessment: "يربط الأحداث بالتواريخ.",
  summary: "الثورة التحريرية اندلعت سنة 1954 وحققت الاستقلال سنة 1962.",
});

describe("visualStyleForSubject", () => {
  it("يميّز المادة", () => {
    expect(visualStyleForSubject("التاريخ")).toBe("historical");
    expect(visualStyleForSubject("الجغرافيا")).toBe("geographic");
    expect(visualStyleForSubject("التربية المدنية")).toBe("civic");
    expect(visualStyleForSubject("علوم")).toBe("generic");
  });
});

describe("buildStudioScenario", () => {
  const scenario = buildStudioScenario("lesson-1", plan);

  it("حتمي — نفس المدخلات تعطي نفس النتيجة", () => {
    const again = buildStudioScenario("lesson-1", plan);
    expect(again).toEqual(scenario);
  });

  it("يبدأ ببطاقة عنوان وينتهي ببطاقة ختام", () => {
    expect(scenario.scenes[0]!.kind).toBe("title");
    expect(scenario.scenes[0]!.title).toBe("الثورة التحريرية");
    expect(scenario.scenes[scenario.scenes.length - 1]!.kind).toBe("ending");
  });

  it("الوضعية المشكلة تتحول إلى مشهد مقطع مع برومبت إنجليزي", () => {
    const situation = scenario.scenes.find((s) => s.title === "الوضعية المشكلة");
    expect(situation?.kind).toBe("clip");
    expect(situation?.promptEn).toContain("No text");
    expect(situation?.promptEn).toContain("historical");
    expect(situation?.narration).toContain("1954");
  });

  it("حد أقصى 3 مراحل تعلم في الفيديو (صبر المشاهد)", () => {
    const phaseScenes = scenario.scenes.filter((s) => s.kind === "clip" && s.title.startsWith("مرحلة"));
    expect(phaseScenes.length).toBeLessThanOrEqual(3);
  });

  it("كل البرومبتات تنهي بقاعدة «بلا نص» — العربية تتشوه في الفيديو", () => {
    for (const s of scenario.scenes) {
      if (s.promptEn) expect(s.promptEn).toMatch(/no text/i);
    }
  });

  it("السرد لا يتجاوز 400 حرف (حد الـ TTS)", () => {
    for (const s of scenario.scenes) {
      expect(s.narration.length).toBeLessThanOrEqual(400);
    }
  });

  it("المصطلحات تُدمج في مشهد واحد", () => {
    const terms = scenario.scenes.find((s) => s.title === "مفاهيم أساسية");
    expect(terms?.narration).toContain("بيان أول نوفمبر");
    expect(terms?.narration).toContain("جبهة التحرير");
  });

  it("الخلاصة بطاقة تلقائية بصوت عالٍ واضح", () => {
    const summary = scenario.scenes.find((s) => s.title === "خلاصة الدرس");
    expect(summary?.kind).toBe("title");
    expect(summary?.narration).toContain("1962");
  });

  it("عدد المشاهد ضمن الحدود (2-14)", () => {
    expect(scenario.scenes.length).toBeGreaterThanOrEqual(2);
    expect(scenario.scenes.length).toBeLessThanOrEqual(14);
  });

  it("معرفات المشاهد فريدة ومتسلسلة", () => {
    const ids = scenario.scenes.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toBe("sc-01");
  });
});
