import { describe, expect, it } from "vitest";
import {
  getAssessmentRule,
  buildOfficialExamSpec,
  SIMPLE_QUESTION_PATTERNS,
  INTEGRATION_RUBRIC,
} from "./assessment-rules";

/* ============================================================
 * اختبارات محرك القواعد الوطنية للتقويم التحصيلي
 * ============================================================ */

describe("القواعد الرسمية", () => {
  it("التوزيع الرسمي حسب المستوى (دليل 2018)", () => {
    const r1 = getAssessmentRule("السنة الأولى متوسط", "التاريخ");
    expect(r1.subjectPoints).toBe(10);
    expect(r1.blueprint.part2IntegrationQuestion).toBe(1);

    const r4h = getAssessmentRule("السنة الرابعة متوسط", "التاريخ");
    expect(r4h.subjectPoints).toBe(13);
    expect(r4h.blueprint.part1Points).toBe(9);
    expect(r4h.blueprint.part2Points).toBe(4);

    const r4g = getAssessmentRule("السنة الرابعة متوسط", "الجغرافيا");
    expect(r4g.subjectPoints).toBe(7);

    const rc = getAssessmentRule("السنة الثانية متوسط", "التربية المدنية");
    expect(rc.subjectPoints).toBe(20);
    expect(rc.durationMin).toBe(60);
  });

  it("مواصفة الاختبار الرسمي تضم البنية والأنماط والشبكة", () => {
    const spec = buildOfficialExamSpec({
      level: "السنة الرابعة متوسط",
      subject: "التاريخ",
      segment: "التاريخ الوطني",
      situations: "الوضعيات 1-2-3",
    });
    expect(spec).toContain("الجزء الأول");
    expect(spec).toContain("الجزء الثاني");
    expect(spec).toContain("9 نقاط");
    expect(spec).toContain("4 نقاط");
    expect(spec).toContain("دراسة وثيقة تاريخية");
    expect(spec).toContain("الملاءمة مع الوضعية");
    expect(spec).toContain("part");
  });

  it("أنماط الوضعيات البسيطة موجودة لكل المواد", () => {
    expect(SIMPLE_QUESTION_PATTERNS["التاريخ"]!.length).toBeGreaterThanOrEqual(4);
    expect(SIMPLE_QUESTION_PATTERNS["الجغرافيا"]!.length).toBeGreaterThanOrEqual(3);
    expect(SIMPLE_QUESTION_PATTERNS["التربية المدنية"]!.length).toBeGreaterThanOrEqual(3);
    expect(INTEGRATION_RUBRIC.length).toBe(4);
  });
});
