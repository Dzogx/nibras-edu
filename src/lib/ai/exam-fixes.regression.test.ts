import { describe, expect, it } from "vitest";
import { evalVerb, verbBloomSpan } from "@/services/verb-taxonomy";
import { assessmentDemo, lessonPlanDemo, objectivesDemo, competencyDemo, keyTermsDemo, generateDemoEvaluation } from "@/lib/ai/demo-engine";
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

describe("التصنيف الرسمي للأفعال — «تصنيف المستويات الخاصة بالإتقان» (مادة الاجتماعيات)", () => {
  it("أفعال الجدول تُنسب لمستوياتها الستة", () => {
    expect(evalVerb("عرّف مصطلحين").family).toBe("remember");
    expect(evalVerb("أرّخ الأحداث بالسنين").family).toBe("remember");
    expect(evalVerb("اذكر ثلاثة أحداث").family).toBe("remember");
    expect(evalVerb("صنّف عناصر").family).toBe("analyze");
    expect(evalVerb("علّل أهمية").family).toBe("analyze");
    expect(evalVerb("حلّل العلاقات").family).toBe("analyze");
    expect(evalVerb("ناقش متعلمون").family).toBe("understand");
    expect(evalVerb("وضّح دلالة").family).toBe("understand");
    expect(evalVerb("حوّل المعطيات إلى جدول").family).toBe("apply");
    expect(evalVerb("استعمل الخريطة").family).toBe("apply");
    expect(evalVerb("أنشئ جدولًا").family).toBe("synthesize");
    expect(evalVerb("اعتمدًا على السندين اكتب فقرة").family).toBe("synthesize");
    expect(evalVerb("قيّم نجاح").family).toBe("evaluate");
    expect(evalVerb("استدل بدليل").family).toBe("evaluate");
    expect(evalVerb("حاكم بين الروايتين").family).toBe("evaluate");
    expect(evalVerb("دقّق في النص").family).toBe("evaluate");
  });

  it("حارس التوافق: فارق مستويين مقبول وما زاد يحتاج مراجعة", () => {
    // «علّل» (تحليل = 4) مع بلوم «فهم» (2) → فارق 2 مقبول
    expect(verbBloomSpan("علّل أهمية الحدث", "understand").ok).toBe(true);
    // «عرّف» (معرفة = 1) مع بلوم «تركيب» (5) → فارق 4 غير مقبول
    const bad = verbBloomSpan("عرّف مصطلحًا", "synthesize");
    expect(bad.ok).toBe(false);
    expect(bad.gap).toBe(4);
    // بلا فعل إجرائي → يحتاج مراجعة
    expect(verbBloomSpan("ما رأيكم في الظاهرة؟", "understand").ok).toBe(false);
  });

  it("صيغ العيّنة المصحَّحة كلها ضمن التصنيف وموافقة لمستوياتها", () => {
    const stems: [string, string][] = [
      ["حدّد تواريخ ثلاثة أحداث مهمة كما درستها في القسم.", "remember"],
      ["أرّخ الأحداث الأساسية بالسنين كما كتبتها في كراّسك.", "remember"],
      ["أكمل الجدول بما يناسب:", "remember"],
      ["صنّف المصطلحات التالية حسب تصنيف من اختيارك:", "understand"],
      ["عرّف مصطلحين كما درستهما في القسم.", "remember"],
      ["وضّح دلالة مصطلحين بأسلوبك.", "understand"],
      ["علّل أهمية الحدث في المسار التاريخي.", "analyze"],
      ["قيّم نجاح الحركة في تحقيق أهدافها.", "evaluate"],
      ["اعتمدًا على السندين وما درسته في القسم، اكتب فقرة من 6 أسطر.", "synthesize"],
    ];
    for (const [stem, bloom] of stems) {
      const span = verbBloomSpan(stem, bloom);
      expect(span.family, `الجملة: ${stem}`).not.toBeNull();
      expect(span.ok, `الجملة: ${stem} — ${span.note}`).toBe(true);
    }
  });
});

describe("لا يحمل سؤال التواريخ إجابته — لا سنة في نص السؤال", () => {
  it("كل سؤال إجابته تاريخ لا يذكر أي سنة في نصّه أو تعليمته", () => {
    const doc = generateDemoEvaluation({
      subject: "التاريخ والجغرافيا",
      level: "السنة الرابعة متوسط",
      theme: "التقويم التحصيلي الثاني",
      branch: "جذع مشترك",
      period: "الفصل الثالث",
      questionCount: 6,
      durationMinutes: 90,
      sourceDocument: "التقويم التحصيلي الثاني في مادة: التاريخ والجغرافيا",
    }) as unknown as {
      questions: { text: string; instruction?: string; answer?: string }[];
    };
    const YEAR = /\b(1[5-9]|20)\d{2}\b/;
    for (const q of doc.questions) {
      const visible = `${q.text} ${q.instruction ?? ""}`;
      if (YEAR.test(q.answer ?? "")) {
        expect(YEAR.test(visible), `السؤال يحمل سنته في نصّه: ${q.text}`).toBe(false);
      }
    }
  });
});

describe("النسخة الاحتياطية A/B (فكرة DIHEM PRO المقتبسة)", () => {
  it("B ورقة بديلة: نفس البنية والنقاط وأهداف مختلفة عن A", () => {
    const base = {
      meta: {
        country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الرابعة متوسط",
        subject: "التاريخ", unit: "التاريخ الوطني", sequence: "الثورة التحريرية",
        domain: "", title: "الثورة التحريرية", durationMin: 90, learnerCount: 32,
        situationType: "integration", situationKind: "cognitive",
      } as never,
    };
    const a = assessmentDemo({ ...base, options: { kind: "exam", questionCount: 6, totalPoints: 20, durationMin: 90, difficulty: "medium", bloom: "understand", types: [], variant: "A" } } as never) as unknown as { questions: { text: string; points: number }[]; totalPoints: number };
    const b = assessmentDemo({ ...base, options: { kind: "exam", questionCount: 6, totalPoints: 20, durationMin: 90, difficulty: "medium", bloom: "understand", types: [], variant: "B" } } as never) as unknown as { questions: { text: string; points: number }[]; totalPoints: number };
    /* نفس البنية */
    expect(b.questions.length).toBe(a.questions.length);
    expect(b.totalPoints).toBe(20);
    expect(b.questions.map((q) => q.points)).toEqual(a.questions.map((q) => q.points));
    /* أهداف مختلفة */
    expect(b.questions[0]!.text).not.toBe(a.questions[0]!.text);
    expect(b.questions[1]!.text).not.toBe(a.questions[1]!.text);
  });
});
