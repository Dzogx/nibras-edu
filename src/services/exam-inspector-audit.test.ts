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
});
