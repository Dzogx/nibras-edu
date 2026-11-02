import { describe, expect, it } from "vitest";
import { findExamSupports } from "./exam-support-search";

describe("باحث السندات الملائمة للتقويم", () => {
  it("يقترح حقائق موثقة لدرس الاحتلال بمصدر صادق", () => {
    const s = findExamSupports({ level: "السنة الرابعة متوسط", subject: "التاريخ", title: "الاحتلال الفرنسي للجزائر ومقاومته" });
    expect(s.length).toBeGreaterThan(0);
    expect(s[0]!.text).toMatch(/1830/);
    expect(s[0]!.origin).toContain("بنك الحقائق");
  });

  it("للثورة التحريرية يقترح حقيقة 1954 بمصدر موثق", () => {
    const s = findExamSupports({ level: "السنة الرابعة متوسط", subject: "التاريخ", title: "الثورة التحريرية" });
    expect(s.some((x) => /1954/.test(x.text))).toBe(true);
    expect(s.every((x) => /بنك الحقائق|مختبر الوثائق/.test(x.origin))).toBe(true);
  });

  it("للمساحة والتضاريس يقترح حقائق جغرافية", () => {
    const s = findExamSupports({ level: "السنة الرابعة متوسط", subject: "الجغرافيا", title: "مساحة الجزائر وتضاريسها" });
    expect(s.length).toBeGreaterThan(0);
    expect(s.map((x) => x.text).join(" ")).toMatch(/2\.381\.741|3002|48 ولاية|1541/);
  });

  it("للدستور يقترح حقائق التربية المدنية لا تاريخًا", () => {
    const s = findExamSupports({ level: "السنة الرابعة متوسط", subject: "التربية المدنية", title: "الدستور ومؤسسات الجمهورية" });
    expect(s.length).toBeGreaterThan(0);
    expect(s.every((x) => x.origin.includes("بنك الحقائق"))).toBe(true);
    expect(s.map((x) => x.text).join(" ")).toMatch(/2020|1963/);
  });

  it("يجد حقائق الجغرافيا الاقتصادية والقانون المضافة من المصادر الرسمية", () => {
    const dams = findExamSupports({ level: "السنة الثانية متوسط", subject: "الجغرافيا", title: "السدود والموارد المائية في الجزائر" });
    expect(dams.map((x) => x.text).join(" ")).toMatch(/110/);
    const law = findExamSupports({ level: "السنة الرابعة متوسط", subject: "التربية المدنية", title: "القانون ودرجاته" });
    expect(law.map((x) => x.text).join(" ")).toMatch(/6 درجات/);
    const pop = findExamSupports({ level: "السنة الرابعة متوسط", subject: "الجغرافيا", title: "السكان وتوزيعهم في الجزائر" });
    expect(pop.map((x) => x.text).join(" ")).toMatch(/46 مليون|48 ولاية/);
  });

  it("لا يخلط نداء نوفمبر بوثائق 1830", () => {
    const s = findExamSupports({ level: "السنة الرابعة متوسط", subject: "التاريخ", title: "نداء أول نوفمبر واستنتاج دلالاته" });
    expect(s.map((x) => x.text).join(" ")).not.toMatch(/1830|بورمون/);
  });

  it("يفرّق بين مستويين في خط الزمن المقرر", () => {
    const first = findExamSupports({ level: "السنة الأولى متوسط", subject: "التاريخ", title: "قرطاجة والممالك القديمة" });
    expect(first.some((x) => x.origin.includes("مختبر"))).toBe(true);
    const fourth = findExamSupports({ level: "السنة الرابعة متوسط", subject: "التاريخ", title: "قرطاجة والممالك القديمة" });
    expect(fourth.some((x) => x.origin.includes("مختبر"))).toBe(false);
  });

  it("لا يقترح شيئًا عند غياب المطابقة بدل الاختلاق", () => {
    expect(findExamSupports({ level: "السنة الرابعة متوسط", subject: "التاريخ", title: "درس بلا أي رابط معروض" })).toEqual([]);
  });
});
