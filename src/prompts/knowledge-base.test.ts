import { describe, it, expect } from "vitest";
import { teacherContextPromptSection } from "@/services/teacher-context";
import type { TeacherContext } from "@/services/teacher-context";

const baseCtx: TeacherContext = {
  userId: "test-user",
  teacherName: "أ. اختبار",
  school: "",
  wilaya: "",
  level: "السنة الرابعة متوسط",
  levelShort: "4AM",
  subject: "التاريخ",
  subjectKey: "history",
  segment: "التاريخ الوطني",
  lessonTitle: "الاحتلال الفرنسي ومقاومته",
  competency: "يقدم عرضا حول سير الاحتلال...",
  comprehensiveCompetency: "تحليل نقدي للتطورات التاريخية للجزائر",
  officialSituations: [],
  isOfficialLesson: true,
  lessonsCreated: 0,
  resourcesCreated: 0,
  lastCorrections: 0,
  weakestCriterion: "",
  memoAvailable: true,
  memoSource: "مذكرة دحمان 01",
  keyConcepts: [],
  verifiedDates: [],
};

describe("teacherContextPromptSection — backward compatible", () => {
  it("يعرض السياق الأساسي", () => {
    const out = teacherContextPromptSection(baseCtx);
    expect(out).toContain("السنة الرابعة متوسط");
    expect(out).toContain("التاريخ");
    expect(out).toContain("التاريخ الوطني");
  });

  it("يعرض الكفاءة الختامية", () => {
    const out = teacherContextPromptSection(baseCtx);
    expect(out).toContain("يقدم عرضا");
  });
});

describe("teacherContextPromptSection — بعد إثراء Knowledge Base", () => {
  it("يعرض الوضعية المشكلة الأم", () => {
    const out = teacherContextPromptSection(baseCtx);
    expect(out).toContain("الوضعية المشكلة الأم");
  });

  it("يعرض الوضعية المشكلة الجزئية", () => {
    const out = teacherContextPromptSection(baseCtx);
    expect(out).toContain("الوضعية المشكلة الجزئية");
  });

  it("يعرض السندات المتوفرة مع الخرائط", () => {
    const out = teacherContextPromptSection(baseCtx);
    expect(out).toContain("السندات المتوفرة");
    expect(out).toContain("خرائط الاحتلال");
  });

  it("يعرض التعليمات الرسمية", () => {
    const out = teacherContextPromptSection(baseCtx);
    expect(out).toContain("التعليمات الرسمية");
    expect(out).toContain("الحصار البحري");
  });

  it("يعرض المنتوج المتوقع والإدماج الجزئي", () => {
    const out = teacherContextPromptSection(baseCtx);
    expect(out).toContain("المنتوج المتوقع");
    expect(out).toContain("الإدماج الجزئي");
  });

  it("يعرض المفاهيم الأساسية", () => {
    const out = teacherContextPromptSection(baseCtx);
    expect(out).toContain("المفاهيم الأساسية");
    expect(out).toContain("سطاوالي");
  });

  it("يعرض القيم المستهدفة", () => {
    const out = teacherContextPromptSection(baseCtx);
    expect(out).toContain("القيم المستهدفة");
    expect(out).toContain("الهوية الوطنية"); /* قيم ما بعد قرار 1ج */
  });

  it("يعرض توزيع Bloom", () => {
    const out = teacherContextPromptSection(baseCtx);
    expect(out).toContain("توزيع Bloom");
    expect(out).toContain("[remember]");
    expect(out).toContain("[analyze]");
  });
});

describe("teacherContextPromptSection — احتياطي (وضعية بلا إثراء)", () => {
  it("لا يعرض حقول KB لدرس بلا مطابقة رسمية (الحراسة بعد اكتمال الإثراء)", () => {
    /* بعد 144/144 لا توجد وضعية رسمية بلا إثراء — تُختبر الحراسة بدرس غير رسمي:
       نفس البنية، عنوان لا وجود له في الخريطة → بلا حقول KB وبلا اختلاق. */
    const ctxUnmatched: TeacherContext = {
      ...baseCtx,
      levelShort: "1AM",
      level: "السنة الأولى متوسط",
      subject: "الجغرافيا",
      subjectKey: "geography",
      segment: "المجال الجغرافي",
      lessonTitle: "درس مبتكر غير موجود في البرنامج الرسمي",
    };
    const out = teacherContextPromptSection(ctxUnmatched);
    expect(out).toBeTruthy();
    expect(out).toContain("درس مبتكر");
    expect(out).not.toContain("التعليمات الرسمية");
    expect(out).not.toContain("الوضعية المشكلة الأم");
  });
});

describe("الوضعية الحرجة — توزيع Bloom المتوقع (T7)", () => {
  it("3 remember + 3 understand + 1 analyze + 1 evaluate", () => {
    const out = teacherContextPromptSection(baseCtx);
    const count = (label: string) =>
      out.split(`[${label}]`).length - 1;
    expect(count("remember")).toBe(3);
    expect(count("understand")).toBe(3);
    expect(count("analyze")).toBe(1);
    expect(count("evaluate")).toBe(1);
  });
});
