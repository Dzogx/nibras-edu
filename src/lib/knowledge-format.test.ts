import { describe, expect, it } from "vitest";
import { structureKnowledge, knowledgeToPlainText } from "./knowledge-format";

/* قرار الأستاذ 2026-10-04: المضامين المعرفية منظمة — ترقيم، جداول، مخططات */

describe("structureKnowledge", () => {
  it("تعداد مرقوم → عناصر بترتيب جديد", () => {
    const b = structureKnowledge("أنواع الآثار: 1- آثار مادية مثل الأدوات الحجرية 2- آثار معنوية كالعادات والتقاليد");
    expect(b[0]!.type).toBe("ol");
    expect(b[0]!.items!.length).toBeGreaterThanOrEqual(2);
  });
  it("تعاريف متعانظة → جدول مصطلح/مضمون", () => {
    const b = structureKnowledge("المطر: تساقط ماء السماء، الري: إيصال الماء إلى الأرض، الجفاف: انحباس المطر طويلًا");
    expect(b[0]!.type).toBe("table");
    expect(b[0]!.rows!.length).toBe(3);
    expect(b[0]!.rows![0]![0]).toBe("المطر");
  });
  it("تتابع سببي → مخطط أسهم", () => {
    const b = structureKnowledge("الضغط الاستعماري → انتشار الوعي الوطني → انطلاق العمل المسلح");
    expect(b[0]!.type).toBe("flow");
    expect(b[0]!.items!.length).toBe(3);
  });
  it("فقرة طويلة من ثلاث جمل → عناصر مرقمة", () => {
    const b = structureKnowledge(
      "قامت الحضارة المصرية على ضفاف النيل. واعتمدت على الزراعة نظامًا اقتصاديًا. وخلّفت آثارًا خالدة كالأهرامات.",
    );
    expect(b[0]!.type).toBe("ol");
    expect(b[0]!.items!.length).toBe(3);
  });
  it("فقرة قصيرة تبقى فقرة (لا تفتيت)", () => {
    const b = structureKnowledge("الوثيقة التاريخية مصدر أساسي للمعرفة.");
    expect(b[0]!.type).toBe("p");
  });
  it("فارغ → بلا كتل", () => {
    expect(structureKnowledge("")).toEqual([]);
    expect(structureKnowledge(undefined)).toEqual([]);
  });
});

describe("knowledgeToPlainText (مسار DOCX)", () => {
  it("ترقيم صريح بلا CSS", () => {
    const t = knowledgeToPlainText("العناصر: 1- النفط 2- الغاز الطبيعي");
    expect(t).toMatch(/^1\. /);
    expect(t).toContain("2. ");
  });
  it("جدول نصي بسطر لكل مصطلح", () => {
    const t = knowledgeToPlainText("المطر: تساقط ماء السماء، الري: إيصال الماء إلى الأرض");
    expect(t.split("\n").length).toBe(2);
  });
});
