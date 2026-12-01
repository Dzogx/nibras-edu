import { describe, expect, it } from "vitest";
import { listCurriculumCatalog } from "@/data/curriculum-map-lookup";
import { buildExamSourcePack, fillQuestionsFromPacks, filterPackElements, formatExamSourcePackForPrompt, mergeLessonPlanIntoPack, repairExamPaper, splitTerm, supportConflictsLesson, type ExamSourcePack, type FillableExamQuestion } from "./exam-source-pack";

describe("فهرس الوضعيات للاختيار", () => {
  it("يعرض مقاطع ووضعيات وعناصر السنة الرابعة مدنية", () => {
    const items = listCurriculumCatalog("السنة الرابعة متوسط", "التربية المدنية");
    expect(items.length).toBeGreaterThan(3);
    expect(items.some((i) => i.unitNumber === 1 && i.situationTitle === "الصلح والوساطة الاجتماعية")).toBe(true);
    const sit = items.find((i) => i.situationTitle === "الصلح والوساطة الاجتماعية")!;
    expect(sit.learningElements.length).toBeGreaterThan(0);
  });
});

describe("حزمة سندات الاختبار من الخريطة الرسمية", () => {
  it("يصلح عنوان الفرض إلى عنوان الميدان", () => {
    const paper = { title: "الفرض الكتابي في مادة التاريخ والجغرافيا — التاريخ الوطني", questions: [{ text: "عبّر في مقطع «التاريخ الوطني»." }] };
    repairExamPaper(paper, "التاريخ والجغرافيا");
    expect(paper.title).toBe("التقويم التحصيلي في مادة: التاريخ والجغرافيا");
    expect(paper.questions[0]!.text).not.toMatch(/مقطع/);
  });

  it("لا يخلط نداء نوفمبر بوثيقة دي بورمون", () => {
    expect(supportConflictsLesson("نداء أول نوفمبر واستنتاج دلالاته", "نص وثيقة نداء دي بورمون 1830")).toBe(true);
    expect(supportConflictsLesson("نداء أول نوفمبر واستنتاج دلالاته", "بيان أول نوفمبر 1954")).toBe(false);
  });

  it("يجلب سندات ومراجع وضعية مدنية موثّقة لا عناوين فارغة", () => {
    const pack = buildExamSourcePack({
      level: "السنة الرابعة متوسط",
      subject: "التربية المدنية",
      unit: "الحياة الجماعية",
      title: "الصلح والوساطة الاجتماعية",
      sequence: "الصلح والوساطة الاجتماعية",
    });
    expect(pack.hasVerifiedText).toBe(true);
    expect(pack.sourceLabels.join(" ")).toMatch(/الكتاب المدرسي/);
    expect(pack.supportTexts.join(" ")).toMatch(/آيات قرآنية|النصوص|الصور/);
    const text = formatExamSourcePackForPrompt(pack);
    expect(text).toContain("الصلح والوساطة الاجتماعية");
    expect(text).toMatch(/الكفاءة الختامية|مركب الكفاءة/);
    expect(text).toMatch(/موارد المخطط|مضامين معرفية/);
    expect(text).not.toContain("لا يوجد نص سند موثّق");
  });

  it("لا يخترع سندًا لعنوان غير موجود", () => {
    const pack = buildExamSourcePack({
      level: "السنة الرابعة متوسط",
      subject: "التربية المدنية",
      title: "وضعية لا وجود لها في الخريطة",
    });
    expect(pack.hasVerifiedText).toBe(false);
    expect(formatExamSourcePackForPrompt(pack)).toContain("لا تختلق");
  });

  it("يضيّق المضامين إلى ما اختاره الأستاذ", () => {
    const pack = buildExamSourcePack({
      level: "السنة الرابعة متوسط",
      subject: "التربية المدنية",
      title: "الصلح والوساطة الاجتماعية",
    });
    expect(pack.learningElements.length).toBeGreaterThan(1);
    const filtered = filterPackElements(pack, [pack.learningElements[0]!]);
    expect(filtered.learningElements).toEqual([pack.learningElements[0]]);
  });

  it("يدمج سندات المذكرة المحفوظة فوق المرجع الرسمي", () => {
    const base = buildExamSourcePack({
      level: "السنة الرابعة متوسط",
      subject: "التربية المدنية",
      title: "الصلح والوساطة الاجتماعية",
    });
    const merged = mergeLessonPlanIntoPack(base, {
      dailyMemo: {
        entrySituation: "نزاع في الحي يُحل بالصلح.",
        instructions: [{ text: "عرّف الصلح", sources: "الوثيقة 2 ص 12 من المذكرة", knowledge: "الصلح إنهاء ودي للنزاع" }],
      },
    });
    expect(merged.supportTexts.join(" ")).toContain("الوثيقة 2 ص 12");
    expect(merged.instructions.some((i) => i.supports?.includes("ص 12"))).toBe(true);
    const withObjectives = mergeLessonPlanIntoPack(base, {
      objectives: { cognitive: [{ text: "يعرّف الصلح", bloom: "remember" }] },
      competency: { target: "يوظف الصلح في محيطه", knowledgeResources: ["تعريف الصلح"] },
      dailyMemo: { competencyComponent: "حل النزاع سلمياً" },
    });
    expect(withObjectives.memoObjectives.join(" ")).toContain("يعرّف الصلح");
    expect(formatExamSourcePackForPrompt(withObjectives)).toContain("أهداف المذكرة");
  });

  it("يملأ الفراغات من المكتسبات لا من نصوص الدرس", () => {
    const pack = buildExamSourcePack({
      level: "السنة الرابعة متوسط",
      subject: "التربية المدنية",
      title: "الصلح والوساطة الاجتماعية",
    });
    const questions: FillableExamQuestion[] = [
      { subject: "التربية المدنية", part: 1, type: "short", bloom: "remember", text: "عرّف المصطلحين في «الصلح والوساطة الاجتماعية»: …… و ……" },
      { subject: "التربية المدنية", part: 2, type: "integration", text: "حرر فقرة", sources: [{ label: "1", text: "", origin: "" }] },
    ];
    fillQuestionsFromPacks(questions, [{ subject: "التربية المدنية", pack }]);
    /* نص السؤال «عرّف …» تعليمة مكتملة ← لا تُلحق تعليمة عامة (كانت تُضاف
       «سمِّ مصطلحين…» فتناقض «عرّف»)؛ وإذا ملئت فيجب أن تكون من عائلة الفعل. */
    const ins0 = questions[0]!.instruction ?? "";
    expect(ins0 === "" || /سمِّ|اشرح|وظّف|بيّن/.test(ins0)).toBe(true);
    expect(questions[0]!.document ?? "").toBe("");
    expect(questions[0]!.text).toContain("الصلح والوساطة الاجتماعية");
    expect(questions[0]!.text).not.toMatch(/……/);
    expect(questions[1]!.sources?.length).toBe(2);
    const paperText = questions.map((q) => `${q.text ?? ""} ${q.document ?? ""} ${(q.sources ?? []).map((s) => s.text).join(" ")}`).join(" ");
    for (const support of pack.supportTexts) {
      if (support.trim().length > 12) expect(paperText).not.toContain(support.trim().slice(0, 30));
    }
    for (const ins of pack.instructions) {
      if (ins.supports && ins.supports.trim().length > 12) expect(paperText).not.toContain(ins.supports.trim().slice(0, 30));
    }
  });

  it("الوضعيات البسيطة بلا سند — والمعطى من المكتسبات لا من الحزمة", () => {
    const pack = buildExamSourcePack({ level: "السنة الرابعة متوسط", subject: "التربية المدنية", title: "الصلح والوساطة الاجتماعية" });
    const questions: FillableExamQuestion[] = [
      { subject: "التربية المدنية", part: 1, type: "short", text: "[معطى واحد من سندات/مضامين الحزمة — لا عنوان الوضعية ولا نقاط فارغة]", document: "[مصدر الكتاب أو السند كما في الحزمة]" },
    ];
    fillQuestionsFromPacks(questions, [{ subject: "التربية المدنية", pack }]);
    expect(questions[0]!.document).toBe("");
    expect(questions[0]!.text).not.toMatch(/\[|سندات\/مضامين/);
    expect(questions[0]!.text!.length).toBeGreaterThan(4);
  });

  it("سندات الإدماج تُبحث من بنوك السندات الحقيقية حين توجد مطابقة", () => {
    const pack = buildExamSourcePack({ level: "السنة الرابعة متوسط", subject: "التاريخ", title: "الاحتلال الفرنسي للجزائر ومقاومته" });
    const questions: FillableExamQuestion[] = [
      { subject: "التاريخ", part: 2, type: "integration", text: "حرر فقرة" },
    ];
    fillQuestionsFromPacks(questions, [{ subject: "التاريخ", pack }], { level: "السنة الرابعة متوسط" });
    const src = questions[0]!.sources ?? [];
    expect(src.length).toBe(2);
    expect(src[0]!.text).toMatch(/1830/);
    expect(src[0]!.origin).toContain("بنك الحقائق");
  });

  it("لا يستبدل التعليمة أو الإجابة أو السند المكتمل بملء آلي", () => {
    const pack = buildExamSourcePack({ level: "السنة الرابعة متوسط", subject: "التربية المدنية", title: "الصلح والوساطة الاجتماعية" });
    const questions: FillableExamQuestion[] = [
      {
        subject: "التربية المدنية", part: 1, type: "short", bloom: "analyze",
        text: "تعرض الوثيقة حالات صلح ووساطة.",
        document: "وثيقة الأستاذ حول نزاع محلي محدد.",
        instruction: "حلّل الوثيقة واستخرج مراحل التسوية.",
        answer: "إجابة الأستاذ: تبدأ التسوية بالاستماع للطرفين ثم اقتراح حل توافقي.",
      },
      {
        subject: "التربية المدنية", part: 2, type: "integration",
        text: "وضعية نزاع بين جارين.",
        context: "خلاف بين جارين حول استعمال مرفق مشترك في الحي.",
        instruction: "اعتمادًا على السندين، حرّر فقرة تقترح حلًا معللًا.",
        answer: "إجابة الأستاذ المبنية على الصلح والحوار والوساطة.",
        sources: [{ label: "السند 1", text: "مقتطف موثق عن الصلح.", origin: "كتاب الأستاذ، ص 12" }],
      },
    ];
    const before = questions.map((q) => ({ ...q, sources: q.sources?.map((s) => ({ ...s })) }));
    fillQuestionsFromPacks(questions, [{ subject: "التربية المدنية", pack }]);
    expect(questions[0]).toEqual(before[0]);
    expect(questions[1]).toEqual(before[1]);
  });
});

describe("السؤال لا يحمل إجابته — قواعد الملء", () => {
  it("splitTerm يفصل الاسم عن المضمون ويجرّد «تعريف»", () => {
    expect(splitTerm("تعريف الآثار: مجموع مخلفات الإنسان القديم")).toEqual({
      name: "الآثار",
      payload: "مجموع مخلفات الإنسان القديم",
    });
    expect(splitTerm("1914-1918: الحرب العالمية الأولى")).toEqual({
      name: "1914-1918",
      payload: "الحرب العالمية الأولى",
    });
    expect(splitTerm("بلا نقطتين")).toEqual({ name: "بلا نقطتين", payload: "" });
  });

  it("الملء يسأل بالاسم ويضع التعريف في الإجابة — لا «:» داخل اقتباس السؤال", () => {
    const pack: ExamSourcePack = {
      title: "دراسة الآثار",
      resources: [],
      bloomTags: [],
      memoObjectives: [],
      learningElements: ["تعريف الآثار: مجموع مخلفات الإنسان القديم"],
      sourceLabels: ["الكتاب المدرسي ص10-21"],
      supportTexts: [],
      instructions: [],
      hasVerifiedText: true,
    };
    const questions: FillableExamQuestion[] = [
      { subject: "التاريخ", part: 1, type: "short", bloom: "remember", text: "", instruction: "", answer: "", document: "…" },
    ];
    fillQuestionsFromPacks(questions, [{ subject: "التاريخ", pack }]);
    const q = questions[0]!;
    expect(q.instruction).toContain("الآثار");
    expect(q.instruction).not.toContain("مجموع مخلفات");
    expect(q.answer).toBe("مجموع مخلفات الإنسان القديم");
    expect(`${q.text} ${q.instruction}`).not.toMatch(/«[^»]{2,90}[:：][^»]{2,}»/);
  });

  it("التعريفات والمعطيات في السنَد كاملة — والسؤال لا ينسخها", () => {
    const pack = buildExamSourcePack({
      level: "السنة الرابعة متوسط",
      subject: "التربية المدنية",
      title: "الصلح والوساطة الاجتماعية",
    });
    const questions: FillableExamQuestion[] = [
      { subject: "التربية المدنية", part: 1, type: "short", bloom: "remember", text: "", instruction: "", answer: "", document: "" },
    ];
    fillQuestionsFromPacks(questions, [{ subject: "التربية المدنية", pack }]);
    const q = questions[0]!;
    expect(q.instruction).toMatch(/سمِّ|اشرح|وظّف|بيّن/);
    expect(`${q.text} ${q.instruction}`).not.toMatch(/«[^»]{2,90}[:：][^»]{2,}»/);
  });
});

describe("السند الوثيقي — لا قوائم مصطلحات", () => {
  const MIXED_PACK: ExamSourcePack = {
    title: "دراسة الآثار",
    resources: [],
    bloomTags: [],
    memoObjectives: [],
    learningElements: [
      "المفاهيم: عالم الآثار، التزمين، التنقيب، المتحف",
      "تعريف الآثار: مجموع مخلفات الإنسان القديم الباقية في المواقع الأثرية والمتاحف",
      "تعريف التنقيب: كشف طبقات الأرض عن البقايا الأثرية بأساليب علمية مدروسة",
      "طرق التزمين: كربون 14، حلقات الأشجار، التحليل الطب الشرعي",
    ],
    sourceLabels: ["الكتاب المدرسي ص10-21"],
    supportTexts: [],
    instructions: [],
    hasVerifiedText: true,
  };

  it("مصدر الإدماج من نص معرفي بصيغة جملة — لا من قائمة أسماء", () => {
    const questions: FillableExamQuestion[] = [
      { subject: "التاريخ", part: 2, type: "integration", text: "حرر فقرة", sources: [{ label: "1", text: "", origin: "" }] },
    ];
    fillQuestionsFromPacks(questions, [{ subject: "التاريخ", pack: MIXED_PACK }]);
    const srcs = questions[0]!.sources!;
    expect(srcs.length).toBe(2);
    for (const s of srcs) {
      expect(s.text).not.toContain("المفاهيم:");
      expect(s.text!.split(/\s+/).length).toBeGreaterThanOrEqual(4);
    }
    expect(srcs[0]!.text).toContain("مجموع مخلفات الإنسان القديم");
    expect(srcs[0]!.origin).toContain("الكتاب المدرسي");
  });

  it("الترتيب يقدّم التعريفات على القوائم في أهداف الأسئلة", () => {
    const questions: FillableExamQuestion[] = [
      { subject: "التاريخ", part: 1, type: "short", bloom: "remember", text: "", instruction: "", answer: "", document: "" },
    ];
    fillQuestionsFromPacks(questions, [{ subject: "التاريخ", pack: MIXED_PACK }]);
    const q = questions[0]!;
    expect(q.instruction).toContain("الآثار");
    expect(q.instruction).not.toContain("المفاهيم");
    expect(q.answer).toContain("مجموع مخلفات الإنسان القديم");
  });
});
