import { describe, expect, it } from "vitest";
import { parseCustomExamConcepts, segmentOrderForLesson } from "./exam-segments";

describe("مطابقة المقطع لمولد الاختبارات — مفتاح المستوى والمادة والمقطع", () => {
  it("يطابق اسم المقطع كاملًا بعد إزالة بطاقة رقم المقطع والمدة", () => {
    expect(segmentOrderForLesson("المقطع الأول: المجال الجغرافي (10 سا)", "الجغرافيا", "السنة الثانية متوسط")).toBe(0);
    expect(segmentOrderForLesson("المقطع الثاني: السكان والتنمية (12 سا)", "الجغرافيا", "السنة الأولى متوسط")).toBe(1);
    expect(segmentOrderForLesson("الوثائق التاريخية", "التاريخ", "السنة الرابعة متوسط")).toBe(0);
    expect(segmentOrderForLesson("الحياة الجماعية", "التربية المدنية", "السنة الثانية متوسط")).toBe(0);
  });

  it("يرفض الكلمات الجزئية والمقاطع غير المعروفة ولا ينسخها للفصول الثلاثة", () => {
    expect(segmentOrderForLesson("المجال", "الجغرافيا", "السنة الثانية متوسط")).toBe(-1);
    expect(segmentOrderForLesson("مقطع غير موجود", "التاريخ", "السنة الثانية متوسط")).toBe(-1);
    expect(segmentOrderForLesson("المجال الجغرافي", "التاريخ", "السنة الثانية متوسط")).toBe(-1);
    expect(segmentOrderForLesson("المجال الجغرافي", "الجغرافيا", "مستوى غير معروف")).toBe(-1);
  });

  it("يقبل رقم المقطع الصريح فقط حين لا يوجد اسم مفصل", () => {
    expect(segmentOrderForLesson("المقطع 2", "التاريخ", "السنة الثالثة متوسط")).toBe(1);
    expect(segmentOrderForLesson("المقطع الثالث", "التربية المدنية", "السنة الرابعة متوسط")).toBe(2);
  });

  it("المفاهيم المخصصة لا تُسند إلى مادة بالتخمين أو التناوب", () => {
    expect(parseCustomExamConcepts(["التاريخ: الآثار", "الجغرافيا: المجال الجغرافي"], true, "التاريخ")).toEqual({
      concepts: [
        { subject: "التاريخ", title: "الآثار" },
        { subject: "الجغرافيا", title: "المجال الجغرافي" },
      ],
    });
    expect(parseCustomExamConcepts(["الخصائص الطبيعية لقارة آسيا"], true, "التاريخ").error).toContain("لا أوزّعها بالتخمين");
    expect(parseCustomExamConcepts(["التاريخ: الآثار"], true, "التاريخ").error).toContain("أضف مفهومًا واحدًا على الأقل من الجغرافيا");
    expect(parseCustomExamConcepts(["تاريخ: الآثار"], true, "التاريخ").error).toBeTruthy();
    expect(parseCustomExamConcepts(["الحوار"], false, "التربية المدنية").concepts).toEqual([
      { subject: "التربية المدنية", title: "الحوار" },
    ]);
  });
});
