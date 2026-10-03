import { describe, expect, it } from "vitest";
import { parsePastedSlots, timetableSchema } from "./timetable";

describe("timetable: الأقسام المسندة واللصق الجماعي", () => {
  it("التوافق الخلفي: حمولة قديمة بلا assignedSections تُقبل", () => {
    const r = timetableSchema.safeParse({ slots: [], schoolName: "متوسطة" });
    expect(r.success).toBe(true);
    expect(r.data!.assignedSections).toEqual([]);
  });
  it("اللصق الجماعي: أسطر صحيحة تُحلل وخاطئة تُعدّ", () => {
    const r = parsePastedSlots(
      ["الأحد 08:00-09:00 4/1 تاريخ", "الاثنين 10:00-11:00 3/2 جغرافيا", "سطر خاطئ", "الثلاثاء 8:00-9:00 2/1 مدنية"].join("\n"),
    );
    expect(r.slots).toHaveLength(3);
    expect(r.skipped).toBe(1);
    expect(r.slots[0]).toMatchObject({ day: 0, startTime: "08:00", endTime: "09:00", section: "4/1", subject: "التاريخ" });
    expect(r.slots[2]).toMatchObject({ day: 2, section: "2/1", subject: "التربية المدنية" });
  });
  it("جرس ما قبل الاستراحة 55 د → صف الورقة (9:00-9:55 ≡ 9:00-10:00)", () => {
    const r = parsePastedSlots("الاثنين 09:00-09:55 4م2 ق2 جغرافيا");
    expect(r.slots[0]).toMatchObject({ startTime: "09:00", endTime: "10:00", section: "4م2" });
  });
  it("جرس ما بعد الاستراحة 55 د أيضًا: 10:05-11:00 ≡ 10:00-11:00 و 16:05-17:00 ≡ 16:00-17:00", () => {
    const r = parsePastedSlots(["الثلاثاء 10:05-11:00 2م2 ق11 تاريخ", "الأربعاء 16:05-17:00 4م1 ق1 مدنية"].join("\n"));
    expect(r.slots[0]).toMatchObject({ startTime: "10:00", endTime: "11:00" });
    expect(r.slots[1]).toMatchObject({ startTime: "16:00", endTime: "17:00" });
  });
  it("قاعدة الأستاذ: ليست كل الحصص 55 د — فترة ليست جرسًا فعليًا تبقى كما كُتبت", () => {
    const r = parsePastedSlots(["الأحد 08:00-08:55 4م1 ق1 تاريخ", "الاثنين 11:00-11:55 2م3 ق12 جغرافيا"].join("\n"));
    expect(r.slots[0]).toMatchObject({ startTime: "08:00", endTime: "08:55" });
    expect(r.slots[1]).toMatchObject({ startTime: "11:00", endTime: "11:55" });
  });
  it("القاعة اختيارية في اللصق وتُحفظ", () => {
    const r = parsePastedSlots("الأحد 14:00-15:00 4/1 ق12 اجتماعيات");
    expect(r.slots[0]).toMatchObject({ section: "4/1", room: "ق12", subject: "اجتماعيات" });
  });
});
