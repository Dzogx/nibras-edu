import { describe, expect, it } from "vitest";
import { auditExamInspector, bloomPointSplit } from "./exam-inspector-audit";
import type { ExamSourcePack } from "./exam-source-pack";

const pack: ExamSourcePack = {
  title: "الصلح",
  learningElements: ["تعريف الصلح", "الوساطة الاجتماعية"],
  resources: ["الحوار"],
  sourceLabels: [],
  supportTexts: [],
  instructions: [],
  bloomTags: [],
  memoObjectives: [],
  hasVerifiedText: true,
};

describe("شبكة المفتش للتقويم التحصيلي", () => {
  it("يقبل 12ن دنيا و8ن عليا مع إدماج بسند وعنصرين", () => {
    const questions = [
      { text: "عرّف الصلح", points: 4, bloom: "remember", type: "short", part: 1 },
      { text: "اشرح الحوار", points: 5, bloom: "understand", type: "short", part: 1 },
      { text: "طبّق الوساطة", points: 3, bloom: "apply", type: "short", part: 1 },
      {
        text: "حرر فقرة",
        context: "نزاع يُحل بالصلح",
        instruction: "بيّن دور الوساطة الاجتماعية والحوار",
        sources: [{ label: "1", text: "نص", origin: "الكتاب ص10" }],
        answer: "عناصر: الصلح والحوار والوساطة في فقرة مترابطة.",
        points: 8,
        bloom: "synthesize",
        type: "integration",
        part: 2,
      },
    ];
    expect(bloomPointSplit(questions)).toEqual({ lower: 12, higher: 8, unknown: 0, total: 20 });
    const r = auditExamInspector(questions, [pack], { durationMin: 60, totalPoints: 20 });
    expect(r.checks.find((c) => c.id === "ratio")?.pass).toBe(true);
    expect(r.checks.find((c) => c.id === "taught")?.pass).toBe(true);
  });

  it("يقبل توزيع BEM الرسمي 13+7 دون وسم 60/40 مفروض", () => {
    const questions = [
      { text: "عرّف المورد الأول من الصلح", points: 4, bloom: "remember", type: "short", part: 1 },
      { text: "اشرح المورد الثاني من الصلح", points: 5, bloom: "understand", type: "short", part: 1 },
      { text: "وظّف الوساطة في مثال", points: 4, bloom: "apply", type: "short", part: 1 },
      {
        text: "حرر فقرة عن الصلح", context: "نزاع محلي", instruction: "اقترح حلًا معللًا",
        sources: [{ label: "1", text: "نص", origin: "الكتاب ص10" }],
        answer: "عناصر: الصلح والحوار والوساطة في فقرة مترابطة.",
        points: 7, bloom: "synthesize", type: "integration", part: 2,
      },
    ];
    const result = auditExamInspector(questions, [pack], { durationMin: 90, totalPoints: 20, isBem: true });
    expect(result.checks.find((c) => c.id === "ratio")?.pass).toBe(true);
    expect(result.issues.some((issue) => issue.includes("نسبة بلوم"))).toBe(false);
  });

  it("يكشف الوسوم الناقصة بدل تخمينها أو إعادة وسم السؤال", () => {
    const questions = [
      { text: "عرّف المصطلح", points: 6, part: 1, type: "short" },
      { text: "اشرح العلاقة", points: 6, part: 1, type: "short" },
      { text: "حرر فقرة", points: 8, part: 2, type: "integration" },
    ];
    const before = questions.map((q) => ({ ...q }));
    const split = bloomPointSplit(questions);
    const result = auditExamInspector(questions, [pack], { durationMin: 60, totalPoints: 20 });
    expect(questions).toEqual(before);
    expect(split).toEqual({ lower: 0, higher: 0, unknown: 20, total: 20 });
    expect(result.checks.find((c) => c.id === "bloom")?.pass).toBe(false);
  });
});
