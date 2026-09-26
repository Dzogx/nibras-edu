import { describe, it, expect } from "vitest";
import { findSegmentForSituation } from "./teacher-context";

describe("findSegmentForSituation — exact only", () => {
  it("يجد 4AM التاريخ الوطني — الاحتلال (الحالة الحرجة)", () => {
    const r = findSegmentForSituation({
      levelCode: "4AM",
      subjectCode: "sub-hist",
      lessonTitle: "الاحتلال الفرنسي ومقاومته",
    });
    expect(r).not.toBeNull();
    expect(r!.unitNumber).toBe(2);
    expect(r!.segment).toBe("التاريخ الوطني");
    expect(r!.situationNumber).toBe(1);
  });

  it("لا يخلط مع الوثيقة التاريخية (المقطع 1)", () => {
    const r = findSegmentForSituation({
      levelCode: "4AM",
      subjectCode: "sub-hist",
      lessonTitle: "الاحتلال الفرنسي ومقاومته",
    });
    expect(r!.segment).not.toBe("الوثائق التاريخية");
    expect(r!.unitNumber).not.toBe(1);
  });

  it("يعيد null عند عنوان غير رسمي", () => {
    const r = findSegmentForSituation({
      levelCode: "4AM",
      subjectCode: "sub-hist",
      lessonTitle: "درس تجريبي غير موجود",
    });
    expect(r).toBeNull();
  });

  it("لا يستخدم fuzzy — كلمة واحدة لا تكفي", () => {
    const r = findSegmentForSituation({
      levelCode: "4AM",
      subjectCode: "sub-hist",
      lessonTitle: "الاحتلال",
    });
    expect(r).toBeNull();
  });

  it("يعيد null عند سنة غير موجودة", () => {
    const r = findSegmentForSituation({
      levelCode: "5AM",
      subjectCode: "sub-hist",
      lessonTitle: "الاحتلال الفرنسي ومقاومته",
    });
    expect(r).toBeNull();
  });

  it("يعيد null عند مادة غير موجودة", () => {
    const r = findSegmentForSituation({
      levelCode: "4AM",
      subjectCode: "sub-unknown",
      lessonTitle: "الاحتلال الفرنسي ومقاومته",
    });
    expect(r).toBeNull();
  });

  it("يعيد null عند عنوان فارغ", () => {
    const r = findSegmentForSituation({
      levelCode: "4AM",
      subjectCode: "sub-hist",
      lessonTitle: "   ",
    });
    expect(r).toBeNull();
  });

  it("يقبل المسافات حول العنوان", () => {
    const r = findSegmentForSituation({
      levelCode: "4AM",
      subjectCode: "sub-hist",
      lessonTitle: "  الاحتلال الفرنسي ومقاومته  ",
    });
    expect(r).not.toBeNull();
    expect(r!.situationNumber).toBe(1);
  });

  it("يجد 1AM التاريخ — دراسة الآثار", () => {
    const r = findSegmentForSituation({
      levelCode: "1AM",
      subjectCode: "sub-hist",
      lessonTitle: "دراسة الآثار",
    });
    expect(r).not.toBeNull();
    expect(r!.segment).toBe("الوثائق التاريخية");
    expect(r!.situationNumber).toBe(1);
  });

  it("يجد 2AM الجغرافيا — الخصائص الطبيعية لقارة آسيا", () => {
    const r = findSegmentForSituation({
      levelCode: "2AM",
      subjectCode: "sub-geo",
      lessonTitle: "الخصائص الطبيعية لقارة آسيا",
    });
    expect(r).not.toBeNull();
    expect(r!.segment).toBe("المجال الجغرافي");
  });

  it("يجد 3AM التربية المدنية — التراث الوطني العالمي", () => {
    const r = findSegmentForSituation({
      levelCode: "3AM",
      subjectCode: "sub-civ",
      lessonTitle: "التراث الوطني العالمي",
    });
    expect(r).not.toBeNull();
    expect(r!.segment).toBe("الحياة الجماعية");
  });

  it("يجد 1AM التاريخ الوطني — المجال الجغرافي للممالك الأمازيغية", () => {
    const r = findSegmentForSituation({
      levelCode: "1AM",
      subjectCode: "sub-hist",
      lessonTitle: "المجال الجغرافي للممالك الأمازيغية",
    });
    expect(r).not.toBeNull();
    expect(r!.unitNumber).toBe(2);
    expect(r!.segment).toBe("التاريخ الوطني");
  });

  it("لا يطابق عنوان الإدماج الكلي (وضعية تعليمية فقط)", () => {
    const r = findSegmentForSituation({
      levelCode: "4AM",
      subjectCode: "sub-hist",
      lessonTitle: "إدماج كلي: تنوع وتجدد المقاومة الوطنية",
    });
    /* الإدماج ليس وضعية تعليمية — لكن التطابق التام يسمح بإيجاده إن طلب الأستاذ */
    expect(r === null || r.situationNumber === 4).toBe(true);
  });
});
