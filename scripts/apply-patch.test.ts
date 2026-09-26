import { describe, it, expect } from "vitest";
import patch from "./patches/4AM-history-m2-s1.json";
import { situationExtendedSchema } from "@/schemas/curriculum";
import curriculumMap from "@/data/curriculum-map.json";

describe("PR-2 patch — الحالة الحرجة 4AM", () => {
  it("الـ patch يحتوي كل الحقول الـ 8 الجديدة", () => {
    const expected = [
      "problemSituation",
      "supports",
      "instructions",
      "product",
      "partialIntegration",
      "concepts",
      "values",
      "bloomTags",
    ];
    expected.forEach((field) => {
      expect(patch.patch).toHaveProperty(field);
    });
  });

  it("problemSituation تحتوي global + partial غير فارغين", () => {
    expect(patch.patch.problemSituation.global.length).toBeGreaterThan(50);
    expect(patch.patch.problemSituation.partial.length).toBeGreaterThan(50);
  });

  it("concepts مصفوفة بـ 10 عناصر", () => {
    expect(patch.patch.concepts).toHaveLength(10);
  });

  it("values مصفوفة بـ 4 عناصر", () => {
    expect(patch.patch.values).toHaveLength(4);
  });

  it("bloomTags مصفوفة بـ 8 عناصر كلها بقيم bloom صحيحة", () => {
    const valid = ["remember", "understand", "apply", "analyze", "evaluate", "create"];
    expect(patch.patch.bloomTags).toHaveLength(8);
    patch.patch.bloomTags.forEach((tag) => {
      expect(valid).toContain(tag.bloom);
    });
  });

  it("supports تحوي خرائط + جدول + نص + صور", () => {
    expect(patch.patch.supports.maps.length).toBe(3);
    expect(patch.patch.supports.tables.length).toBe(1);
    expect(patch.patch.supports.texts.length).toBe(1);
    expect(patch.patch.supports.images.length).toBe(3);
  });

  it("instructions تغطي first → fourth", () => {
    expect(patch.patch.instructions.first).toBeTruthy();
    expect(patch.patch.instructions.second).toBeTruthy();
    expect(patch.patch.instructions.third).toBeTruthy();
    expect(patch.patch.instructions.fourth).toBeTruthy();
  });

  it("الحالة الحرجة الأصلية — 4AM التاريخ م2 و1 — موجودة و 13 حقلًا صحيحة", () => {
    const y4 = (curriculumMap as any)["السنة الرابعة متوسط"]["التاريخ"].units;
    const m2 = y4.find((u: any) => u.unitNumber === 2);
    expect(m2).toBeDefined();
    expect(m2.unitTitle).toBe("التاريخ الوطني");

    const s1 = m2.situations.find((s: any) => s.situationNumber === 1);
    expect(s1).toBeDefined();
    expect(s1.situationTitle).toBe("الاحتلال الفرنسي ومقاومته");
    expect(s1.duration).toBe("5 سا و30 د");
    expect(s1.competency).toContain("يقدم عرضا");
    expect(s1.resources.length).toBeGreaterThan(0);
    expect(s1.learningElements.length).toBeGreaterThan(0);
    expect(s1.sources.length).toBeGreaterThan(0);
  });

  it("بعد تطبيق patch — situationExtendedSchema يقبل الوضعية", () => {
    const y4 = (curriculumMap as any)["السنة الرابعة متوسط"]["التاريخ"].units;
    const m2 = y4.find((u: any) => u.unitNumber === 2);
    const s1 = m2.situations.find((s: any) => s.situationNumber === 1);

    const merged = { ...s1, ...patch.patch };
    expect(() => situationExtendedSchema.parse(merged)).not.toThrow();
  });

  it("الـ patch لا يحذف أي حقل من الـ 13 الأصلية", () => {
    const original13 = [
      "situationNumber",
      "situationTitle",
      "isIntegration",
      "duration",
      "competency",
      "compositeCompetency",
      "resources",
      "learningElements",
      "sources",
      "activity",
      "relation",
      "sourceRef",
      "verifiedFrom",
    ];
    original13.forEach((field) => {
      expect(patch.patch).not.toHaveProperty(field);
    });
  });

  it("يستهدف وضعية واحدة فقط بالمفتاح الرباعي", () => {
    expect(patch._meta.level).toBe("4AM");
    expect(patch._meta.subject).toBe("التاريخ");
    expect(patch._meta.unitNumber).toBe(2);
    expect(patch._meta.situationNumber).toBe(1);
  });
});
