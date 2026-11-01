import { describe, expect, it } from "vitest";
import { assessmentDemo, lessonPlanDemo, objectivesDemo, competencyDemo, keyTermsDemo } from "@/lib/ai/demo-engine";
import { stampBloomForInspector } from "@/services/exam-inspector-audit";
import { fillQuestionsFromPacks, buildExamSourcePack } from "@/services/exam-source-pack";

describe("تحقق إصلاحات ورقة التحصيلي", () => {
  it("4م مشترك: جغرافيا ليست الوثيقة التاريخية، ولا عنوان التقويم، وفيه عنصر من الحزمة", () => {
    const content = assessmentDemo({
      meta: {
        country: "الجزائر",
        cycle: "التعليم المتوسط",
        level: "السنة الرابعة متوسط",
        subject: "التاريخ والجغرافيا",
        unit: "الوثائق التاريخية",
        sequence: "الوثيقة التاريخية",
        title: "التقويم التحصيلي الأول في مادة: التاريخ والجغرافيا",
        durationMin: 90,
        learnerCount: 32,
      },
      options: {
        kind: "exam",
        questionCount: 8,
        totalPoints: 20,
        durationMin: 90,
        difficulty: "medium",
        bloom: "understand",
        types: [],
      },
    });
    stampBloomForInspector(content.questions);
    expect(content.instructions).not.toMatch(/دفترك/);
    expect(content.questions.some((q) => /التقويم التحصيلي/.test(q.text))).toBe(false);
    const geo = content.questions.filter((q) => q.subject === "الجغرافيا");
    expect(geo.length).toBeGreaterThan(0);
    expect(geo.every((q) => !/الوثيقة التاريخية/.test(`${q.text} ${q.context ?? ""}`))).toBe(true);
    expect(geo.some((q) => /الجزائر|مجال|موقع|سكان|إحداثي/.test(`${q.text} ${q.context ?? ""}`))).toBe(true);
    const hist = content.questions.filter((q) => q.subject === "التاريخ");
    expect(hist.reduce((n, q) => n + q.points, 0)).toBe(13);
    expect(geo.reduce((n, q) => n + q.points, 0)).toBe(7);
    expect(content.questions.filter((q) => q.part === 1).every((q) => (q.instruction ?? "").length > 8)).toBe(true);
    expect(content.title).toMatch(/^التقويم التحصيلي/);
    expect(content.title).not.toMatch(/«التقويم التحصيلي/);
    expect(content.questions.every((q) => !/^النصوص ص\d/.test(q.text ?? ""))).toBe(true);
  });

  it("يملأ عرّف …… من عناصر الصلح", () => {
    const pack = buildExamSourcePack({
      level: "السنة الرابعة متوسط",
      subject: "التربية المدنية",
      title: "الصلح والوساطة الاجتماعية",
    });
    const questions = [{ subject: "التربية المدنية", part: 1, type: "short", text: "عرّف المصطلحين: …… و ……" }];
    fillQuestionsFromPacks(questions, [{ subject: "التربية المدنية", pack }]);
    expect(questions[0]!.text).not.toMatch(/……/);
    expect(questions[0]!.text).toMatch(/صلح|وساط|حوار|نزاع/);
  });

  it("مذكرة نوفمبر لا تغلف نقاش الزملاء ولا مفاتيح إنجليزية ولا مصطلحات المقاربة", () => {
    const meta = {
      country: "الجزائر",
      cycle: "التعليم المتوسط",
      level: "السنة الرابعة متوسط",
      subject: "التاريخ",
      unit: "الوثائق التاريخية",
      sequence: "نداء أول نوفمبر واستنتاج دلالاته",
      title: "نداء أول نوفمبر واستنتاج دلالاته",
      durationMin: 55,
      learnerCount: 32,
      situationType: "learning" as const,
    };
    const plan = lessonPlanDemo({
      meta,
      objectives: objectivesDemo(meta),
      competency: competencyDemo(meta),
      strategy: "document_analysis",
    });
    expect(plan.dailyMemo!.competencyComponent).not.toMatch(/document_analysis/);
    expect(plan.dailyMemo!.entrySituation).not.toMatch(/زملائك/);
    const terms = keyTermsDemo(meta).map((x) => x.term).join(" ");
    expect(terms).not.toMatch(/الوضعية-المشكلة/);
    expect(terms).toMatch(/نوفمبر|جبهة|جيش|تحرير/);
    expect(plan.phases.some((p) => /لا سند في بنك|انطلاق من السند/.test(p.activity))).toBe(true);
    expect(plan.phases.map((p) => p.activity).join(" ")).not.toMatch(/سند مناسب للموضوع \(نص\/وثيقة/);
  });
});
