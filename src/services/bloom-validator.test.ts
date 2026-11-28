import { describe, expect, it } from "vitest";
import { analyzeBloomText, compareBloom } from "./bloom-validator";
import { validateDocument } from "./pedagogical-spec";

/* ============================================================
 * اختبارات مدقق بلوم المستقل (P2.1-A)
 * أمثلة عربية فعلية من التاريخ والجغرافيا والتربية المدنية.
 * القاعدة: التطابق يمر (كاستدلال لا كإثبات)، والتعارض والغموض
 * والتعدد وعدم القابلية للتصنيف → needsReview.
 * ============================================================ */

describe("الاستدلال الصياغي — أفعال عربية فعلية", () => {
  const cases: { text: string; expected: string; subject: string }[] = [
    { text: "عرّف مصطلح السيادة الوطنية.", expected: "remember", subject: "مدنية" },
    { text: "اذكر ثلاثة أسباب أدت إلى اندلاع الحرب العالمية الأولى.", expected: "remember", subject: "تاريخ" },
    { text: "سمِّ أهم سلاسل جبال الجزائر.", expected: "remember", subject: "جغرافيا" },
    { text: "عدّد العوامل المفسرة للتبعية الاقتصادية.", expected: "remember", subject: "جغرافيا" },
    { text: "فسّر العبارة الآتية: «الجزائر مخزن غذائي محتمل».", expected: "understand", subject: "جغرافيا" },
    { text: "وضّح المقصود من التنمية المستدامة.", expected: "understand", subject: "مدنية" },
    { text: "اشرح أسباب التصحر في الجنوب الجزائري.", expected: "understand", subject: "جغرافيا" },
    { text: "استعمل الخريطة السند لتحديد الموارد الطبيعية.", expected: "apply", subject: "جغرافيا" },
    { text: "ارسم مبيانًا يمثل تطور عدد سكان الجزائر.", expected: "apply", subject: "جغرافيا" },
    { text: "حلّل الوثيقة رقم 1 مستخرجًا مضمونها.", expected: "analyze", subject: "تاريخ" },
    { text: "قارن بين المناخ المتوسطي والمنخفضي.", expected: "analyze", subject: "جغرافيا" },
    { text: "صنّف الأنشطة الاقتصادية الواردة في الجدول.", expected: "analyze", subject: "جغرافيا" },
    { text: "استنتج العلاقة بين الأمطار والغطاء النباتي.", expected: "analyze", subject: "جغرافيا" },
    { text: "علّل تركز السكان في الشمال.", expected: "analyze", subject: "جغرافيا" },
    { text: "قيّم دور الجزائر في حفظ السلم والأمن الدوليين.", expected: "evaluate", subject: "مدنية" },
    { text: "احكم على مدى نجاح مقاومة الأمير عبد القادر معللًا إجابتك.", expected: "evaluate", subject: "تاريخ" },
    { text: "اعتمادًا على السندات ومكتسباتك، حرر فقرة من 8 أسطر تصف فيها السياسة الاستعمارية.", expected: "synthesize", subject: "تاريخ" },
  ];

  for (const c of cases) {
    it(`«${c.text.slice(0, 32)}…» (${c.subject}) → ${c.expected}`, () => {
      const h = analyzeBloomText(c.text);
      expect(h.level).toBe(c.expected);
    });
  }

  it("وضعية إدماجية ببنية السياق والسندات → synthesize حتى بلا فعل صريح", () => {
    const h = analyzeBloomText("بالاعتماد على السند 1 والسند 2 ومكتسباتك، أنجز الوضعية الإدماجية الآتية.", "integration");
    expect(h.level).toBe("synthesize");
  });
});

describe("المقارنة مع وسم النموذج — الحالات الخمس المطلوبة", () => {
  it("1) وسم النموذج صحيح والاستدلال متوافق → match (استدلالي لا مطلق)", () => {
    const cmp = compareBloom("remember", "عرّف مصطلح الموطن الأصلي للبرتقال.", "short");
    expect(cmp.verdict).toBe("match");
    expect(cmp.note).toContain("استدلالي");
  });

  it("2) وسم النموذج متعمد الخطأ → mismatch", () => {
    /* سؤال تذكر خالص موسم evaluate — تعارض بمسافة 5 مستويات */
    const cmp = compareBloom("evaluate", "اذكر تاريخ اندلاع الثورة التحريرية.", "short");
    expect(cmp.verdict).toBe("mismatch");
    expect(cmp.note).toContain("تعارض واضح");
  });

  it("3) فعل غامض → uncertain", () => {
    const cmp = compareBloom("understand", "تحدث عن الثورة التحريرية.", "short");
    expect(cmp.verdict).toBe("uncertain");
  });

  it("4) أفعال معرفية متعددة في المهمة نفسها → uncertain (تعدد مستويات)", () => {
    const cmp = compareBloom("analyze", "اذكر أسباب الاستعمار ثم قارن بين المقاومتين.", "short");
    expect(cmp.verdict).toBe("uncertain");
    expect(cmp.heuristic.levels.length).toBeGreaterThan(1);
  });

  it("5) سؤال لا يمكن تصنيفه بثقة → uncertain", () => {
    const cmp = compareBloom("understand", "س1", "short");
    expect(cmp.verdict).toBe("uncertain");
    expect(cmp.heuristic.level).toBeNull();
  });

  it("مستويان متجاوران → uncertain (لا حسم كاذبًا)", () => {
    /* حلّل (analyze) مقابل وسم synthesize — مستويان متجاوران قابلان للنقاش */
    const cmp = compareBloom("synthesize", "حلّل الوثيقة رقم 1 مستخرجًا مضمونها.", "short");
    expect(cmp.verdict).toBe("uncertain");
    expect(cmp.note).toContain("متجاوران");
  });

  it("فعل مستوًى عليا في صيغة استرجاع (frank MCQ) → uncertain", () => {
    const cmp = compareBloom("analyze", "قارن بين المنطقتين.", "mcq");
    expect(cmp.verdict).toBe("uncertain");
  });

  it("وسم غير معروف → uncertain لا استنتاج صامت", () => {
    const cmp = compareBloom("transcend", "عرّف المفهوم.", "short");
    expect(cmp.verdict).toBe("uncertain");
  });
});

describe("التكامل مع تحقق التقويم — بلوم المستقل جزء من الـvalidation", () => {
  /* تقويم تكويني قصير (10 نقاط) عبر الموزّع الموحد مع سقفه المعلن */
  const base = (bloom: string, text: string) => ({
    kind: "formative",
    questions: [
      { type: "short", text, instruction: "", answer: "جواب نموذجي وافٍ", points: 4, bloom, subject: "التاريخ" },
      { type: "short", text: "اذكر نتيجتين من نتائج مؤتمر برلين.", instruction: "", answer: "جواب وافٍ هنا", points: 3, bloom: "remember" },
      { type: "short", text: "وضّح المقصود بسياسة الاستيعاب.", instruction: "", answer: "جواب وافٍ ثالث هنا", points: 3, bloom: "understand" },
    ],
    totalPoints: 10,
  });

  it("تقويم بوسوم بلوم سليمة → يقبل وbloomAudit كله match", () => {
    const v = validateDocument("formative", base("analyze", "قارن بين سياسة الاستيعاب وسياسة الإبادة."), { expectedPoints: 10 });
    expect(v.passed, JSON.stringify(v.issues)).toBe(true);
    expect(v.bloomAudit?.every((b) => b.verdict === "match")).toBe(true);
  });

  it("يفحص فعل المهمة في instruction حين يكون text وصفًا للسند فقط", () => {
    const content = base("analyze", "يعرض الجدول معطيات عن سياسة الاستيعاب وسياسة الإبادة.");
    content.questions[0]!.instruction = "المطلوب: قارن بين السياستين من حيث الأهداف والنتائج.";
    const v = validateDocument("formative", content, { expectedPoints: 10 });
    expect(v.passed, JSON.stringify(v.issues)).toBe(true);
    expect(v.bloomAudit?.[0]?.verdict).toBe("match");
    expect(v.bloomAudit?.[0]?.heuristic).toBe("analyze");
  });

  it("تقويم فيه وسم متعمد الخطأ → يرفض مع قضية بلوم صريحة", () => {
    const v = validateDocument("formative", base("evaluate", "عرّف مصطلح الاستعمار."), { expectedPoints: 10 });
    expect(v.passed).toBe(false);
    expect(v.issues.some((i) => i.includes("بلوم"))).toBe(true);
    expect(v.bloomAudit?.some((b) => b.verdict === "mismatch")).toBe(true);
  });

  it("تقويم فيه سؤال غامض/مختصر → يرفض كـuncertain", () => {
    const v = validateDocument("formative", base("understand", "س3"), { expectedPoints: 10 });
    expect(v.passed).toBe(false);
    expect(v.bloomAudit?.some((b) => b.verdict === "uncertain")).toBe(true);
  });
  /* انحدار: «حدّد قيمة/نسبة/رقم…» استرجاع مباشر — كانت تسقط إلى uncertain
     لأن «قيمة» لم تكن في قائمة مفاهيم «حدد»، فيُوسم سؤال واضح بالغموض.
     كشفه benchmark bench-h-exam-4am بعد إضافة تعليمة صريحة للسؤال. */
  it("«حدّد قيمة…» و«حدّد النسبة…» → remember لا uncertain", () => {
    for (const t of [
      "حدّد قيمة كل من المعطيين الآتيين كما درستهما في القسم.",
      "حدّد النسبة المئوية للسكان الحضريين اعتمادًا على الجدول.",
      "حدّد رقم ولايات الجنوب الجزائري.",
    ]) {
      const v = compareBloom("remember", t, "short");
      expect(v.verdict, t).toBe("match");
      expect(v.heuristic.level, t).toBe("remember");
    }
  });
});
