import { describe, expect, it } from "vitest";
import {
  REFERENCE_SITUATIONS,
  referenceSituationExamples,
  referenceSituationsCount,
} from "./reference-situations";
import { dailyMemoDemo } from "@/lib/ai/demo-engine";
import { lessonPlanContentSchema } from "@/schemas/lesson";

/* ============================================================
 * اختبارات بنك الوضعيات المرجعية والمذكرة اليومية
 * ============================================================ */

describe("بنك الوضعيات المرجعية", () => {
  it("يضم أكثر من 150 وضعية موزعة على المواد والمستويات", () => {
    expect(REFERENCE_SITUATIONS.length).toBeGreaterThan(150);
    expect(referenceSituationsCount()).toBe(REFERENCE_SITUATIONS.length);

    const subjects = new Set(REFERENCE_SITUATIONS.map((s) => s.subject));
    expect(subjects.has("history")).toBe(true);
    expect(subjects.has("geography")).toBe(true);
    expect(subjects.has("civics")).toBe(true);

    const kinds = new Set(REFERENCE_SITUATIONS.map((s) => s.kind));
    expect(kinds.has("launch")).toBe(true);
    expect(kinds.has("partial")).toBe(true);

    for (const s of REFERENCE_SITUATIONS) {
      expect(s.text.length, "نص الوضعية").toBeGreaterThan(40);
      expect(["1AM", "2AM", "3AM", "4AM"]).toContain(s.level);
    }
  });

  it("الأمثلة الأسلوبية تعطي أولوية لنفس المادة والمستوى", () => {
    const examples = referenceSituationExamples({
      subject: "التاريخ",
      level: "1AM",
      count: 3,
    });
    expect(examples.length).toBeGreaterThan(0);
    expect(examples.length).toBeLessThanOrEqual(3);
    // كلها من التاريخ 1AM (المرجحة)
    for (const text of examples) {
      const found = REFERENCE_SITUATIONS.find((s) => s.text === text);
      expect(found?.subject).toBe("history");
    }
  });

  it("مواد غير معروفة تعود إلى التاريخ افتراضيًا", () => {
    const examples = referenceSituationExamples({ subject: "مادة مجهولة", count: 1 });
    expect(examples.length).toBe(1);
  });
});

describe("المذكرة اليومية الرسمية (الوضع التجريبي)", () => {
  const meta = {
    country: "الجزائر",
    cycle: "التعليم المتوسط",
    level: "السنة الأولى متوسط",
    subject: "التاريخ",
    unit: "الوثائق التاريخية",
    sequence: "دراسة الآثار",
    domain: "",
    title: "دراسة الآثار",
    situationType: "learning" as const,
    situationKind: "cognitive" as const,
    durationMin: 55,
    learnerCount: 32,
  };

  it("تبني مذكرة كاملة بوضعية حقيقية من بنك المرجع", () => {
    const memo = dailyMemoDemo(meta, "دراسة الحالة");
    expect(memo.competencyComponent.length).toBeGreaterThan(10);
    expect(memo.entrySituation.length).toBeGreaterThan(40);
    expect(memo.instructions.length).toBeGreaterThanOrEqual(3);
    for (const inst of memo.instructions) {
      expect(inst.text.length).toBeGreaterThan(10);
      expect(inst.indicators.length).toBeGreaterThan(3);
    }
    expect(memo.integrationSituation.length).toBeGreaterThan(20);
  });

  it("المذكرة اليومية تصادق عليها مخطط محتوى المذكرة", () => {
    const memo = dailyMemoDemo(meta, "دراسة الحالة");
    const fakePlan = {
      meta,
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
      dailyMemo: memo,
      phases: [
        {
          id: "p1",
          title: "مرحلة الانطلاق",
          durationMin: 55,
          teacherRole: "يقدم الوضعية",
          learnerRole: "يحاول الحل",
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
    expect(parsed.dailyMemo?.instructions.length).toBeGreaterThanOrEqual(3);
    expect(parsed.dailyMemo?.entrySituation.length).toBeGreaterThan(40);
  });
});
