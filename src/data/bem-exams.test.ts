import { describe, expect, it } from "vitest";
import {
  BEM_SITUATIONS,
  BEM_TOPIC_STATS,
  BEM_OPENERS,
  BEM_STRUCTURE_GUIDE,
  bemExamplesFor,
  bemCoverageYears,
} from "./bem-exams";

/* ============================================================
 * اختبارات مختبر BEM — تحليل امتحانات 2007-2024
 * ============================================================ */

describe("قاعدة وضعيات BEM", () => {
  it("تضم وضعيات حقيقية من سنوات متعددة ومواد متعددة", () => {
    expect(BEM_SITUATIONS.length).toBeGreaterThanOrEqual(14);
    const subjects = new Set(BEM_SITUATIONS.map((s) => s.subject));
    expect(subjects.has("التاريخ")).toBe(true);
    expect(subjects.has("الجغرافيا")).toBe(true);
    expect(subjects.has("التربية المدنية")).toBe(true);
    const years = BEM_SITUATIONS.map((s) => s.year);
    expect(Math.min(...years)).toBeLessThanOrEqual(2007);
    expect(Math.max(...years)).toBeGreaterThanOrEqual(2022);
    for (const s of BEM_SITUATIONS) {
      expect(s.context.length, `سياق ${s.year}`).toBeGreaterThan(60);
      expect(s.instruction.length).toBeGreaterThan(20);
      expect(s.topics.length).toBeGreaterThan(0);
    }
  });

  it("الإحصاءات مرتبة تنازليًا وصحيحة البنية", () => {
    expect(BEM_TOPIC_STATS.length).toBeGreaterThanOrEqual(10);
    for (let i = 1; i < BEM_TOPIC_STATS.length; i++) {
      expect(BEM_TOPIC_STATS[i]!.count).toBeLessThanOrEqual(BEM_TOPIC_STATS[i - 1]!.count);
    }
    // الثورة التحريرية والاستعمار في الصدارة (واقع الامتحانات)
    const top5 = BEM_TOPIC_STATS.slice(0, 4).map((t) => t.topic);
    expect(top5.some((t) => /استعمار|الثورة|الحركة الوطنية/.test(t))).toBe(true);
  });

  it("الصيغ الافتتاحية والدليل البنيوي جاهزان للمطالبات", () => {
    expect(BEM_OPENERS.length).toBeGreaterThanOrEqual(8);
    expect(BEM_STRUCTURE_GUIDE).toContain("السياق");
    expect(BEM_STRUCTURE_GUIDE).toContain("السندات");
    expect(BEM_STRUCTURE_GUIDE).toContain("التعليمة");
  });
});

describe("ترشيح أمثلة BEM", () => {
  it("يفضل نفس المادة", () => {
    const examples = bemExamplesFor("التاريخ", 2);
    expect(examples.length).toBe(2);
    expect(examples[0]!.subject).toBe("التاريخ");
  });

  it("الجغرافيا تعطي وضعيات جغرافية", () => {
    const examples = bemExamplesFor("الجغرافيا", 1);
    expect(examples[0]!.subject).toBe("الجغرافيا");
  });

  it("مادة غير معروفة: قائمة فارغة", () => {
    expect(bemExamplesFor("فيزياء")).toEqual([]);
  });

  it("التغطية الزمنية سليمة", () => {
    const cov = bemCoverageYears();
    expect(cov.from).toBeLessThan(cov.to);
    expect(cov.count).toBeGreaterThanOrEqual(9);
  });
});
