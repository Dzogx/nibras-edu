import { describe, expect, it } from "vitest";
import {
  recommendStrategies,
  recommendStrategiesForMeta,
  inferSituationKind,
  situationKindFromIndex,
  levelShortFromName,
  topStrategyForMeta,
  buildStrategyProfileContent,
  strategyPromptText,
} from "./recommend";
import {
  STRATEGY_PROFILES,
  strategyProfileList,
  strategyLabels,
  teachingStrategies,
} from "@/data/strategies";
import { lessonPlanContentSchema } from "@/schemas/lesson";

/* ============================================================
 * اختبارات محرك اقتراح استراتيجيات التعلم النشط
 * ============================================================ */

describe("قاعدة معرفة الاستراتيجيات", () => {
  it("كل استراتيجية لها تسمية وملف كامل بالأدوار", () => {
    for (const id of teachingStrategies) {
      expect(strategyLabels[id].length, `تسمية ${id}`).toBeGreaterThan(2);
      if (id === "ai_choice") continue;
      const profile = STRATEGY_PROFILES[id];
      expect(profile, `ملف ${id}`).toBeDefined();
      expect(profile.teacherRole.length, `أدوار الأستاذ في ${id}`).toBeGreaterThanOrEqual(3);
      expect(profile.learnerRole.length, `أدوار المتعلم في ${id}`).toBeGreaterThanOrEqual(3);
      expect(profile.steps.length, `خطوات ${id}`).toBeGreaterThanOrEqual(3);
      expect(profile.subjectExamples.history.length).toBeGreaterThan(10);
      expect(profile.subjectExamples.geography.length).toBeGreaterThan(10);
      expect(profile.subjectExamples.civics.length).toBeGreaterThan(10);
      // درجات الملاءمة ضمن المجال 0..3
      for (const fit of Object.values(profile.subjectFit)) {
        expect(fit).toBeLessThanOrEqual(3);
        expect(fit).toBeGreaterThanOrEqual(0);
      }
      for (const fit of Object.values(profile.kindFit)) {
        expect(fit).toBeLessThanOrEqual(3);
        expect(fit).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("القائمة تعرض 13 استراتيجية حقيقية + اختيار تلقائي", () => {
    expect(strategyProfileList.length).toBe(13);
    expect(teachingStrategies.length).toBe(14);
  });
});

describe("تحديد نوع الوضعية", () => {
  it("من الترتيب: الأولى معرفية، الثانية منهجية، الثالثة قيمية", () => {
    expect(situationKindFromIndex(0, false)).toBe("cognitive");
    expect(situationKindFromIndex(1, false)).toBe("methodological");
    expect(situationKindFromIndex(2, false)).toBe("affective");
    expect(situationKindFromIndex(0, true)).toBe("integration");
  });

  it("من اسم المستوى والمادة", () => {
    expect(levelShortFromName("السنة الأولى متوسط")).toBe("1AM");
    expect(levelShortFromName("السنة الرابعة متوسط")).toBe("4AM");
  });

  it("يستنتج النوع من الوضعيات الرسمية عند غيابه", () => {
    // الوضعية الثانية في «الوثائق التاريخية» 1AM = كرونولوجيا عصور ما قبل التاريخ → منهجية
    const kind = inferSituationKind({
      level: "السنة الأولى متوسط",
      subject: "التاريخ",
      unit: "الوثائق التاريخية",
      sequence: "كرونولوجيا عصور ما قبل التاريخ",
      title: "كرونولوجيا عصور ما قبل التاريخ",
    });
    expect(kind).toBe("methodological");
  });

  it("إدماج كلي → integration", () => {
    const kind = inferSituationKind({
      level: "السنة الأولى متوسط",
      subject: "التاريخ",
      unit: "الوثائق التاريخية",
      sequence: "إدماج كلي",
      title: "إدماج كلي",
      situationType: "integration",
    });
    expect(kind).toBe("integration");
  });

  it("افتراضي: معرفية", () => {
    expect(inferSituationKind({ subject: "التاريخ", title: "درس جديد" })).toBe("cognitive");
  });
});

describe("محرك الترشيح", () => {
  it("يعيد ترشيحات مرتبة تنازليًا بدرجات سليمة", () => {
    const recs = recommendStrategies({
      subject: "التاريخ",
      kind: "cognitive",
      title: "دراسة الآثار",
      level: "السنة الأولى متوسط",
    });
    expect(recs.length).toBe(3);
    for (let i = 1; i < recs.length; i++) {
      expect(recs[i]!.score).toBeLessThanOrEqual(recs[i - 1]!.score);
    }
    for (const rec of recs) {
      expect(rec.score).toBeGreaterThanOrEqual(0);
      expect(rec.score).toBeLessThanOrEqual(100);
      expect(rec.rationale.length).toBeGreaterThan(10);
    }
  });

  it("وضعية معرفية تاريخية 1AM ترجّح دراسة الحالة/السرد القصصي", () => {
    const recs = recommendStrategies({
      subject: "التاريخ",
      kind: "cognitive",
      title: "دراسة الآثار",
      level: "السنة الأولى متوسط",
    });
    const ids = recs.map((r) => r.strategy);
    expect(ids).toContain("case_study");
    expect(ids).toContain("storytelling");
  });

  it("وضعية منهجية جغرافية ترجّح الاستقصاء", () => {
    const recs = recommendStrategies({
      subject: "الجغرافيا",
      kind: "methodological",
      title: "قراءة خريطة توزيع السكان",
      level: "السنة الثانية متوسط",
    });
    const ids = recs.map((r) => r.strategy);
    expect(ids).toContain("inquiry_based");
  });

  it("وضعية قيمية مدنية ترجّح لعب الأدوار أو المناظشة", () => {
    const recs = recommendStrategies({
      subject: "التربية المدنية",
      kind: "affective",
      title: "تقبل الآخر والتمييز العنصري",
      level: "السنة الأولى متوسط",
    });
    const ids = recs.map((r) => r.strategy);
    expect(ids.some((id) => id === "role_play" || id === "debate" || id === "case_study")).toBe(true);
  });

  it("وضعية الإدماج الكلي ترجّح حل المشكلات/التعاوني/المشروع", () => {
    const recs = recommendStrategies({
      subject: "التاريخ",
      kind: "integration",
      title: "إدماج كلي",
      level: "السنة الثالثة متوسط",
    });
    const ids = recs.map((r) => r.strategy);
    expect(ids.some((id) => ["problem_solving", "cooperative_learning", "project_based"].includes(id))).toBe(true);
  });

  it("السرد القصصي يتراجع في 4AM والمناظشة تتقدم", () => {
    // السرد القصصي: الأقوى في 1AM ثم يتراجع في 4AM
    const story1 = recommendStrategies({
      subject: "التاريخ",
      kind: "cognitive",
      title: "مقاومة الاحتلال",
      level: "السنة الأولى متوسط",
      count: 5,
    });
    const story4 = recommendStrategies({
      subject: "التاريخ",
      kind: "cognitive",
      title: "مقاومة الاحتلال",
      level: "السنة الرابعة متوسط",
      count: 5,
    });
    const s1 = story1.find((r) => r.strategy === "storytelling")?.score ?? -1;
    const s4 = story4.find((r) => r.strategy === "storytelling")?.score ?? -1;
    expect(s1).toBeGreaterThan(0);
    expect(s1).toBeGreaterThan(s4);

    // المناظشة: تتراجع في 1AM وتتقدم في 4AM
    const debate1 = recommendStrategies({
      subject: "التربية المدنية",
      kind: "affective",
      title: "حرية التعبير والإعلام",
      level: "السنة الأولى متوسط",
      count: 5,
    });
    const debate4 = recommendStrategies({
      subject: "التربية المدنية",
      kind: "affective",
      title: "حرية التعبير والإعلام",
      level: "السنة الرابعة متوسط",
      count: 5,
    });
    const d1 = debate1.find((r) => r.strategy === "debate")?.score ?? -1;
    const d4 = debate4.find((r) => r.strategy === "debate")?.score ?? -1;
    expect(d1).toBeGreaterThan(0);
    expect(d4).toBeGreaterThan(d1);
  });

  it("recommendStrategiesForMeta يعمل من بيانات الدرس مباشرة", () => {
    const recs = recommendStrategiesForMeta({
      subject: "الجغرافيا",
      level: "السنة الأولى متوسط",
      title: "توزيع السكان في العالم",
      sequence: "توزيع السكان في العالم",
      unit: "السكان والتنمية",
    });
    expect(recs.length).toBeGreaterThan(0);
    expect(recs[0]!.rationale.length).toBeGreaterThan(5);
  });
});

describe("ملف الاستراتيجية في المذكرة", () => {
  it("topStrategyForMeta يعيد استراتيجية معروفة مع تعليل", () => {
    const top = topStrategyForMeta({
      subject: "التاريخ",
      level: "السنة الأولى متوسط",
      title: "دراسة الآثار",
    });
    expect(top.strategy in STRATEGY_PROFILES).toBe(true);
    expect(top.rationale.length).toBeGreaterThan(5);
  });

  it("buildStrategyProfileContent يبني ملفًا كاملًا يصادق عليه مخطط المذكرة", () => {
    const profile = buildStrategyProfileContent("jigsaw", {
      subject: "التاريخ",
      level: "السنة الأولى متوسط",
      title: "منجزات الحضارات القديمة",
    });
    expect(profile.name).toBe("جيكسو (مجموعات الخبراء)");
    expect(profile.teacherRole.length).toBeGreaterThanOrEqual(3);
    expect(profile.learnerRole.length).toBeGreaterThanOrEqual(3);
    expect(profile.implementationSteps.length).toBeGreaterThanOrEqual(3);
    expect(profile.rationale.length).toBeGreaterThan(5);

    // الملف يمر عبر strategyProfileSchema (مدمجًا في مخطط المذكرة)
    const fakePlan = {
      meta: {
        country: "الجزائر",
        cycle: "التعليم المتوسط",
        level: "السنة الأولى متوسط",
        subject: "التاريخ",
        unit: "التاريخ العام",
        title: "منجزات الحضارات القديمة",
        durationMin: 55,
        learnerCount: 32,
      },
      competency: {
        target: "كفاءة",
        finals: [],
        components: [],
        knowledgeResources: [],
        methodologicalResources: [],
      },
      objectives: { cognitive: [], skill: [], affective: [] },
      prerequisites: [],
      materials: [],
      teachingMethods: [],
      strategyProfile: profile,
      phases: [
        {
          id: "p1",
          title: "بناء التعلمات",
          durationMin: 55,
          teacherRole: "يوجّه",
          learnerRole: "يستقصي",
          activity: "نشاط",
          tools: [],
          assessment: "",
        },
      ],
      assessment: "",
      summary: "",
      keyTerms: [],
      meta_info: { provider: "demo", model: "test", generatedAt: "2026-01-01T00:00:00.000Z" },
      pedagogicalScore: { score: 0, strengths: [], weaknesses: [], suggestions: [] },
    };
    const parsed = lessonPlanContentSchema.parse(fakePlan);
    expect(parsed.strategyProfile?.name).toContain("جيكسو");
  });

  it("strategyPromptText يحقن الأدوار في مطالبة الذكاء الاصطناعي", () => {
    const text = strategyPromptText("problem_solving");
    expect(text).toContain("دور الأستاذ");
    expect(text).toContain("دور المتعلم");
    expect(text).toContain("حل المشكلات");
    expect(strategyPromptText("unknown_strategy")).toBe("");
  });
});
