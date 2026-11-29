import { describe, expect, it } from "vitest";
import {
  allocateDurations,
  lessonPlanDemo,
  objectivesDemo,
  competencyDemo,
  activeCardDemo,
  mindMapDemo,
  activitiesDemo,
  assessmentDemo,
  rubricDemo,
  pickStrategy,
  generateDemoData,
} from "./demo-engine";
import { lessonPlanContentSchema } from "@/schemas/lesson";
import { activeCardContentSchema } from "@/schemas/active-learning";
import { mindMapContentSchema } from "@/schemas/mind-map";
import { activitiesContentSchema } from "@/schemas/activities";
import { assessmentContentSchema } from "@/schemas/assessment";
import { rubricContentSchema } from "@/schemas/rubric";
import { extractJson, AIValidationError } from "./provider";

const meta = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: "السنة الثانية متوسط",
  subject: "علوم الطبيعة والحياة",
  unit: "التغذية عند الإنسان",
  sequence: "المقطع 1",
  domain: "علوم الطبيعة",
  title: "الوجبة المتوازنة",
  durationMin: 55,
  learnerCount: 32,
};

describe("محرك القوالب (المزود التجريبي)", () => {
  it("يولّد مذكرة تجتز المخطط ومجموع أزمنتها يطابق المدة", () => {
    const raw = lessonPlanDemo({
      meta,
      objectives: objectivesDemo(meta),
      competency: competencyDemo(meta),
      strategy: "inquiry_based",
    });
    const plan = lessonPlanContentSchema.parse(raw);
    const total = plan.phases.reduce((a, p) => a + p.durationMin, 0);
    expect(total).toBe(meta.durationMin);
    expect(plan.objectives.cognitive.length).toBeGreaterThan(0);
    expect(plan.phases.length).toBeGreaterThanOrEqual(4);
    expect(plan.keyTerms.length).toBeGreaterThan(0);
    expect(plan.meta_info.note).toContain("تجريبي");
  });

  it("يوزع الأزمنة بدقة على 6 مراحل لحصة 120 دقيقة", () => {
    const durations = allocateDurations(120, [0.15, 0.4, 0.15, 0.1, 0.1, 0.1]);
    expect(durations.reduce((a, b) => a + b, 0)).toBe(120);
    expect(durations.every((d) => d >= 5 && d % 5 === 0)).toBe(true);
  });

  it("يختار استراتيجية مناسبة للمادة ونوع الوضعية وعنوانها", () => {
    expect(
      pickStrategy({ subject: "التاريخ", level: "السنة الأولى متوسط", title: "دراسة الآثار" }),
    ).toBe("case_study");
    expect(
      pickStrategy({
        subject: "الجغرافيا",
        level: "السنة الثانية متوسط",
        title: "قراءة مبيان توزيع السكان",
        situationKind: "methodological",
      }),
    ).toBe("inquiry_based");
    expect(
      pickStrategy({ subject: "التربية المدنية", level: "السنة الأولى متوسط", title: "تقبل الآخر" }),
    ).toBe("role_play");
  });

  it("يولّد بطاقة تعلم نشط صحيحة لكل استراتيجية", () => {
    for (const strategy of ["cooperative_learning", "jigsaw", "think_pair_share", "learning_stations"]) {
      const card = activeCardContentSchema.parse(activeCardDemo({ meta, strategy, objective: "" }));
      expect(card.steps.length).toBeGreaterThanOrEqual(3);
      expect(card.teacherInstructions.length).toBeGreaterThan(0);
    }
  });

  it("يولّد خريطة ذهنية شجرية لا HTML", () => {
    const map = mindMapContentSchema.parse(mindMapDemo({ meta }));
    expect(map.root).toBe(meta.title);
    expect(map.branches.length).toBeGreaterThanOrEqual(4);
    expect(map.branches.every((b) => b.children.length > 0)).toBe(true);
    expect(JSON.stringify(map)).not.toContain("<");
  });

  it("يحافظ fallback على مجموع نقاط التاريخ والجغرافيا في المستويات 1–3", () => {
    for (const level of ["السنة الأولى متوسط", "السنة الثانية متوسط", "السنة الثالثة متوسط"]) {
      const exam = assessmentContentSchema.parse(
        assessmentDemo({
          meta: { ...meta, subject: "التاريخ", level, unit: "المقطع الأول", sequence: "وضعية تاريخية", title: "وضعية تاريخية", domain: "" },
          options: { kind: "exam", questionCount: 8, totalPoints: 20, difficulty: "medium", durationMin: 90, bloom: "understand", types: [] },
        }),
      );
      const historySimple = exam.questions.filter((q) => q.subject === "التاريخ" && q.part === 1);
      expect(historySimple.reduce((sum, q) => sum + q.points, 0), level).toBe(6);
      expect(exam.questions.reduce((sum, q) => sum + q.points, 0), level).toBe(20);
    }
  });

  it("يولّد اختبار اجتماعيات بالبنية الرسمية (جزءان + وضعية إدماجية بلا سند من الدرس)", () => {
    const exam = assessmentContentSchema.parse(
      assessmentDemo({
        meta: {
          ...meta,
          subject: "التاريخ",
          level: "السنة الثالثة متوسط",
          unit: "المقطع الثاني: التاريخ الوطني",
          sequence: "الدولة الجزائرية الحديثة من القرن 16م إلى الاحتلال الفرنسي",
          title: "الدولة الجزائرية الحديثة من القرن 16م إلى الاحتلال الفرنسي",
          domain: "",
        },
        options: { kind: "exam", questionCount: 8, totalPoints: 20, difficulty: "medium", durationMin: 90, bloom: "understand", types: [] },
      }),
    );
    const sum = exam.questions.reduce((a, q) => a + q.points, 0);
    expect(sum).toBe(exam.totalPoints);
    /* الورقة المشتركة: أسئلة التاريخ والجغرافيا معًا */
    const subjects = new Set(exam.questions.map((q) => q.subject));
    expect(subjects.has("التاريخ")).toBe(true);
    expect(subjects.has("الجغرافيا")).toBe(true);
    /* جزءان لكل مادة + وضعية إدماجية — والتقويم بلا سند من الحزمة أو المذكرة */
    expect(exam.questions.some((q) => q.type === "integration" && q.subject === "التاريخ")).toBe(true);
    expect(exam.questions.some((q) => q.type === "integration" && q.subject === "الجغرافيا")).toBe(true);
    expect(exam.questions.every((q) => !(q.document ?? "").trim())).toBe(true);
    const integrations = exam.questions.filter((q) => q.type === "integration");
    expect(integrations.every((q) => (q.context ?? "").length > 8 && (q.instruction ?? "").length > 8)).toBe(true);
    expect(exam.questions.every((q) => q.part === 1 || q.part === 2)).toBe(true);
  });

  it("يولّد أنشطة تجتز المخطط", () => {
    const activities = activitiesContentSchema.parse(
      activitiesDemo({ meta, options: { count: 4, difficulty: "medium" } as never }),
    );
    expect(activities.items).toHaveLength(4);
    expect(new Set(activities.items.map((a) => a.type)).size).toBeGreaterThan(1);
  });

  it("يولّد شبكة تقييم بأربعة مستويات لكل معيار", () => {
    const rubric = rubricContentSchema.parse(
      rubricDemo({ task: "إنجاز وضعية", level: meta.level, competency: "", criteriaCount: 4 }),
    );
    expect(rubric.criteria).toHaveLength(4);
    for (const criterion of rubric.criteria) {
      expect(criterion.levels.excellent.length).toBeGreaterThan(0);
      expect(criterion.levels.needs_improvement.length).toBeGreaterThan(0);
    }
  });
});

describe("extractJson — تحليل ناتج النموذج", () => {
  it("يحلّ JSON خامًا", () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
  });
  it("يستخرج JSON من أسوار كود", () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });
  it("يستخرج أول كتلة متوازنة من نص مختلط", () => {
    expect(extractJson('إليك الناتج: {"a":{"b":2}} وهذا شرح إضافي')).toEqual({ a: { b: 2 } });
  });
  it("يرفض نصًا بلا JSON", () => {
    expect(() => extractJson("لا يوجد شيء هنا")).toThrow(AIValidationError);
  });
  it("يتعامل مع النصوص التي تحتوي علامات اقتباس وأقواس", () => {
    expect(extractJson('{"text":"قال «مرحبا» (جيد)"}')).toEqual({ text: "قال «مرحبا» (جيد)" });
  });
});

/* انحدار 2026-11-26 — التوليد الحيّ أنتج ثلاثة أسئلة بلا تعليمة (س1، س2، س5)
   وتقييمها 100. السبب: نص السؤال في text وinstruction فارغة. */
describe("كل سؤال في ورقة الاختبار له تعليمة صريحة", () => {
  const meta = {
    country: "الجزائر",
    level: "السنة الرابعة متوسط",
    subject: "التاريخ والجغرافيا",
    unit: "الوثائق التاريخية",
    sequence: "الوثيقة التاريخية",
    title: "التقويم التحصيلي في مادة: التاريخ والجغرافيا",
  } as never;
  const options = {
    kind: "exam" as const,
    questionCount: 6,
    totalPoints: 20,
    difficulty: "medium" as const,
    durationMin: 90,
    bloom: "understand" as const,
    types: [],
  };

  it("الورقة المشتركة 4م: لا سؤال بلا تعليمة", () => {
    const paper = assessmentDemo({ meta, options });
    const missing = paper.questions.filter((q) => !(q.instruction ?? "").trim());
    expect(missing.map((q) => q.text?.slice(0, 40))).toEqual([]);
  });

  it("كل تعليمة تحتوي فعلًا إجرائيًا (لا نسخ نص السؤال)", () => {
    const paper = assessmentDemo({ meta, options });
    for (const q of paper.questions) {
      expect((q.instruction ?? "").trim().length).toBeGreaterThan(10);
      expect(q.instruction).not.toBe(q.text);
    }
  });

  it("لا خطأ «درستها» في تعليمة الجدول", () => {
    const paper = assessmentDemo({ meta, options });
    expect(paper.questions.every((q) => !/كما درستها في القسم/.test(q.instruction ?? ""))).toBe(true);
  });
  /* انحدار من التوليد الحيّ (02729f4f): س6 كان «وضّح الجدول» — فعل لا يطلب
     إجراءً صريحًا على معطيات الجدول. المطلوب: استخراج الاتجاه ثم تعليله. */
  it("سؤال جدول السكان: التعليمة تطلب استنتاج الاتجاه من الجدول لا «توضيحه»", () => {
    const data = generateDemoData("assessment", {
      meta: {
        country: "الجزائر", cycle: "التعليم المتوسط",
        level: "السنة الرابعة متوسط", subject: "التاريخ والجغرافيا",
        unit: "مقطع الوثائق التاريخية", sequence: "الوثيقة التاريخية",
        title: "التقويم التحصيلي في مادة: التاريخ والجغرافيا", durationMin: 90,
      },
      options: { kind: "exam", questionCount: 6, totalPoints: 20, durationMin: 90, difficulty: "medium", bloom: "understand", types: [] },
    }) as { questions?: { text?: string; instruction?: string; answer?: string }[] };
    const q = (data.questions ?? []).find((x) => (x.text ?? "").includes("عدد السكان في الجزائر"));
    expect(q, "سؤال جدول السكان موجود").toBeDefined();
    expect(q!.instruction).toContain("استنتج من الجدول");
    expect(q!.instruction).not.toContain("وضّح الجدول");
    /* التعليمات الأخرى المتاحة في الاختبار القائم: وضّح/استنتج/حلّل — والمختار يطلب إجراءً صريحًا لا «توضيحًا» */
    expect(q!.answer ?? "").toContain("التعليل المنتظر");
  });
});
