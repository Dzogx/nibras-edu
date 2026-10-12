import { describe, expect, it } from "vitest";
import { linkDraftRows, normalizePersonName, parseMultiTeacherPaste } from "./institution-draft";

/* ============================================================
 * R4 طور 2 — اختبارات اللصق المتعدد والربط الحتمي
 * ============================================================ */

describe("لصق المنسّق متعدد الأساتذة", () => {
  it("سطر كامل بقاعة يُحلل", () => {
    const r = parseMultiTeacherPaste("بن يوسف كريم الاثنين 08:00-09:00 4م2 ق2 التاريخ");
    expect(r.skipped).toBe(0);
    expect(r.rows[0]!).toMatchObject({
      teacher: "بن يوسف كريم",
      day: 1,
      startTime: "08:00",
      endTime: "09:00",
      section: "4م2",
      room: "ق2",
      subject: "التاريخ",
    });
  });
  it("القاعة اختيارية وأسماء الأيام أو أرقامها", () => {
    const r = parseMultiTeacherPaste(["حمدي سارة 0 14:00-15:00 4م1 الجغرافيا", "عمراني زينب الثلاثاء 10:00-11:00 2م2 التربية المدنية"].join("\n"));
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0]!).toMatchObject({ day: 0, teacher: "حمدي سارة", subject: "الجغرافيا" });
    expect(r.rows[1]!).toMatchObject({ day: 2, room: undefined });
  });
  it("جرس 55د يُطبَّع ويُصرَّح", () => {
    const r = parseMultiTeacherPaste("بلحاج محمد الاثنين 09:00-09:55 2م3 ق12 التاريخ");
    expect(r.rows[0]!).toMatchObject({ startTime: "09:00", endTime: "10:00" });
    expect(r.normalized).toEqual(["بلحاج محمد: 09:00-09:55 ← 09:00-10:00"]);
  });
  it("السطر الناقص يُعدّ ولا يُخمن", () => {
    const r = parseMultiTeacherPaste(["سطر عبثي", "قاسمي أمينة الاثنين 08:00-09:00 2م1 التاريخ"].join("\n"));
    expect(r.skipped).toBe(1);
    expect(r.rows).toHaveLength(1);
  });
});

describe("الربط عند النشر", () => {
  const teachers = [
    {
      userId: "u1",
      fullName: "الهاشمي عبيدلي",
      slots: [{ id: "s1", day: 1, section: "4م2", startTime: "08:00", endTime: "09:00" }],
    },
  ];
  it("اسم بخلاف إملائي بسيط + خانة مطابقة ← مرتبط", () => {
    const r = linkDraftRows(
      [{ teacher: "الهاشمي عبيدلي", day: 1, startTime: "08:00", endTime: "09:00", section: "4م2", subject: "التاريخ" }],
      teachers,
    );
    expect(r[0]).toMatchObject({ reason: "linked", linkedUserId: "u1", linkedSlotId: "s1" });
  });
  it("اسم مختلف تمامًا ← no-teacher صريح لا ربط قسري", () => {
    const r = linkDraftRows(
      [{ teacher: "شخص آخر", day: 1, startTime: "08:00", endTime: "09:00", section: "4م2", subject: "التاريخ" }],
      teachers,
    );
    expect(r[0]!.reason).toBe("no-teacher");
    expect(r[0]!.linkedUserId).toBeNull();
  });
  it("أستاذ معروف بخانة غير موجودة في جدوله الموسوم ← no-slot", () => {
    const r = linkDraftRows(
      [{ teacher: "الهاشمي عبيدلي", day: 3, startTime: "10:00", endTime: "11:00", section: "2م1", subject: "التاريخ" }],
      teachers,
    );
    expect(r[0]).toMatchObject({ reason: "no-slot", linkedUserId: "u1", linkedSlotId: null });
  });
  it("تطبيع الأسماء: همزات وتاء مربوطة وتشكيل", () => {
    expect(normalizePersonName("أسماء  حمزةةْ")).toBe("اسماء حمزهه");
  });
});
