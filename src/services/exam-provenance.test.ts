import { describe, expect, it } from "vitest";
import { buildExamProvenance } from "./exam-provenance";

/* ============================================================
 * P1-4 (تدقيق 28 نوفمبر 2026): ورقة السيناريو المرجعي (تاريخ + جغرافيا، مقطعان) كانت
 * تحمل «unmatched / 0.3 / مذكرة رقم 10 (جغرافيا)» — مصدر مأخوذ من أول درس لا من الورقة
 * المشتركة. الآن تُحسب الحالة فعليًا من مطابقة الوضعيات المغذّاة للوضعيات الرسمية.
 * ============================================================ */

const base = { generator: "semester_exam", model: "m-1", generatedAt: "2026-11-30T00:00:00Z" };
const OFFICIAL = ["الوثيقة التاريخية: أنواعها", "مؤتمر الصومام (1956)", "الموقع الفلكي للجزائر"];

const common = { base, level: "السنة الرابعة متوسط", subject: "التاريخ والجغرافيا", officialTitles: OFFICIAL };

describe("buildExamProvenance", () => {
  it("كل الوضعيات رسمية → confirmed بثقة كاملة ولا نسب إلى مذكرة", () => {
    const p = buildExamProvenance({
      ...common,
      situations: [
        { title: "الوثيقة التاريخية: أنواعها", subject: "التاريخ", segment: "الوثائق التاريخية", source: "official" },
        { title: "الموقع الفلكي للجزائر", subject: "الجغرافيا", segment: "التنوع والتباين الطبيعي", source: "official" },
      ],
    });
    expect(p.matchingStatus).toBe("confirmed");
    expect(p.confidence).toBe(1);
    expect(p.sourceTitle).toContain("الوضعيات الرسمية");
    expect(p.sourceTitle).not.toContain("مذكرة رقم");
    expect(p.sourceLocation).toContain("الوثائق التاريخية");
    expect(p.sourceLocation).toContain("التنوع والتباين الطبيعي");
  });

  it("وضعية من مذكرات الأستاذ بعنوان يطابق الرسمي (حتى بقوس أو تشكيل) → تُحسب مطابقة", () => {
    const p = buildExamProvenance({
      ...common,
      situations: [{ title: "مؤتمر  الصُّومام", subject: "التاريخ", segment: "الاحتلال", source: "taught" }],
    });
    expect(p.matchingStatus).toBe("confirmed");
  });

  it("نصف مطابق → probable_needs_review بثقة النسبة؛ أقل من النصف → unmatched", () => {
    const half = buildExamProvenance({
      ...common,
      situations: [
        { title: "مؤتمر الصومام", segment: "ب", source: "taught" },
        { title: "عنوان من اختراع الأستاذ", segment: "ب", source: "taught" },
      ],
    });
    expect(half.matchingStatus).toBe("probable_needs_review");
    expect(half.confidence).toBe(0.5);
    const low = buildExamProvenance({
      ...common,
      situations: [
        { title: "مؤتمر الصومام", segment: "ب", source: "taught" },
        { title: "عنوان أول مختلف تمامًا", segment: "ب", source: "taught" },
        { title: "عنوان ثانٍ مختلف تمامًا", segment: "ب", source: "taught" },
      ],
    });
    expect(low.matchingStatus).toBe("unmatched");
  });

  it("بلا وضعيات → unmatched بثقة صفر", () => {
    const p = buildExamProvenance({ ...common, situations: [] });
    expect(p.matchingStatus).toBe("unmatched");
    expect(p.confidence).toBe(0);
  });

  it("يحافظ على generator وmodel وgeneratedAt (يعتمد عليها الاعتماد الصارم)", () => {
    const p = buildExamProvenance({ ...common, situations: [{ title: "مؤتمر الصومام", segment: "ب", source: "official" }] });
    expect(p.generator).toBe("semester_exam");
    expect(p.model).toBe("m-1");
    expect(p.generatedAt).toBe("2026-11-30T00:00:00Z");
  });

  it("يتحمّل مدخلات مشوّهة دون رمي", () => {
    expect(() => buildExamProvenance({ ...common, situations: [null, { title: 5 }, {}] as never })).not.toThrow();
  });
});
