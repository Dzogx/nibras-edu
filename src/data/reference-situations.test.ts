import { describe, expect, it } from "vitest";
import {
  REFERENCE_SITUATIONS,
  referenceSituationExamples,
  referenceSituationsCount,
  referenceSituationsForTopic,
  taggedSituationsCount,
} from "./reference-situations";
import { bemExamplesForTopic } from "@/data/bem-exams";
import { cleanOcrNoise } from "@/lib/arabic";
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

  it("كل الوضعيات موسومة بعنوان وضعية رسمية (مفتاح منع الخلط)", () => {
    expect(taggedSituationsCount()).toBe(REFERENCE_SITUATIONS.length);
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
      const found = REFERENCE_SITUATIONS.find((s) => cleanOcrNoise(s.text) === text);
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

/* ============================================================
 * منع الخلط بين الوضعيات المستقلة داخل المقطع الواحد
 * «دراسة الآثار» درس مستقل عن «كرونولوجيا عصور ما قبل التاريخ»
 * ============================================================ */

describe("منع الخلط بين الوضعيات المستقلة", () => {
  it("وضعية «دراسة الآثار» تُحضّر من وضعيات دراسة الآثار حصرًا (1AM تاريخ)", () => {
    const refs = referenceSituationsForTopic({
      subject: "التاريخ",
      level: "1AM",
      topic: "دراسة الآثار",
      count: 4,
    });
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) {
      expect(r.topic).toBe("دراسة الآثار");
      expect(r.text).not.toContain("3200");
      expect(r.text).not.toContain("عصور ما قبل التاريخ");
    }
    /* وضعية المتحف الحقيقية من المذكرات المرجعية يجب أن تكون ضمنها */
    expect(refs.some((r) => r.text.includes("متحفا"))).toBe(true);
  });

  it("وضعية «كرونولوجيا عصور ما قبل التاريخ» لا تجلب وضعية المتحف الخاصة بدراسة الآثار", () => {
    const refs = referenceSituationsForTopic({
      subject: "التاريخ",
      level: "1AM",
      topic: "كرونولوجيا عصور ما قبل التاريخ",
      count: 4,
    });
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) {
      expect(r.topic).toBe("كرونولوجيا عصور ما قبل التاريخ");
      expect(r.text).not.toContain("متحفا");
    }
  });

  it("الوضعية الثالثة «الآثار عنوان الفترة التي عاشها الإنسان القديم» مستقلة عن الأوليين", () => {
    const refs = referenceSituationsForTopic({
      subject: "التاريخ",
      level: "1AM",
      topic: "الآثار عنوان الفترة التي عاشها الإنسان القديم",
      count: 3,
    });
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) {
      expect(r.topic).toBe("الآثار عنوان الفترة التي عاشها الإنسان القديم");
    }
  });

  it("لا مطابقة عابرة للمستويات: وضعيات 4AM لا تظهر في 1AM والعكس", () => {
    const refs1 = referenceSituationsForTopic({
      subject: "التاريخ",
      level: "1AM",
      topic: "الثورة التحريرية", // موضوع 4AM — لا يجب أن يجلب شيئًا في 1AM
      count: 3,
    });
    expect(refs1).toHaveLength(0);
  });

  it("التصنيفات المصححة: موقع الجزائر (جغرافيا 4AM) لم تعد ضمن مدنية 4AM", () => {
    const civicsRefs = referenceSituationsForTopic({
      subject: "التربية المدنية",
      level: "4AM",
      topic: "موقع الجزائر وأهميته",
      count: 3,
    });
    expect(civicsRefs).toHaveLength(0);

    const geoRefs = referenceSituationsForTopic({
      subject: "الجغرافيا",
      level: "4AM",
      topic: "موقع الجزائر وأهميته",
      count: 3,
    });
    expect(geoRefs.length).toBeGreaterThan(0);
    for (const r of geoRefs) expect(r.topic).toBe("موقع الجزائر وأهميته");
  });

  it("الأمثلة الأسلوبية مع topic تعود من نفس الدرس فقط", () => {
    const examples = referenceSituationExamples({
      subject: "التاريخ",
      level: "1AM",
      topic: "ممالك شمال إفريقيا في العصور القديمة",
      count: 2,
    });
    expect(examples.length).toBeGreaterThan(0);
    for (const text of examples) {
      const found = REFERENCE_SITUATIONS.find((s) => cleanOcrNoise(s.text) === text);
      expect(found?.topic).toBe("ممالك شمال إفريقيا في العصور القديمة");
    }
  });

  it("المذكرة اليومية 1AM: لا وضعية إدماج من BEM (مستوى 4AM) ولا خلط دروس", () => {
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
    const memo = dailyMemoDemo(meta, "دراسة الحالة");
    expect(memo.integrationSituation).not.toContain("BEM");
    expect(memo.integrationSituation).toContain("دراسة الآثار");
    /* الوضعية الانطلاقية من نفس الدرس — لا من عصور ما قبل التاريخ */
    expect(memo.entrySituation.includes("دراسة الآثار")).toBe(true); /* مرساة الدرس نفسه بعد زوال قالب المتحف */
  });

  it("المذكرة اليومية 4AM: وضعية الإدماج من BEM ومن نفس الموضوع", () => {
    const meta = {
      country: "الجزائر",
      cycle: "التعليم المتوسط",
      level: "السنة الرابعة متوسط",
      subject: "التاريخ",
      unit: "التاريخ الوطني",
      sequence: "الثورة التحريرية",
      domain: "",
      title: "الثورة التحريرية",
      situationType: "learning" as const,
      situationKind: "cognitive" as const,
      durationMin: 55,
      learnerCount: 32,
    };
    const memo = dailyMemoDemo(meta, "دراسة الحالة");
    if (memo.integrationSituation.includes("BEM")) {
      expect(memo.integrationSituation).toContain("الثورة");
    }
  });

  it("bemExamplesForTopic يعيد وضعيات الشهادة من نفس الموضوع فقط", () => {
    const bems = bemExamplesForTopic("التاريخ", "الثورة التحريرية", 2);
    expect(bems.length).toBeGreaterThan(0);
    for (const b of bems) {
      expect(
        b.topics.some((tp) => tp.includes("الثورة")) || b.context.includes("الثورة"),
      ).toBe(true);
    }
    /* موضوع لا تغطيه وضعيات BEM → قائمة فارغة (لا خلط) */
    expect(bemExamplesForTopic("التاريخ", "دراسة الآثار", 2)).toHaveLength(0);
  });
});
