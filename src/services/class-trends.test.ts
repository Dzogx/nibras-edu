import { describe, expect, it } from "vitest";
import { buildTrends } from "./class-trends";

/* ============================================================
 * T5: أضعف معيار عام يظهر في اتجاهات القسم
 (كان يظهر فقط داخل استجابة المعالجة)
 * ============================================================ */

let seq = 0;
function rec(student: string, scores: Record<string, number>, createdAt: string) {
  seq += 1;
  return {
    id: `c${seq}`,
    studentName: student,
    assessmentId: "a1",
    assessmentTitle: "تقويم 1",
    lessonId: "l1",
    maxPoints: 20,
    createdAt,
    result: { totalScore: 10, ...scores },
  };
}

describe("class-trends: متوسطات المعايير وأضعفها (T5)", () => {
  it("المعيار الأدنى متوسطًا هو الأضعف", () => {
    const t = buildTrends([
      rec("أ", { relevanceScore: 2, toolsScore: 3, coherenceScore: 4, masteryScore: 4 }, "2026-09-10T10:00:00Z"),
      rec("ب", { relevanceScore: 4, toolsScore: 2, coherenceScore: 4, masteryScore: 4 }, "2026-09-12T10:00:00Z"),
    ]);
    expect(t).not.toBeNull();
    expect(t!.criteriaAvgs).toHaveLength(4);
    /* على سلم 0←5: الوجاهة (2+4)/2=3 ، الأدوات (3+2)/2=2.5 → الأضعف أدوات المادة */
    expect(t!.weakest?.key).toBe("toolsScore");
    expect(t!.weakest?.avg5).toBe(2.5);
  });

  it("بلا تصحيحات: لا اتجاهات ولا أضعف", () => {
    expect(buildTrends([])).toBeNull();
  });
});
