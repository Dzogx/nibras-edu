import { describe, it, expect } from "vitest";
import { findFreshResource } from "./exam-builder-recovery";

const T0 = Date.parse("2026-11-24T12:30:00.000Z");

describe("findFreshResource — استعادة التوليد بعد انقطاع الاتصال", () => {
  it("يجد موردًا جديدًا غير معروف من صورة ما قبل التوليد", () => {
    const out = findFreshResource(
      [
        { id: "old-1", createdAt: "2026-11-24T10:00:00.000Z" },
        { id: "new-2", createdAt: "2026-11-24T12:31:00.000Z" },
      ],
      ["old-1"],
      T0,
    );
    expect(out?.id).toBe("new-2");
  });

  it("يعيد null حين لا يوجد أي مورد جديد", () => {
    const out = findFreshResource(
      [{ id: "old-1", createdAt: "2026-11-24T10:00:00.000Z" }],
      ["old-1"],
      T0,
    );
    expect(out).toBeNull();
  });

  it("بلا صورة مسبقة يعتمد الطابع الزمني وحده — لا يعيد أقدم الموارد", () => {
    const out = findFreshResource(
      [
        { id: "ancient", createdAt: "2026-11-20T09:00:00.000Z" },
        { id: "fresh", createdAt: "2026-11-24T12:31:13.000Z" },
      ],
      null,
      T0,
    );
    expect(out?.id).toBe("fresh");
  });

  it("بلا صورة مسبقة وبلا مورد حديث يعيد null", () => {
    const out = findFreshResource(
      [{ id: "ancient", createdAt: "2026-11-20T09:00:00.000Z" }],
      null,
      T0,
    );
    expect(out).toBeNull();
  });

  it("يتجاهل الطابع الزمني غير الصالح في وضع الصورة المسبقة", () => {
    const out = findFreshResource(
      [{ id: "new-9", createdAt: "not-a-date" }],
      [],
      T0,
    );
    expect(out?.id).toBe("new-9");
  });

  it("يتجاهل الموارد بلا معرّف", () => {
    const out = findFreshResource(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      [{ id: "" }, { id: "new-1", createdAt: "2026-11-24T12:31:00.000Z" }] as any,
      [],
      T0,
    );
    expect(out?.id).toBe("new-1");
  });
});
