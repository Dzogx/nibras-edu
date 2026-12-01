/**
 * عيوب مقيسة في بناء ورقة الفصل من مذكرات الأستاذ (جولة 2026‑10‑17).
 *
 * كل اختبار هنا يقيس **عيبًا رُصد فعلًا** في تصدير 24 ورقة، لا فكرة نظرية:
 *  (1) جدول تصنيف خانته «عناصر من الدرس» أو «المفاهيم الأساسية» — تصنيف
 *      مصدري لا يصنّف شيئًا.
 *  (2) معطى الصفّ تعدادٌ بين قوسين أو بشرطات («الآثار- علم الآثار-…»).
 *  (3) عنوان ملتصق بجملة يُطبع بجملته في نصّ السؤال.
 *  (4) أربع أوراق بلا جدول أصلًا لأن قائمة الأسماء كانت تُلتهم بعناوين
 *      الوضعيات قبل عناصر المادة، والقصّ `slice(0,3)` يتمّ قبل المطابقة.
 */
import { describe, expect, it } from "vitest";
import { cleanTitle, factContent, isRowWorthy, NOT_A_CELL, splitParen } from "@/lib/ai/element-text";
import { buildSemesterPaper } from "@/services/semester-paper";
import type { ExamSourcePack } from "@/services/exam-source-pack";

/** حزمة مذكرة بأسلوب مذكرات الأستاذ: عنوان ملتصق + تعداد بين قوسين + تعريف */
const pack = (learningElements: string[]): ExamSourcePack =>
  ({
    title: "مذكرة",
    sourceRef: "test",
    verifiedFrom: "test",
    provenance: "teacher_memo",
    resources: [],
    bloomTags: [],
    memoObjectives: [],
    learningElements,
    sourceLabels: ["الكتاب المدرسي"],
    supportTexts: [],
    instructions: [],
    hasVerifiedText: true,
  }) as unknown as ExamSourcePack;

const elementText = (q: { type?: string; text?: string; pairs?: { left?: string; right?: string }[] }) =>
  [q.text ?? "", ...(q.pairs ?? []).flatMap((p) => [p.left ?? "", p.right ?? ""])].join(" ‖ ");

describe("نصّ العنصر: عنوان لا جملة، ومضمون لا تعداد", () => {
  it("العنوان الملتصق بجملة يُستخلص منه العنوان", () => {
    const glued = "مهام وصلاحيات المنظمات الإقليمية. العمل مع منظمات الأمم المتحدة الأخرى";
    expect(cleanTitle(glued)).toBe("مهام وصلاحيات المنظمات الإقليمية");
  });

  it("العنوان القصير يبقى كما هو", () => {
    expect(cleanTitle("القضايا العادلة")).toBe("القضايا العادلة");
  });

  it("تعداد القوس صفوفًا وعنوانه خانة", () => {
    const { title, items } = splitParen("مدنية وسياسية (الحياة، الكرامة، المساواة)");
    expect(title).toBe("مدنية وسياسية");
    expect(items).toEqual(["الحياة", "الكرامة", "المساواة"]);
  });

  it("تعداد بشرطات أو قوس ليس صفًّا", () => {
    expect(isRowWorthy("الآثار- علم الآثار-علماء الآثار- كربون")).toBe(false);
    expect(isRowWorthy("(شملت الميدان الاقتصادي): وتعني: الاستيلاء")).toBe(false);
    expect(isRowWorthy("هو عالم يبحث ويدرس الأثريات للتوصل إلى حقيقة المادة الأثرية")).toBe(true);
  });

  it("بادئة الخانة والبادئة المصدرية تُحذفان من المعطى", () => {
    expect(factContent("مناطق التجمع السكاني -ماكاو بالصين", "مناطق التجمع السكاني")).toBe("ماكاو بالصين");
    expect(factContent("المفاهيم الأساسية: المؤسسة الأمنية -الخدمة الوطنية", "المؤسسة الأمنية")).toBe(
      "المؤسسة الأمنية -الخدمة الوطنية",
    );
  });

  it("تعريف «X: هي Y» خليته المصطلح لا التعريف", () => {
    expect(factContent("الإعفاء: هي حالة تسقط واجب أداء الخدمة الوطنية", "الخدمة الوطنية")).toBe("الإعفاء");
  });

  it("التصنيفات المصدرية ليست خانات", () => {
    for (const cell of ["عناصر من الدرس", "المفاهيم الأساسية", "بها حيوانات مثل", "السياق"]) {
      expect(NOT_A_CELL.test(cell)).toBe(true);
    }
    expect(NOT_A_CELL.test("نظام الحكم")).toBe(false);
  });
});

describe("ورقة الفصل: جدول التصنيف من عناصر المادة", () => {
  const memos = [
    {
      title: "دولة ذات سيادة",
      segment: "المقطع الأول",
      subject: "التربية المدنية",
      pack: pack([
        "مهام وصلاحيات المنظمات الإقليمية. العمل مع منظمات الأمم المتحدة الأخرى للتأكد من ورود الأطفال",
        "الجزائر ومنظمتي اليونيسيف واليونسكو",
        "السيادة: هي السلطة العليا التي تمارسها الدولة على إقليمها",
      ]),
    },
  ];

  it("العنوان الملتصق لا يُطبع جملةً في سؤال ولا خانةً في جدول", () => {
    const paper = buildSemesterPaper({
      level: "السنة الثالثة متوسط",
      subject: "التربية المدنية",
      semester: 1,
      memos,
    });
    const glued = "العمل مع منظمات الأمم المتحدة";
    for (const q of paper.questions) {
      expect(elementText(q)).not.toContain(glued);
    }
  });

  it("لا صفّ في جدول التصنيف خانته تصنيف مصدري", () => {
    const paper = buildSemesterPaper({
      level: "السنة الثالثة متوسط",
      subject: "التربية المدنية",
      semester: 1,
      memos,
    });
    const tables = paper.questions.filter((q) => q.type === "matching");
    for (const t of tables) {
      for (const pair of t.pairs ?? []) {
        expect(pair.left?.trim()).toBeTruthy();
        expect(pair.right?.trim()).toBeTruthy();
        expect(NOT_A_CELL.test((pair.right ?? "").trim())).toBe(false);
      }
      // الصفّان ليسا تصنيفًا: الجدول المعتمد ثلاثة صفوف أو لا يكون
      expect((t.pairs ?? []).length).toBeGreaterThanOrEqual(3);
    }
  });
});

/**
 * سقف الجدول **لكل مادة** في الورقة المشتركة (جولة 2026‑10‑17ب).
 *
 * عيبان مقيسان:
 *  (1) الحارس كان يمرّ على `[subject]` أي مادة **الورقة** («التاريخ
 *      والجغرافيا»)، ولا سؤال يحمل هذا الاسم ⇒ لم يكن يعمل في ورقة مشتركة.
 *  (2) الحارس الأخير (جدول واحد في الورقة) كان يستبدل الجدول الزائد بسؤال
 *      شرح **بلا `subject`** ⇒ جدول الجغرافيا يختفي كمادة وتُخرج الورقة
 *      بأسئلة مادة واحدة.
 */
describe("جدول التصنيف: مادة لكل جدول، ولا مادة بلا مادة في أسئلتها", () => {
  const papers = (["السنة الأولى متوسط", "السنة الثالثة متوسط", "السنة الرابعة متوسط"] as const).flatMap((level) =>
    ([1, 2, 3] as const).map((semester) => buildSemesterPaper({ level, subject: "التاريخ والجغرافيا", semester })),
  );

  it("لا مادة بجدولين في ورقة واحدة", () => {
    for (const paper of papers) {
      const count = new Map<string, number>();
      for (const q of paper.questions) {
        if (q.type !== "matching") continue;
        const subj = (q as { subject?: string }).subject ?? "";
        count.set(subj, (count.get(subj) ?? 0) + 1);
      }
      for (const [subj, n] of count) expect(`${paper.level}/ف${paper.semester}/${subj}: ${n}`).toBe(
        `${paper.level}/ف${paper.semester}/${subj}: 1`,
      );
    }
  });

  it("كل سؤال في ورقة مشتركة يحمل مادته", () => {
    for (const paper of papers) {
      for (const q of paper.questions) {
        expect(`${paper.level}/ف${paper.semester}: ${(q as { subject?: string }).subject ?? "بلا مادة"}`).not.toContain("بلا مادة");
      }
    }
  });

  it("المادة الثانية لا تختفي من الأسئلة في الورقة المشتركة", () => {
    for (const paper of papers) {
      const subs = new Set(paper.questions.map((q) => (q as { subject?: string }).subject));
      /* الترتيب بالمعنى لا أبجديًا: التاريخ ثم الجغرافيا كما في الورقة */
      expect(`${paper.level}/ف${paper.semester}: ${[...subs].sort((a, b) => (a === "التاريخ" ? -1 : b === "التاريخ" ? 1 : 0)).join("+")}`).toBe(
        `${paper.level}/ف${paper.semester}: التاريخ+الجغرافيا`,
      );
    }
  });
});
