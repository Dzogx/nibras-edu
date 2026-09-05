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

/* ═══ دفتر التنقيط — المعايير الأربعة × 5 نقاط ═══ */
import {
  gradebookContentSchema,
  continuousScore,
  nextColumnLabel,
  defaultColumns,
  normalizeGradebookContent,
  monthlyEntrySchema,
  monthKeyFor,
  parseMonthKey,
  monthlyContinuous,
  toScale,
  parseRoster,
} from "./gradebook";

describe("GradebookSchema", () => {
  it("يقبل دفترًا فارغًا ويملأ الافتراضات", () => {
    const gb = gradebookContentSchema.parse({});
    expect(gb.columns).toEqual([]);
    expect(gb.students).toEqual([]);
    expect(gb.months).toEqual({});
  });

  it("يتحقق من النقاط (0-20) ويرفض التجاوز", () => {
    const gb = gradebookContentSchema.safeParse({
      columns: [{ id: "c1", kind: "devoir", label: "الفرض الكتابي" }],
      students: [{ id: "s1", name: "محمد", marks: { c1: 18.5 } }],
    });
    expect(gb.success).toBe(true);
    const bad = gradebookContentSchema.safeParse({
      columns: [{ id: "c1", kind: "devoir", label: "فرض" }],
      students: [{ id: "s1", name: "محمد", marks: { c1: 25 } }],
    });
    expect(bad.success).toBe(false);
  });

  it("الأعمدة الرسمية الستة عند الإنشاء: 4 معايير /5 + فرض + اختبار", () => {
    const cols = defaultColumns();
    expect(cols.map((c) => c.kind)).toEqual([
      "discipline", "tools", "participation", "homework", "devoir", "assessment",
    ]);
    expect(cols.map((c) => c.label)).toEqual([
      "الانضباط", "الأدوات", "المشاركة", "الواجبات", "الفرض الكتابي", "الاختبار الفصلي",
    ]);
  });

  it("عناوين الفروض الإضافية", () => {
    expect(nextColumnLabel("devoir", 0)).toBe("الفرض الكتابي");
    expect(nextColumnLabel("devoir", 1)).toBe("فرض 2");
  });
});

describe("التقويم المستمر = المعايير الأربعة × 5", () => {
  const columns = defaultColumns();
  const dis = columns[0]!;
  const tls = columns[1]!;
  const par = columns[2]!;
  const hwk = columns[3]!;
  const dev = columns[4]!;
  const exam = columns[5]!;

  it("مجموع المعايير الأربعة", () => {
    const score = continuousScore(
      { id: "s1", name: "أمينة", marks: { [dis.id]: 4, [tls.id]: 3, [par.id]: 5, [hwk.id]: 4 } },
      columns,
    );
    expect(score).toBe(16);
  });

  it("بعض المعايير فقط — الباقي صفر", () => {
    const score = continuousScore({ id: "s2", name: "سمير", marks: { [par.id]: 5 } }, columns);
    expect(score).toBe(5);
  });

  it("الفرض والاختبار لا يدخلان التقويم المستمر", () => {
    const none = continuousScore(
      { id: "s3", name: "سارة", marks: { [dev.id]: 15, [exam.id]: 12 } },
      columns,
    );
    expect(none).toBeNull();
  });

  it("كل مجموعة تُحدّ عند 10 والمجموع عند 20", () => {
    const overflow = continuousScore(
      { id: "s4", name: "ليلى", marks: { [dis.id]: 5, [tls.id]: 5, [par.id]: 5, [hwk.id]: 5 } },
      columns,
    );
    expect(overflow).toBe(20);
    const weird = continuousScore(
      { id: "s5", name: "هدى", marks: { [dis.id]: 5, [tls.id]: 8 } },
      columns,
    );
    expect(weird).toBe(10);
  });

  it("الصفر محسوب لا مفقود", () => {
    const zero = continuousScore(
      { id: "s6", name: "ياسين", marks: { [dis.id]: 0, [tls.id]: 0, [par.id]: 0, [hwk.id]: 0 } },
      columns,
    );
    expect(zero).toBe(0);
  });
});

describe("توحيد المحتوى القديم إلى المعايير الأربعة", () => {
  it("عمود continu القديم /20 يقسم 4 أرباع والمجموع محفوظ", () => {
    const gb = normalizeGradebookContent({
      columns: [
        { id: "tc", kind: "continu", label: "التقويم المستمر" },
        { id: "d1", kind: "devoir", label: "الفرض الأول" },
      ],
      students: [{ id: "s1", name: "محمد", marks: { tc: 16, d1: 12 } }],
    });
    expect(gb.columns.map((c) => c.kind)).toEqual([
      "discipline", "tools", "participation", "homework", "devoir", "assessment",
    ]);
    const student = gb.students[0]!;
    const dis = gb.columns.find((c) => c.kind === "discipline")!;
    const tls = gb.columns.find((c) => c.kind === "tools")!;
    const par = gb.columns.find((c) => c.kind === "participation")!;
    const hwk = gb.columns.find((c) => c.kind === "homework")!;
    const sum4 =
      student.marks[dis.id]! + student.marks[tls.id]! + student.marks[par.id]! + student.marks[hwk.id]!;
    expect(sum4).toBe(16);
    expect(continuousScore(student, gb.columns)).toBe(16);
    expect(student.marks.d1 ?? student.marks["d1"]).toBe(12);
  });

  it("نسخة attendance/activity (المعاييران × 10) تقسم نصفين لكل", () => {
    const gb = normalizeGradebookContent({
      columns: [
        { id: "att", kind: "attendance", label: "الانضباط والمواظبة" },
        { id: "act", kind: "activity", label: "إنجاز الأنشطة" },
        { id: "d1", kind: "devoir", label: "الفرض الكتابي" },
      ],
      students: [{ id: "s1", name: "أمينة", marks: { att: 8, act: 7, d1: 14 } }],
      months: {
        "2026-10": {
          entries: { s1: { attendance: 8, activity: 7, note: "جيد" } },
          updatedAt: "t",
        },
      },
    });
    const student = gb.students[0]!;
    expect(continuousScore(student, gb.columns)).toBe(15);
    // الاستيفائي الشهري رُقيّ بالمثل
    const entry = gb.months["2026-10"]!.entries.s1!;
    expect(monthlyContinuous(entry)).toBe(15);
    expect(entry.note).toBe("جيد");
    expect("attendance" in entry).toBe(false);
  });

  it("المحتوى الفاسد يعيد البنية الرسمية", () => {
    const gb = normalizeGradebookContent("ليس دفترًا");
    expect(gb.columns).toHaveLength(6);
    expect(gb.students).toEqual([]);
  });
});

describe("الاستيفائي الشهري", () => {
  it("مدخل الشهر: المعايير من 5 ويرفض التجاوز", () => {
    expect(monthlyEntrySchema.safeParse({ discipline: 4.5, homework: 5 }).success).toBe(true);
    expect(monthlyEntrySchema.safeParse({ discipline: 6 }).success).toBe(false);
    expect(monthlyEntrySchema.safeParse({ tools: -1 }).success).toBe(false);
  });

  it("أشهر الفصول ومفاتيحها بالسنة الصحيحة", () => {
    expect(monthKeyFor(1, "10", 2026)).toBe("2026-10");
    expect(monthKeyFor(2, "01", 2026)).toBe("2027-01");
    expect(monthKeyFor(3, "06", 2026)).toBe("2027-06");
  });

  it("تفكيك مفتاح الشهر", () => {
    expect(parseMonthKey("2026-11")?.label).toBe("نوفمبر");
    expect(parseMonthKey("2026-11")?.yearLabel).toBe("2026/2027");
    expect(parseMonthKey("2027-02")?.yearLabel).toBe("2026/2027");
    expect(parseMonthKey("2026-09")).toBeNull();
  });

  it("تقويم الشهر = مجموع المعايير الأربعة (مجموعة تُحدّ عند 10)", () => {
    expect(monthlyContinuous({ discipline: 4, tools: 3, participation: 5, homework: 4 })).toBe(16);
    expect(monthlyContinuous({ participation: 5 })).toBe(5);
    expect(monthlyContinuous({ note: "غائب" })).toBeNull();
    expect(monthlyContinuous(undefined)).toBeNull();
    expect(monthlyContinuous({ discipline: 5, tools: 5, participation: 5, homework: 5 })).toBe(20);
    expect(monthlyContinuous({ discipline: 5, tools: 8 })).toBe(10);
  });

  it("months تصمد في التوحيد", () => {
    const content = normalizeGradebookContent({
      columns: [{ id: "a", kind: "discipline", label: "x" }],
      students: [{ id: "s1", name: "محمد", marks: {} }],
      months: { "2026-10": { entries: { s1: { discipline: 4, homework: 3 } }, updatedAt: "t" } },
    });
    expect(content.months?.["2026-10"]?.entries?.s1).toEqual({ discipline: 4, homework: 3 });
  });
});

describe("تحويل السلم وتنظيف القائمة", () => {
  it("يحوّل علامة إلى السلم المطلوب (20 أو 10) بربع نقطة", () => {
    expect(toScale(10, 20)).toBe(10);
    expect(toScale(7.5, 10)).toBe(15);
    expect(toScale(5, 8, 20)).toBe(12.5);
    expect(toScale(7.5, 10, 10)).toBe(7.5);
    expect(toScale(13, 10, 10)).toBe(10);
    expect(toScale(0, 20)).toBe(0);
    expect(toScale(3, 0)).toBe(0);
  });

  it("يحلل قائمة الأسماء الملصوقة ويزيل الترقيم", () => {
    const names = parseRoster("1. بن عيسى محمد\n2- قاسمي أمينة\nبلحاج سمير\n\n  \n3) مرابط ياسين");
    expect(names).toEqual(["بن عيسى محمد", "قاسمي أمينة", "بلحاج سمير", "مرابط ياسين"]);
  });
});

/* ═══ تسامح المخطط مع نواتج النماذج (خيارات نصية…) ═══ */
import { questionSchema } from "./assessment";

describe("تسامح أسئلة التقويم مع نواتج النماذج", () => {
  it("يقبل خيارات mcq نصوصًا مجردة ويحوّلها كائنات", () => {
    const q = questionSchema.parse({
      type: "mcq",
      text: "أي وثيقة تُعد مصدرًا أوليًا؟",
      options: ["رسالة بولينياك", "كتاب المدرسة", "موسوعة حديثة"],
      answer: "رسالة بولينياك",
      points: 2,
    });
    expect(q.options).toHaveLength(3);
    expect(q.options.every((o) => typeof o.text === "string" && typeof o.isCorrect === "boolean")).toBe(true);
    // الخيار الصحيح يُستدل من الجواب
    expect(q.options.find((o) => o.isCorrect)?.text).toBe("رسالة بولينياك");
  });

  it("يقبل أزواج المطابقة كثنائيات [يسار، يمين]", () => {
    const q = questionSchema.parse({
      type: "matching",
      text: "طابق بين الوثيقة ونوعها",
      pairs: [["رسالة بولينياك", "وثيقة أولية"], ["الكتاب المدرسي", "وثيقة ثانية"]],
      answer: "…",
      points: 4,
    });
    expect(q.pairs).toEqual([
      { left: "رسالة بولينياك", right: "وثيقة أولية" },
      { left: "الكتاب المدرسي", right: "وثيقة ثانية" },
    ]);
  });

  it("الصيغة الرسمية الكاملة تبقى مقبولة كما هي", () => {
    const q = questionSchema.parse({
      type: "mcq",
      text: "سؤال",
      options: [
        { text: "أ", isCorrect: true },
        { text: "ب", isCorrect: false },
      ],
      answer: "أ",
    });
    expect(q.options[0]!.isCorrect).toBe(true);
  });

  it("لا يخمّن خيارًا صحيحًا إن تعذّر الاستدلال من الجواب", () => {
    const q = questionSchema.parse({
      type: "mcq",
      text: "سؤال",
      options: ["س", "ص"],
      answer: "الخيار ب",
      points: 1,
    });
    expect(q.options.some((o) => o.isCorrect)).toBe(false);
  });
});

