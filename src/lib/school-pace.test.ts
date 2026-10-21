import { describe, expect, it } from "vitest";
import { suggestedSituationIndex } from "./school-pace";

describe("اقتراح الوضعية حسب ما دُرّس والأسبوع", () => {
  it("إن وُجدت دروس ينتقل للتالية", () => {
    expect(suggestedSituationIndex({ total: 3, taughtCount: 2 })).toBe(2);
  });
  it("الأسبوع الثالث بلا تأشير ≈ الوضعية الثانية", () => {
    expect(suggestedSituationIndex({ total: 3, taughtCount: 0, week: 3 })).toBe(1);
  });
});
