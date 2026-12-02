import { describe, expect, it } from "vitest";
import { buildSemesterPaper, type SemesterPaper } from "@/services/semester-paper";
import { qualityFeedback } from "@/services/semester-paper-engine";

/**
 * المولّدات الوظيفية (تعريف · تنقيح) — حزمة انحدار.
 *
 * سبب الحزمة: الوسم `functional` كان يسقط في **ثلاثة** مواضع أثناء النقل
 * (نسخ `{...q}` في المحرك، ثم `toSemesterQuestion`)، فبُنيت ورقة مدنية بلا
 * سؤال «عرّف» مرّتين مع وجوده في المخزون. هذه الحزمة تقيس **الورقة النهائية**
 * لا المخزون الوسيط — فلا يمرّ السقوط صامتًا ثالثةً.
 */

const pack = {
  title: "الحوار",
  sourceRef: "مذكرة الأستاذ — 2م — المقطع الأول",
  resources: ["الحوار", "شروط الحوار", "الجمعيات"],
  learningElements: [
    "الحوار: هو حديث بين شخصين أو أكثر حول قضية معينة، ويعد ضرورة لاستمرار الحياة الاجتماعية",
    "شروط الحوار: تحديد موضوع الحوار، احترام آراء الآخرين، عدم تجريح الآخرين، الابتعاد عن التحيز",
    "التحيز: الميل إلى طرف ما",
    "التجريح: الإساءة بالكلام",
    "الجمعيات: تجمع يضم أشخاصًا لغرض تحقيق تعاون مشترك وغايات محددة",
    "خصائص الجمعيات: المصلحة المشتركة لجميع الأعضاء، العمل التطوعي، تحديد أهداف معينة، امتثال الأعضاء لقوانينها",
  ],
  supportTexts: ["مفهوم الحوار: هو حديث بين شخصين أو أكثر حول قضية معينة، ويعد ضرورة لاستمرار الحياة الاجتماعية"],
} as never;

const build = (): SemesterPaper =>
  buildSemesterPaper({
    level: "السنة الثانية متوسط",
    subject: "التربية المدنية",
    semester: 1,
    examKind: "semester",
    memos: [{ title: "الحوار", segment: "الحياة الجماعية", subject: "التربية المدنية", pack }],
  } as never);

describe("مولّد التقويم الوظيفي — التربية المدنية", () => {
  const paper = build();
  const part1 = paper.questions.filter((q) => q.part === 1);

  it("الورقة تُبنى كاملة بلا حجب، ومجموعها 20", () => {
    expect(paper.blocked ?? "").toBe("");
    expect(paper.questions.reduce((s, q) => s + (q.points ?? 0), 0)).toBe(20);
  });

  it("تحتوي سؤال تعريف واحدًا يفتتح الجزء الأول", () => {
    const defs = part1.filter((q) => q.functional === "definition");
    expect(defs).toHaveLength(1);
    /* الجذع قُصِّر بطلب الأستاذ: «عرّف المصطلحات التالية:» — لا «عرّف
       المصطلحين الآتيين». والمصطلحات ثلاثة حيث يتوفّر ثالث. */
    expect(defs[0]!.text).toMatch(/^عرّف المصطلحات التالية:/);
    expect((defs[0]!.text.match(/«[^»]+»/g) ?? []).length).toBeGreaterThanOrEqual(2);
    /* الترتيب التعليمي: التعريف أول ما يقرأه التلميذ */
    expect(part1[0]!.functional).toBe("definition");
  });

  it("سؤال التعريف يعطي **مصطلحين** لا أكثر، ومفتاحه نصّ المذكرة", () => {
    const def = part1.find((q) => q.functional === "definition")!;
    const quoted = def.text.match(/«[^»]+»/g) ?? [];
    expect(quoted).toHaveLength(2);
    expect(def.answer).toContain("حديث بين شخصين أو أكثر");
  });

  it("سؤال التنقيح لا يلفّق خلطًا بين مفهوم وحاويه", () => {
    const disc = part1.filter((q) => q.functional === "discrimination");
    expect(disc.length).toBeLessThanOrEqual(1);
    for (const q of disc) {
      /* «الحوار وشروط الحوار شيء واحد» خلط مصطنع: الثاني جزء من الأول */
      expect(q.text).not.toMatch(/«([^»]+)»\s*و«(?:شروط|خصائص|أنواع|مظاهر|عناصر|أهداف)\s+\1»/);
    }
  });

  it("لا يعود الوظيفي إلى قالب «صح/خطأ» الفارغ", () => {
    for (const q of paper.questions) {
      expect(q.text).not.toMatch(/تمكّن وضعية/);
      expect(q.text).not.toMatch(/………\s*\(عنصر من الوضعية\)/);
    }
  });

  it("مدقّق المعايير العشرين لا يجد عيبًا", () => {
    expect(qualityFeedback(paper, "السنة الثانية متوسط", "التربية المدنية")).toEqual([]);
  });
});

describe("الإدماج — قضية محدَّدة وسندان بمرجع", () => {
  const withSituation = (problemSituation?: string): SemesterPaper =>
    buildSemesterPaper({
      level: "السنة الثانية متوسط",
      subject: "التربية المدنية",
      semester: 1,
      examKind: "semester",
      memos: [
        {
          title: "الحوار",
          segment: "الحياة الجماعية",
          subject: "التربية المدنية",
          pack: { ...(pack as object), problemSituation } as never,
        },
      ],
    } as never);

  it("سياق المذكرة الحقيقي يُستعمل ولا يُستبدل بعبارة عامة", () => {
    const paper = withSituation(
      "تشاجر سكان حيكم حول مشكلات عديدة منها لعب الأطفال أمام الأبواب ومكان رمي القمامة وكاد العنف يسود بينهم وقد ناقشت هذا الموضوع مع زملائك وعزمتم على المشاركة في حل هذه المشكلات كيف تقنع أبناء حيكم بأهمية الحوار في حل المشكلات",
    );
    const integ = paper.questions.find((q) => q.part === 2)!;
    expect(integ.text).toContain("تشاجر سكان حيكم");
    /* كلمة «سكان» وحدها كانت تُصنّف السياق جغرافيا فيُسقَط (عيب مقيس) */
    expect(integ.text).not.toContain("وضعية من محيطك");
  });

  it("تعليمة الإدماج (لا الحادثة) تُرفض وتُستبدل بسياق مقيَّد", () => {
    const paper = withSituation("اعتمادا على السندات ومكتسباتك القبلية حرر فقرة توضح الأمر");
    const integ = paper.questions.find((q) => q.part === 2)!;
    expect(integ.text).toContain("وضعية من محيطك");
    expect(integ.text).toContain("اختر حادثة واحدة");
    expect(integ.instruction).toMatch(/السطر الأول: الحادثة التي اخترتها/);
  });

  it("الإدماج يُسلَّم بسندين لا بسند", () => {
    const integ = build().questions.find((q) => q.part === 2)!;
    expect((integ.sources ?? []).length).toBe(2);
    expect(integ.sources![0]!.text).toMatch(/[.،:؛]/);
  });

  it("إن غاب السند الثاني تُعلَن الملاحظة بدل السكوت", () => {
    const thin = buildSemesterPaper({
      level: "السنة الثانية متوسط",
      subject: "التربية المدنية",
      semester: 1,
      examKind: "semester",
      memos: [
        {
          title: "الحوار",
          segment: "الحياة الجماعية",
          subject: "التربية المدنية",
          pack: {
            title: "الحوار",
            provenance: "teacher-memo",
            resources: ["الحوار"],
            supportTexts: [],
            bloomTags: [],
            memoObjectives: [],
            sourceLabels: [],
            instructions: [],
            hasVerifiedText: true,
            learningElements: ["الحوار: حديث بين شخصين أو أكثر حول قضية معينة ويعد ضرورة لاستمرار الحياة الاجتماعية"],
          } as never,
        },
      ],
    } as never);
    const integ = thin.questions.find((q) => q.part === 2);
    if (integ && (integ.sources ?? []).length < 2) {
      expect(thin.notes.join(" ")).toMatch(/الإدماج بسند واحد/);
    }
  });
});

describe("استقلال المصطلحات — لا يُعرَّف حاوٍ بمحتواه", () => {
  const part1 = build().questions.filter((q) => q.part === 1);

  it("قرين التعريف ليس جزءًا من المصطلح ولا اسمًا حاويًا", () => {
    const def = part1.find((q) => q.functional === "definition")!;
    const names = (def.text.match(/«([^»]+)»/g) ?? []).map((s) => s.slice(1, -1));
    expect(names).toHaveLength(2);
    const [a, b] = names as [string, string];
    expect(a.includes(b) || b.includes(a)).toBe(false);
    expect(a).not.toMatch(/^(?:شروط|خصائص|أنواع|مظاهر|عناصر|أهداف)\s/);
    expect(b).not.toMatch(/^(?:شروط|خصائص|أنواع|مظاهر|عناصر|أهداف)\s/);
  });

  it("لا يُسأل الزوج نفسه مرتين (تعريف ثم تنقيح)", () => {
    const def = part1.find((q) => q.functional === "definition")!;
    const defNames = new Set((def.text.match(/«([^»]+)»/g) ?? []).map((s) => s.slice(1, -1)));
    for (const q of part1.filter((x) => x.functional === "discrimination")) {
      const names = (q.text.match(/«([^»]+)»/g) ?? []).map((s) => s.slice(1, -1));
      const same = names.filter((n) => defNames.has(n));
      expect(same.length).toBeLessThan(2);
    }
  });
});
