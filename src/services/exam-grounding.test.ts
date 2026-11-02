import { describe, expect, it } from "vitest";
import { auditExamCoverage, auditExamGrounding, packCorpus } from "./exam-grounding";
import type { ExamSourcePack } from "./exam-source-pack";

function pack(over: Partial<ExamSourcePack> & { title: string }): ExamSourcePack {
  return {
    learningElements: [],
    sourceLabels: [],
    supportTexts: [],
    instructions: [],
    resources: [],
    bloomTags: [],
    memoObjectives: [],
    hasVerifiedText: true,
    ...over,
  };
}

describe("حارس صحة ورقة الاختبار", () => {
  it("يقبل سندًا بأصله من الحزمة وتاريخًا مذكورًا فيها", () => {
    const corpus = packCorpus([
      pack({
        title: "الاحتلال",
        learningElements: ["1830 احتلال الجزائر"],
        sourceLabels: ["الكتاب المدرسي ص20"],
        supportTexts: ["5 جويلية 1830"],
      }),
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

  it("يوسم تاريخًا مخترعًا وسندًا بلا أصل", () => {
    const corpus = packCorpus([
      pack({
        title: "الصلح",
        learningElements: ["تعريف الصلح"],
        sourceLabels: ["الكتاب ص10"],
      }),
    ]);
    const issues = auditExamGrounding(
      [
        {
          text: "متى كان 1876؟",
          sources: [{ label: "السند 1", text: "جريدة الخبر", origin: "" }],
        },
      ],
      corpus,
    );
    expect(issues.some((x) => x.includes("1876"))).toBe(true);
    expect(issues.some((x) => x.includes("بلا أصل"))).toBe(true);
  });

  it("يقبل تواريخ بنك الحقائق الموثقة ولو غابت عن الحزمة", () => {
    const corpus = packCorpus([
      pack({
        title: "الصلح",
        learningElements: ["تعريف الصلح"],
        sourceLabels: ["الكتاب ص10"],
      }),
    ]);
    const issues = auditExamGrounding([{ text: "اندلاع الثورة التحريرية سنة 1954", sources: [] }], corpus);
    expect(issues).toEqual([]);
  });

  it("يوسم سؤالاً بلا مورد من الحزمة وبلا بلوم، ويقبل إدماجاً بعنصرين", () => {
    const packs = [
      pack({
        title: "الصلح",
        learningElements: ["تعريف الصلح", "الوساطة الاجتماعية"],
        resources: ["الحوار"],
      }),
    ];
    const bad = auditExamCoverage(
      [{ text: "اذكر عاصمة دولة بعيدة", type: "short", part: 1 }],
      packs,
    );
    expect(bad.some((x) => x.includes("بلوم"))).toBe(true);
    expect(bad.some((x) => x.includes("لا تذكر موردًا"))).toBe(true);

    const good = auditExamCoverage(
      [
        { text: "عرّف الصلح", type: "short", part: 1, bloom: "remember" },
        {
          text: "اعتمادا على السندات",
          context: "نزاع في الحي يُحل بالصلح والحوار",
          instruction: "بيّن دور الوساطة الاجتماعية",
          type: "integration",
          part: 2,
          bloom: "synthesize",
        },
      ],
      packs,
    );
    expect(good).toEqual([]);
  });
});
