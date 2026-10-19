import { describe, expect, it } from "vitest";
import { auditExamGrounding, packCorpus } from "./exam-grounding";

describe("حارس صحة ورقة الاختبار", () => {
  it("يقبل سندًا بأصله من الحزمة وتاريخًا مذكورًا فيها", () => {
    const corpus = packCorpus([
      {
        title: "الاحتلال",
        learningElements: ["1830 احتلال الجزائر"],
        sourceLabels: ["الكتاب المدرسي ص20"],
        supportTexts: ["5 جويلية 1830"],
        instructions: [],
        hasVerifiedText: true,
      },
    ]);
    const issues = auditExamGrounding(
      [
        {
          text: "حدد حدث 1830",
          sources: [{ label: "السند 1", text: "نص الكتاب", origin: "الكتاب المدرسي ص20" }],
        },
      ],
      corpus,
    );
    expect(issues).toEqual([]);
  });

  it("يوسم تاريخًا وسندًا بلا أصل", () => {
    const corpus = packCorpus([
      {
        title: "الصلح",
        learningElements: ["تعريف الصلح"],
        sourceLabels: ["الكتاب ص10"],
        supportTexts: [],
        instructions: [],
        hasVerifiedText: true,
      },
    ]);
    const issues = auditExamGrounding(
      [
        {
          text: "متى كان 1954؟",
          sources: [{ label: "السند 1", text: "جريدة الخبر", origin: "" }],
        },
      ],
      corpus,
    );
    expect(issues.some((x) => x.includes("1954"))).toBe(true);
    expect(issues.some((x) => x.includes("بلا أصل"))).toBe(true);
  });
});
