import { describe, expect, it } from "vitest";
import { levelShortFromSection, normalizeSection } from "./section";

/* انظر حادثة «الصلح والوساطة لكل المستويات» 2026-10-14 في دليل الجلسة */
describe("قارئ القسم الموحّد", () => {
  it("الصيغة العادية", () => {
    expect(normalizeSection("4م1")).toBe("4م1");
    expect(levelShortFromSection("4م1")).toBe("4AM");
    expect(levelShortFromSection("2م3")).toBe("2AM");
  });
  it("صيغة الورق المائلة بأرقام مكررة وفاصل", () => {
    expect(normalizeSection("4/4م1")).toBe("4م1");
    expect(normalizeSection("2/2م3")).toBe("2م3");
    expect(levelShortFromSection("4/4م1")).toBe("4AM");
    expect(levelShortFromSection("2/2م3")).toBe("2AM");
  });
  it("بلا رمز قسم: نص كما هو ومستوى فارغ (وليس بابًا مفتوحًا)", () => {
    expect(normalizeSection("قسم صباحي")).toBe("قسم صباحي");
    expect(levelShortFromSection("قسم صباحي")).toBe("");
  });
});
