import { describe, expect, it } from "vitest";
import {
  getAssessmentRule,
  buildOfficialExamSpec,
  SIMPLE_QUESTION_PATTERNS,
  INTEGRATION_RUBRIC,
  resolvePaperTitle,
} from "./assessment-rules";

/* ============================================================
 * اختبارات محرك القواعد الوطنية للتقويم التحصيلي
 * ============================================================ */

describe("القواعد الرسمية", () => {
  it("التوزيع الرسمي حسب المستوى (دليل 2018)", () => {
    const r1 = getAssessmentRule("السنة الأولى متوسط", "التاريخ");
    expect(r1.subjectPoints).toBe(10);
    expect(r1.blueprint.part1Points).toBe(6);
    expect(r1.blueprint.part2Points).toBe(4);
    expect(r1.blueprint.part2IntegrationQuestion).toBe(1);
    expect(getAssessmentRule("السنة الثانية متوسط", "الجغرافيا").blueprint.part2Points).toBe(4);

    const r4h = getAssessmentRule("السنة الرابعة متوسط", "التاريخ");
    expect(r4h.subjectPoints).toBe(13);
    expect(r4h.blueprint.part1Points).toBe(9);
    expect(r4h.blueprint.part2Points).toBe(4);

    const r4g = getAssessmentRule("السنة الرابعة متوسط", "الجغرافيا");
    expect(r4g.subjectPoints).toBe(7);

    const rc = getAssessmentRule("السنة الثانية متوسط", "التربية المدنية");
    expect(rc.subjectPoints).toBe(20);
    expect(rc.blueprint.part2Points).toBe(8);
    expect(rc.durationMin).toBe(60);
  });

  it("مواصفة الاختبار المشترك: التاريخ والجغرافيا في ورقة واحدة", () => {
    const spec = buildOfficialExamSpec({
      level: "السنة الرابعة متوسط",
      subject: "التاريخ",
      segment: "التاريخ الوطني",
      situations: "الوضعيات 1-2-3",
    });
    // اختبار مشترك: التاريخ 13 + الجغرافيا 7
    expect(spec).toContain("التاريخ والجغرافيا في ورقة واحدة");
    expect(spec).toContain("التاريخ (13 نقاط)");
    expect(spec).toContain("الجغرافيا (7 نقاط)");
    expect(spec).toContain("ساعة ونصف");
    expect(spec).toContain("subject");
    expect(spec).toContain("الملاءمة مع الوضعية");
  });

  it("مواصفة اختبار المدنية: مستقل 20 نقطة", () => {
    const spec = buildOfficialExamSpec({
      level: "السنة الثانية متوسط",
      subject: "التربية المدنية",
    });
    expect(spec).toContain("التربية المدنية");
    expect(spec).toContain("20");
    expect(spec).toContain("ساعة واحدة");
  });

  it("أنماط الوضعيات البسيطة موجودة لكل المواد", () => {
    expect(SIMPLE_QUESTION_PATTERNS["التاريخ"]!.length).toBeGreaterThanOrEqual(4);
    expect(SIMPLE_QUESTION_PATTERNS["الجغرافيا"]!.length).toBeGreaterThanOrEqual(3);
    expect(SIMPLE_QUESTION_PATTERNS["التربية المدنية"]!.length).toBeGreaterThanOrEqual(3);
    expect(INTEGRATION_RUBRIC.length).toBe(4);
  });
});

/* ═══ مواد الاختبار المشترك ═══ */
import { combinedExamSubjects } from "./assessment-rules";

describe("مواد اختبار الفصل المشترك", () => {
  it("التاريخ أو الجغرافيا → ورقة واحدة تجمع المادتين", () => {
    expect(combinedExamSubjects("التاريخ")).toEqual(["التاريخ", "الجغرافيا"]);
    expect(combinedExamSubjects("الجغرافيا")).toEqual(["الجغرافيا", "التاريخ"]);
  });

  it("التربية المدنية → ورقة مستقلة", () => {
    expect(combinedExamSubjects("التربية المدنية")).toEqual(["التربية المدنية"]);
  });

  it("أي صياغة أخرى للمادة تُعالج", () => {
    expect(combinedExamSubjects("مادة التاريخ والجغرافيا")).toContain("التاريخ");
    expect(combinedExamSubjects("المدنية")).toEqual(["التربية المدنية"]);
  });
});

/* ============================================================
 * عنوان الترويسة المطبوع (tgm127)
 * خلل ورقة المستخدم 2026-11-25: «التقويم التحصيلي ........ في مادة» بسبب
 * اشتقاق العنوان من اسم الوضعية (meta.sequence) بدل المحفوظ الرسمي.
 * ============================================================ */
describe("resolvePaperTitle — عنوان الترويسة", () => {
  it("يُبقي العنوان الرسمي المحفوظ كما هو (بلا نقاط فارغة)", () => {
    const title = resolvePaperTitle({
      officialTitle: "التقويم التحصيلي الثاني في مادة: التاريخ والجغرافيا",
      sequence: "دراسة نقدية لرسالة بولينياك 1830",
      subject: "التاريخ والجغرافيا",
    });
    expect(title).toBe("التقويم التحصيلي الثاني في مادة: التاريخ والجغرافيا");
    expect(title).not.toContain(".....");
  });

  it("لا يشتق من اسم الوضعية: اسم وضعية بلا رتبة لا يُنتج «........»", () => {
    const title = resolvePaperTitle({
      officialTitle: "رسالة بولينياك 1830",
      subject: "التاريخ والجغرافيا",
      sequence: "رسالة بولينياك 1830",
    });
    expect(title).toBe("التقويم التحصيلي في مادة: التاريخ والجغرافيا");
  });

  it("يستعمل رقم الفصل المحفوظ فيُطبع «الأول/الثاني/الثالث»", () => {
    expect(resolvePaperTitle({ subject: "التاريخ والجغرافيا", semesterNumber: 2 }))
      .toBe("التقويم التحصيلي الثاني في مادة: التاريخ والجغرافيا");
    expect(resolvePaperTitle({ subject: "التاريخ والجغرافيا", semesterNumber: 1 }))
      .toBe("التقويم التحصيلي الأول في مادة: التاريخ والجغرافيا");
    expect(resolvePaperTitle({ subject: "التربية المدنية", semesterNumber: 3 }))
      .toBe("التقويم التحصيلي الثالث في مادة: التربية المدنية");
  });

  it("متعدد المقاطع: لا رتبة فصل في العنوان", () => {
    expect(resolvePaperTitle({ subject: "التاريخ والجغرافيا", multi: true }))
      .toBe("التقويم التحصيلي في مادة: التاريخ والجغرافيا");
  });

  it("الفرض له عنوانه الخاص", () => {
    expect(resolvePaperTitle({ subject: "التاريخ", kind: "quiz" })).toBe("فرض في مادة: التاريخ");
  });
});
