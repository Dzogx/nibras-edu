import { describe, expect, it } from "vitest";
import {
  lessonPlanContentSchema,
  objectivesSetSchema,
  quickSuggestSchema,
  lessonPackageInputSchema,
} from "./lesson";
import { activeCardContentSchema } from "./active-learning";
import { mindMapContentSchema } from "./mind-map";
import { activitiesContentSchema } from "./activities";
import { assessmentInputSchema } from "./assessment";
import { assessmentContentSchema } from "./assessment";
import { rubricContentSchema } from "./rubric";

const meta = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: "السنة الثانية متوسط",
  subject: "علوم الطبيعة والحياة",
  unit: "التغذية",
  sequence: "المقطع 1",
  domain: "علوم",
  title: "الوجبة المتوازنة",
  durationMin: 55,
  learnerCount: 32,
};

describe("LessonPlanSchema", () => {
  it("يقبل مذكرة مكتملة البنية", () => {
    const plan = {
      meta,
      competency: { target: "ك", finals: [], components: [], knowledgeResources: [], methodologicalResources: [] },
      objectives: {
        cognitive: [{ text: "يتعرف المفهوم", bloom: "remember" }],
        skill: [{ text: "يحلل", bloom: "analyze" }],
        affective: [],
      },
      prerequisites: [],
      materials: ["السبورة"],
      teachingMethods: ["الحوار"],
      phases: [
        {
          title: "وضعية الانطلاق",
          durationMin: 10,
          teacherRole: "يطرح الوضعية",
          learnerRole: "يناقش",
          activity: "مناقشة",
          tools: [],
          assessment: "شفهي",
        },
      ],
      assessment: "تكويني",
      summary: "ملخص",
      keyTerms: [{ term: "وجبة", definition: "تعريف" }],
    };
    const result = lessonPlanContentSchema.parse(plan);
    expect(result.phases).toHaveLength(1);
    expect(result.phases[0]!.durationMin).toBe(10);
  });

  it("يرفض مذكرة بلا مراحل", () => {
    const result = lessonPlanContentSchema.safeParse({
      meta,
      competency: {},
      objectives: {},
      phases: [],
    });
    expect(result.success).toBe(false);
  });

  it("يرفض عنوان درس قصيرًا", () => {
    const result = quickSuggestSchema.safeParse({ level: "x", subject: "y", title: "أ" });
    expect(result.success).toBe(false);
  });

  it("يعيّن قيمًا افتراضية للأهداف", () => {
    const result = objectivesSetSchema.parse({});
    expect(result.cognitive).toEqual([]);
    expect(result.skill).toEqual([]);
  });
});

describe("مدخلات الحزمة", () => {
  it("يقبل الوضع الافتراضي الكامل", () => {
    const result = lessonPackageInputSchema.parse({ meta });
    expect(result.objectivesMode).toBe("auto");
    expect(result.resources.lessonPlan).toBe(true);
  });
});

describe("ActiveLearningSchema", () => {
  it("يعبّئ القيم الافتراضية", () => {
    const result = activeCardContentSchema.parse({ strategy: "التعلم التعاوني" });
    expect(result.durationMin).toBe(30);
    expect(result.steps).toEqual([]);
  });
  it("يرفض بطاقة بلا استراتيجية", () => {
    expect(activeCardContentSchema.safeParse({}).success).toBe(false);
  });
});

describe("MindMapSchema", () => {
  it("يقبل بنية شجرية سليمة", () => {
    const map = {
      root: "الوجبة المتوازنة",
      branches: [{ title: "التعريف", children: ["مفهوم"] }],
    };
    const result = mindMapContentSchema.parse(map);
    expect(result.branches[0]!.children).toEqual(["مفهوم"]);
  });
  it("يرفض خريطة بلا فروع", () => {
    expect(mindMapContentSchema.safeParse({ root: "x", branches: [] }).success).toBe(false);
  });
});

describe("AssessmentSchema", () => {
  it("يقبل سؤال QCM مع خيار صحيح", () => {
    const assessment = assessmentContentSchema.parse({
      kind: "exam",
      questions: [
        {
          type: "mcq",
          text: "سؤال؟",
          options: [
            { text: "أ", isCorrect: true },
            { text: "ب" },
          ],
          points: 2,
        },
      ],
    });
    expect(assessment.questions[0]!.options[0]!.isCorrect).toBe(true);
  });
  it("مدخلات التقويم تتحقق من القيود", () => {
    expect(assessmentInputSchema.safeParse({ kind: "exam", questionCount: 50 }).success).toBe(false);
  });
});

describe("RubricSchema", () => {
  it("يقبل شبكة بمعيار واحد", () => {
    const rubric = rubricContentSchema.parse({
      criteria: [{ name: "الدقة", levels: {} }],
    });
    expect(rubric.criteria[0]!.levels.excellent).toBe("");
  });
});

describe("ActivitiesSchema", () => {
  it("يرفض مجموعة أنشطة فارغة", () => {
    expect(activitiesContentSchema.safeParse({ items: [] }).success).toBe(false);
  });
});

describe("مخطط الاعتماد التربوي", () => {
  it("الحقل اختياري ويقبل القيمتين", () => {
    const plan = lessonPlanContentSchema.safeParse({
      meta: { country: "الجزائر", cycle: "متوسط", level: "1", subject: "التاريخ", unit: "u", title: "عنوان تجريبي للاختبار", durationMin: 55 },
      competency: { target: "", finals: [], components: [], knowledgeResources: [], methodologicalResources: [] },
      objectives: { cognitive: [], skill: [], affective: [] },
      prerequisites: [], materials: [], teachingMethods: [],
      phases: [{ id: "p", title: "مرحلة", durationMin: 55, teacherRole: "", learnerRole: "", activity: "", tools: [], assessment: "" }],
      assessment: "", summary: "", keyTerms: [],
      meta_info: { provider: "demo", model: "t", generatedAt: "2026-01-01T00:00:00Z" },
      pedagogicalScore: { score: 0, strengths: [], weaknesses: [], suggestions: [] },
      approval: { status: "approved", approvedAt: "2026-01-02T00:00:00Z" },
    });
    expect(plan.success).toBe(true);
  });
});

/* ═══ دفتر التنقيط ═══ */
import {
  gradebookContentSchema,
  studentAverages,
  nextColumnLabel,
  defaultColumns,
  toScale20,
  parseRoster,
} from "./gradebook";

describe("GradebookSchema", () => {
  it("يقبل دفترًا فارغًا ويملأ الافتراضات", () => {
    const gb = gradebookContentSchema.parse({});
    expect(gb.columns).toEqual([]);
    expect(gb.students).toEqual([]);
  });

  it("يتحقق من النقاط (0-20) ويرفض التجاوز", () => {
    const gb = gradebookContentSchema.safeParse({
      columns: [{ id: "c1", kind: "devoir", label: "الفرض الأول" }],
      students: [{ id: "s1", name: "محمد", marks: { c1: 18.5 } }],
    });
    expect(gb.success).toBe(true);
    expect(gb.success && gb.data.students[0]!.marks.c1).toBe(18.5);

    const bad = gradebookContentSchema.safeParse({
      columns: [{ id: "c1", kind: "devoir", label: "فرض" }],
      students: [{ id: "s1", name: "محمد", marks: { c1: 25 } }],
    });
    expect(bad.success).toBe(false);
  });

  it("أعمدة البداية: تقويم مستمر + فرضان", () => {
    const cols = defaultColumns();
    expect(cols).toHaveLength(3);
    expect(cols.filter((c) => c.kind === "continu")).toHaveLength(1);
    expect(cols.filter((c) => c.kind === "devoir")).toHaveLength(2);
  });

  it("عناوين الأعمدة الجديدة بالترتيب الصحيح", () => {
    expect(nextColumnLabel("devoir", 0)).toBe("الفرض الأول");
    expect(nextColumnLabel("devoir", 1)).toBe("الفرض الثاني");
    expect(nextColumnLabel("devoir", 2)).toBe("الفرض الثالث");
    expect(nextColumnLabel("continu", 0)).toBe("التقويم المستمر");
    expect(nextColumnLabel("continu", 1)).toBe("التقويم المستمر 2");
  });
});

describe("حساب المعدلات", () => {
  const columns = [
    { id: "tc", kind: "continu" as const, label: "التقويم المستمر" },
    { id: "d1", kind: "devoir" as const, label: "الفرض الأول" },
    { id: "d2", kind: "devoir" as const, label: "الفرض الثاني" },
  ];

  it("المعدل الفصلي = (معدل الفروض + معدل التقويم) ÷ 2", () => {
    const avg = studentAverages(
      { id: "s1", name: "أمينة", marks: { tc: 16, d1: 12, d2: 14 } },
      columns,
    );
    expect(avg.continuAvg).toBe(16);
    expect(avg.devoirAvg).toBe(13);
    expect(avg.overall).toBe(14.5);
  });

  it("تلميذ بنقاط تقويم فقط — معدله معدل التقويم", () => {
    const avg = studentAverages({ id: "s2", name: "سمير", marks: { tc: 9 } }, columns);
    expect(avg.devoirAvg).toBeNull();
    expect(avg.overall).toBe(9);
  });

  it("لا نقاط — كل المعدلات فارغة، والنقطة 0 محسوبة لا مفقودة", () => {
    const empty = studentAverages({ id: "s3", name: "سارة", marks: {} }, columns);
    expect(empty.overall).toBeNull();
    const zero = studentAverages({ id: "s4", name: "ليلى", marks: { tc: 0, d1: 0, d2: 0 } }, columns);
    expect(zero.overall).toBe(0);
    expect(zero.continuAvg).toBe(0);
  });
});

describe("تحويل السلم وتنظيف القائمة", () => {
  it("يحوّل علامة من أي سلم إلى /20 بربع نقطة", () => {
    expect(toScale20(10, 20)).toBe(10);
    expect(toScale20(7.5, 10)).toBe(15);
    expect(toScale20(5, 8)).toBe(12.5);
    expect(toScale20(0, 20)).toBe(0);
    expect(toScale20(3, 0)).toBe(0);
  });

  it("يحلل قائمة الأسماء الملصوقة ويزيل الترقيم", () => {
    const names = parseRoster("1. بن عيسى محمد\n2- قاسمي أمينة\nبلحاج سمير\n\n  \n3) مرابط ياسين");
    expect(names).toEqual(["بن عيسى محمد", "قاسمي أمينة", "بلحاج سمير", "مرابط ياسين"]);
  });
});
