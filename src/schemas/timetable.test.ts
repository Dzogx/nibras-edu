import { describe, expect, it } from "vitest";
import { parsePastedSlots, timetableSchema, canonicalTimeRange, rowBells, DEFAULT_BREAKS } from "./timetable";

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

describe("timetable: أجراس المؤسسة إعدادٌ لا فرض (قرار الأستاذ 2026-10-12)", () => {
  const custom = { morningStart: "10:00", morningEnd: "10:15", eveningStart: "16:00", eveningEnd: "16:15" };
  it("الافتراضي يبقى أجراس ورقلة المعلومة", () => {
    expect(canonicalTimeRange("09:00", "09:55")).toEqual({ start: "09:00", end: "10:00" });
    expect(canonicalTimeRange("09:00", "09:55", custom)).toEqual({ start: "09:00", end: "09:55" });
  });
  it("بأجراس مخصصة: الجرس ينتهي ببداية الاستراحة ويبدأ بنهايتها", () => {
    const custom2 = { morningStart: "09:50", morningEnd: "10:10", eveningStart: "15:50", eveningEnd: "16:10" };
    expect(canonicalTimeRange("09:00", "09:50", custom2)).toEqual({ start: "09:00", end: "10:00" });
    expect(canonicalTimeRange("10:10", "11:00", custom2)).toEqual({ start: "10:00", end: "11:00" });
    expect(canonicalTimeRange("16:10", "17:00", custom2)).toEqual({ start: "16:00", end: "17:00" });
    expect(canonicalTimeRange("09:00", "09:55", custom)).toEqual({ start: "09:00", end: "09:55" });
  });
  it("تصريحات اللصق تُظهر التطبيع لا تُخفيه", () => {
    const r = parsePastedSlots("الاثنين 09:00-09:55 4م2 ق2 جغرافيا");
    expect(r.normalized).toEqual(["09:00-09:55 ← 09:00-10:00 (صف الورقة)"]);
    const custom2 = { morningStart: "09:50", morningEnd: "10:10", eveningStart: "15:50", eveningEnd: "16:10" };
    const c = parsePastedSlots("الاثنين 09:00-09:50 4م2 ق2 جغرافيا", custom2);
    expect(c.slots[0]).toMatchObject({ startTime: "09:00", endTime: "10:00" });
    expect(c.normalized).toEqual(["09:00-09:50 ← 09:00-10:00 (صف الورقة)"]);
  });
  it("سطر العروض يظهر جرس المؤسسة لا الجرس الافتراضي", () => {
    expect(rowBells(custom)["10:00-11:00"]).toBe("الجرس 10:15 ← 11:00");
    expect(rowBells(DEFAULT_BREAKS)["10:00-11:00"]).toBe("الجرس 10:05 ← 11:00");
  });
  it("dayEndHour يُقبل ويُحفظ، وغيابه = تلقائي", () => {
    const withHour = timetableSchema.safeParse({ slots: [], schoolName: "م", dayEndHour: 16 });
    expect(withHour.success).toBe(true);
    expect(withHour.data!.dayEndHour).toBe(16);
    const auto = timetableSchema.safeParse({ slots: [], schoolName: "م" });
    expect(auto.success).toBe(true);
    expect(auto.data!.dayEndHour).toBeUndefined();
    const bad = timetableSchema.safeParse({ slots: [], schoolName: "م", dayEndHour: 3 });
    expect(bad.success).toBe(false);
  });
});
