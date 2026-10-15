import { describe, expect, it } from "vitest";
import {
  DAY_NAMES_AR,
  decideSchoolClock,
  isSchoolDay,
  nextSchoolDay,
  sessionStates,
  toMinutes,
} from "./school-clock";

/* ============================================================
 * ساعة الأستاذ — تُختبر على كل يوم وكل ساعة (دوال نقية).
 * القرار الميداني: الأستاذ لا يريد أن يرى حصصًا صارت ماضية،
 * ولا أن تنتظره الشاشة حتى 17:00 لتفهم أنه يحضّر ليوم آخر.
 * ============================================================ */

const S = (startTime: string, endTime: string) => ({ startTime, endTime });
/** جدول qa3 الحقيقي ليوم الاثنين (4 حصص) */
const MONDAY = [S("08:00", "09:00"), S("09:00", "10:00"), S("14:00", "15:00"), S("15:00", "16:00")];

describe("أيام التدريس والعطلة", () => {
  it("الأحد…الخميس أيام تدريس، الجمعة والسبت عطلة", () => {
    expect([0, 1, 2, 3, 4].map(isSchoolDay)).toEqual([true, true, true, true, true]);
    expect([5, 6].map(isSchoolDay)).toEqual([false, false]);
  });

  it("أقرب يوم تدريس قادم يتخطى العطلة", () => {
    expect(nextSchoolDay(0)).toBe(1);
    expect(nextSchoolDay(4)).toBe(0); // الخميس ← الأحد
    expect(nextSchoolDay(5)).toBe(0); // الجمعة ← الأحد
    expect(nextSchoolDay(6)).toBe(0); // السبت ← الأحد
  });

  it("تحويل الوقت إلى دقائق ويرفض ما لا يُفهم", () => {
    expect(toMinutes("08:00")).toBe(480);
    expect(toMinutes("15:05")).toBe(905);
    expect(Number.isNaN(toMinutes("غير معروف"))).toBe(true);
    expect(Number.isNaN(toMinutes("25:00"))).toBe(true);
  });
});

describe("قرار الشاشة — أي يوم أعرض؟", () => {
  it("صباح يوم تدريس وفيه حصص قادمة ← اليوم نفسه (لا تحضير)", () => {
    const d = decideSchoolClock({ jsDay: 1, hour: 7, minute: 30, todaySlots: MONDAY });
    expect(d).toMatchObject({ targetDay: 1, isPrepMode: false, reason: "school-day" });
  });

  it("منتصف النهار مع فجوة (11:30 والحصص الباقية 14:00) ← يبقى على اليوم", () => {
    const d = decideSchoolClock({ jsDay: 1, hour: 11, minute: 30, todaySlots: MONDAY });
    expect(d.isPrepMode).toBe(false);
    expect(d.targetDay).toBe(1);
  });

  it("أنهى آخر حصة 16:00 وفتح المنصة 16:05 ← ينتقل للغد فورًا (لا ينتظر 17:00)", () => {
    const d = decideSchoolClock({ jsDay: 1, hour: 16, minute: 5, todaySlots: MONDAY });
    expect(d).toMatchObject({ targetDay: 2, isPrepMode: true, reason: "day-done", dayDone: true });
  });

  it("ليلًا 20:00 ولو بلا جدول ← تحضير ليوم الغد (قرار الأستاذ)", () => {
    const d = decideSchoolClock({ jsDay: 1, hour: 20, minute: 0, todaySlots: [] });
    expect(d).toMatchObject({ targetDay: 2, isPrepMode: true, reason: "evening" });
  });

  it("ليلة الخميس ← الأحد (لا جمعة ولا سبت)", () => {
    const d = decideSchoolClock({ jsDay: 4, hour: 21, minute: 0, todaySlots: MONDAY });
    expect(d.targetDay).toBe(0);
    expect(DAY_NAMES_AR[d.targetDay]).toBe("الأحد");
  });

  it("الجمعة والسبت ← وضع تحضير ليوم الأحد", () => {
    for (const jsDay of [5, 6]) {
      const d = decideSchoolClock({ jsDay, hour: 10, minute: 0, todaySlots: [] });
      expect(d).toMatchObject({ targetDay: 0, isPrepMode: true, isWeekend: true, reason: "weekend" });
    }
  });

  it("يوم تدريس بلا حصص مجدولة صباحًا ← يبقى اليوم (لا نخفي شيئًا بالتخمين)", () => {
    const d = decideSchoolClock({ jsDay: 3, hour: 9, minute: 0, todaySlots: [] });
    expect(d).toMatchObject({ targetDay: 3, isPrepMode: false, reason: "school-day" });
  });

  it("أوقات غير مفهومة في الجدول ← لا تُعتبر منتهية (سلامة ضد الجدول القديم)", () => {
    const d = decideSchoolClock({ jsDay: 2, hour: 15, minute: 0, todaySlots: [S("?", "?"), S("08:00", "09:00")] });
    expect(d.isPrepMode).toBe(true); // 08:00-09:00 مضت، وغير المفهوم لا يُحسب باقيًا
    expect(d.reason).toBe("day-done");
  });

  it("حد الساعة قابل للضبط (أستاذ ينتهي 12:30 ويريد التحضير من 13:00)", () => {
    const d = decideSchoolClock({ jsDay: 1, hour: 13, minute: 0, todaySlots: MONDAY, prepFromHour: 13 });
    expect(d).toMatchObject({ isPrepMode: true, reason: "evening" });
  });

  it("منتصف الليل (00:30) يوم الثلاثاء ← يعرض الثلاثاء نفسه لا الأربعاء", () => {
    /* حالة حيّة قِيسَت في الإنتاج: الأستاذ يفتح المنصة بعد منتصف الليل */
    const d = decideSchoolClock({ jsDay: 2, hour: 0, minute: 30, todaySlots: MONDAY });
    expect(d).toMatchObject({ targetDay: 2, isPrepMode: false });
  });
});

describe("حالة كل حصة (مضت/الآن/قادمة)", () => {
  it("يميّز ما مضى وما يجري وما يأتي", () => {
    expect(sessionStates(MONDAY, 8, 30)).toEqual(["now", "next", "next", "next"]);
    expect(sessionStates(MONDAY, 9, 30)).toEqual(["done", "now", "next", "next"]);
    expect(sessionStates(MONDAY, 12, 0)).toEqual(["done", "done", "next", "next"]);
    expect(sessionStates(MONDAY, 15, 59)).toEqual(["done", "done", "done", "now"]);
    expect(sessionStates(MONDAY, 16, 0)).toEqual(["done", "done", "done", "done"]);
  });

  it("نهاية الحصة تمامًا = مضت (لا تبقى «الآن» بعد الجرس)", () => {
    expect(sessionStates([S("08:00", "09:00")], 9, 0)).toEqual(["done"]);
  });

  it("وقت غير مفهوم ← «قادمة» (لا نخمّن أنها مضت)", () => {
    expect(sessionStates([S("", "")], 23, 0)).toEqual(["next"]);
  });
});
