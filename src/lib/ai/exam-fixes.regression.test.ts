import { describe, expect, it } from "vitest";
import { assessmentDemo, lessonPlanDemo, objectivesDemo, competencyDemo, keyTermsDemo } from "@/lib/ai/demo-engine";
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
        domain: "",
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

describe("مرحلة 1 — جودة الورقة (الزمن الرسمي + لا جدول فارغ)", () => {
  const opts = {
    kind: "exam", questionCount: 8, totalPoints: 20, durationMin: 90,
    support: "ورقة", difficulty: "medium", useDialectAlgerian: false,
    pronunciationGuide: false, model: "demo",
  } as never;

  it("المدة الرسمية حتمية: 90 للورقة المشتركة و60 للمدنية مهما اختير", () => {
    const combined = assessmentDemo({
      meta: {
        country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الرابعة متوسط",
        subject: "التاريخ", unit: "الوثائق التاريخية", sequence: "الوثيقة التاريخية",
        domain: "", title: "الوثيقة التاريخية", durationMin: 90, learnerCount: 32,
      },
      options: opts,
    } as never) as { durationMin: number };
    expect(combined.durationMin).toBe(90);

    const civics = assessmentDemo({
      meta: {
        country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الرابعة متوسط",
        subject: "التربية المدنية", unit: "السلوك المدني", sequence: "السلوك المدني",
        domain: "", title: "السلوك المدني", durationMin: 90, learnerCount: 32,
      },
      options: opts,
    } as never) as { durationMin: number };
    expect(civics.durationMin).toBe(60);
  });

  it("جدول التحليل يحمل بيانات حقيقية — طراز جدول PDF الميدان للسكان", () => {
    const paper = assessmentDemo({
      meta: {
        country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الرابعة متوسط",
        subject: "الجغرافيا", unit: "السكان", sequence: "السكان والموارد البشرية",
        domain: "", title: "السكان والموارد البشرية", durationMin: 90, learnerCount: 32,
      },
      options: opts,
    } as never) as {
      questions: { instruction?: string; answerTable?: { headers: string[]; rows: string[][] } }[];
    };
    const tableQ = paper.questions.find((q) => /وضّح الجدول|استنتج من الجدول|حلّل الجدول/.test(q.instruction ?? ""));
    expect(tableQ).toBeDefined();
    const rows = tableQ!.answerTable!.rows;
    const cells = rows.flat().map((c) => c.trim());
    expect(cells).toContain("42.7");
    expect(cells).toContain("2023");
    /* لا خانات منقوطة في جدول التحليل — المعطى يُعطى كاملًا كما في النموذج الميداني */
    expect(cells.filter((c) => /^(?:…+|\.{3,}|……)$/.test(c)).length).toBe(0);
  });
});

describe("تنويع القوالب — ثابت بالعنوان لا بالزمن", () => {
  const metaFor = (title: string) => ({
    country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الرابعة متوسط",
    subject: "التاريخ", unit: "الوثائق التاريخية", sequence: title,
    domain: "", title, durationMin: 90, learnerCount: 32,
  });
  const opts = {
    kind: "exam", questionCount: 8, totalPoints: 20, durationMin: 90,
    support: "ورقة", difficulty: "medium", useDialectAlgerian: false,
    pronunciationGuide: false, model: "demo",
  } as never;
  const textsOf = (title: string): string[] => {
    const paper = assessmentDemo({ meta: metaFor(title), options: opts } as never) as {
      questions: { text: string; instruction?: string; context?: string }[];
    };
    return paper.questions.map((q) => `${q.text} | ${q.instruction ?? ""} | ${q.context ?? ""}`);
  };

  it("نفس العنوان يعيد نفس الصيغة — وعنوان مختلف يغيّر صيغة واحدة على الأقل", () => {
    const a1 = textsOf("الوثيقة التاريخية");
    const a2 = textsOf("الوثيقة التاريخية");
    const b = textsOf("الاستعمار الفرنسي للجزائر ومقاومته");
    expect(a1).toEqual(a2);
    expect(a1).not.toEqual(b);
    /* لا سؤال فارغ ولا اقتباس مزدوج بعد التنويع */
    for (const line of [...a1, ...b]) {
      expect(line).not.toContain("««");
      expect(line.trim().split(" ")[0]!.length).toBeGreaterThan(0);
    }
  });
});

describe("محتوى الأسئلة: المكتسبات (القسم/الكراس) لا الكتاب", () => {
  it("لا سؤال ولا إجابة يُحيلان على «الكتاب» كمرجع للإجابة — والصيغ أفعال مباشرة", () => {
    const opts = {
      kind: "exam", questionCount: 8, totalPoints: 20, durationMin: 90,
      support: "ورقة", difficulty: "medium", useDialectAlgerian: false,
      pronunciationGuide: false, model: "demo",
    } as never;
    const paper = assessmentDemo({
      meta: {
        country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الرابعة متوسط",
        subject: "التاريخ", unit: "الوثائق التاريخية", sequence: "الوثيقة التاريخية",
        domain: "", title: "الوثيقة التاريخية", durationMin: 90, learnerCount: 32,
      },
      options: opts,
    } as never) as {
      questions: { text: string; instruction?: string; answer?: string; sources?: { text: string; origin?: string }[] }[];
    };
    for (const q of paper.questions) {
      const visible = `${q.text} ${q.instruction ?? ""} ${q.answer ?? ""}`;
      expect(visible, `سؤال يحيل على الكتاب: ${q.text}`).not.toMatch(/من الكتاب|كما (في|ورد(ا|ت)) الكتاب|بمضامين الوضعية من الكتاب/);
    }
    /* أصل السند يبقى معلنًا (هذا مصدر لا مرجع إجابة) */
    const withOrigin = paper.questions.flatMap((q) => q.sources ?? []).filter((s) => s.origin);
    expect(withOrigin.length).toBeGreaterThan(0);
  });
});
