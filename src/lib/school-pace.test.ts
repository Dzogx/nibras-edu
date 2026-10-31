import { describe, expect, it } from "vitest";
import { suggestedSituationIndex, officialThisWeek, matchOfficialSituation } from "./school-pace";
import { calendarProgress } from "@/data/annual-calendar-2026";

describe("اقتراح الوضعية حسب ما دُرّس والأسبوع", () => {
  it("إن وُجدت دروس ينتقل للتالية", () => {
    expect(suggestedSituationIndex({ total: 3, taughtCount: 2 })).toBe(2);
  });
  it("الأسبوع الثالث بلا تأشير ≈ الوضعية الثانية", () => {
    expect(suggestedSituationIndex({ total: 3, taughtCount: 0, week: 3 })).toBe(1);
  });
  it("21 أكتوبر 2026 — 1م تاريخ حسب تدرج ورقلة", () => {
    const c = officialThisWeek("1AM", "sub-hist", new Date("2026-10-21"));
    expect(c?.title).toContain("الآثار");
  });
});

describe("ميزان التدرج لا المعدّل التقريبي", () => {
  it("أكتوبر أسبوع 3 — 4م تاريخ = نداء نوفمبر وليس الوضعية الأولى", () => {
    const p = calendarProgress("4AM", "hist", new Date("2026-10-21"));
    expect(p.cell?.title).toMatch(/نوفمبر/);
    expect(p.expectedDone).toBeGreaterThanOrEqual(1);
    expect(p.nextTitle).not.toMatch(/نوفمبر/);
    expect(p.nextTitle.length).toBeGreaterThan(0);
  });
  it("مولّد التحضير يطابق نوفمبر لا الوضعية الأولى في المقطع", () => {
    const official = officialThisWeek("4AM", "sub-hist", new Date("2026-10-21"));
    const sits = [
      { title: "خطوات دراسة الوثيقة التاريخية" },
      { title: "دراسة رسالة بولينياك" },
      { title: "نداء أول نوفمبر واستنتاج دلالاته" },
    ];
    const hit = matchOfficialSituation(official?.title, sits);
    expect(hit?.title).toMatch(/نوفمبر/);
  });
});
