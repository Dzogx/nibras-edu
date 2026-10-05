import { describe, expect, it } from "vitest";
import { computeConflicts } from "./institution";

describe("R4: تعارضات جدول المؤسسة", () => {
  const s = (teacher: string, section: string, room: string | undefined, day = 1, startTime = "09:00", endTime = "10:00") =>
    ({ teacher, section, room, day, startTime, endTime, subject: "التاريخ" });
  it("قاعة واحدة لأستاذين = تعارض قاعة", () => {
    const c = computeConflicts([s("أ", "4م1", "ق1"), s("ب", "4م2", "ق1")]);
    expect(c.length).toBe(1);
    expect(c[0]!.kind).toBe("room");
  });
  it("قسم واحد عند أستاذين = تعارض قسم", () => {
    const c = computeConflicts([s("أ", "4م1", "ق1"), s("ب", "4م1", "ق2")]);
    expect(c[0]!.kind).toBe("section");
  });
  it("لا تعارض مع اختلاف الخانة أو القاعة/القسم", () => {
    expect(computeConflicts([s("أ", "4م1", "ق1"), s("ب", "4م2", "ق2")]).length).toBe(0);
    expect(computeConflicts([s("أ", "4م1", "ق1"), s("ب", "4م2", "ق1", 2)]).length).toBe(0);
  });
  it("جرس 55د يعادل خانة الساعة في الكشف", () => {
    const c = computeConflicts([s("أ", "4م1", "ق1", 1, "09:00", "09:55"), s("ب", "4م2", "ق1", 1, "09:00", "10:00")]);
    expect(c.length).toBe(1);
  });
});
