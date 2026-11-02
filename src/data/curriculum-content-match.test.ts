import { describe, expect, it } from "vitest";
import { findBestCurriculumMemo, findCurriculumContent } from "./curriculum-content";

describe("مذكرات الأستاذ حسب العنوان والمستوى والمادة", () => {
  it("4م تاريخ نداء نوفمبر يجد مذكرة البيان لا مذكرة عامة", () => {
    const m = findBestCurriculumMemo("نداء أول نوفمبر واستنتاج دلالاته", "التاريخ", "السنة الرابعة متوسط");
    expect(m).not.toBeNull();
    expect(m!.level).toBe("4AM");
    expect(m!.fullText).toMatch(/نوفمبر|بيان/);
  });

  it("4م جغرافيا موقع الجزائر يجد مذكرة جغرافيا", () => {
    const m = findBestCurriculumMemo("موقع الجزائر وأهميته", "الجغرافيا", "السنة الرابعة متوسط");
    expect(m).not.toBeNull();
    expect(m!.subject).toMatch(/جغرافيا/);
  });

  it("لا يخلط مدنية بدرس تاريخ", () => {
    const rows = findCurriculumContent("نداء أول نوفمبر", "التربية المدنية", "السنة الرابعة متوسط");
    expect(rows.every((r) => r.subject.includes("مدني"))).toBe(true);
  });
});
