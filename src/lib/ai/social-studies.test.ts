import { describe, expect, it } from "vitest";
import { isSocialStudies, fieldLabelsFor, SOCIAL_SEGMENTS } from "@/data/subject-families";
import { lessonPlanDemo, objectivesDemo, competencyDemo, assessmentDemo } from "./demo-engine";
import { lessonPlanContentSchema } from "@/schemas/lesson";
import { assessmentContentSchema } from "@/schemas/assessment";

const socialMeta = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: "السنة الثانية متوسط",
  subject: "التاريخ والجغرافيا",
  unit: "المقطع الثاني",
  sequence: "الوضعية الأولى",
  domain: "",
  title: "الأوراس: جبال شامخة وتاريخ عريق",
  durationMin: 55,
  learnerCount: 30,
  situationType: "learning" as const,
};

const scienceMeta = { ...socialMeta, subject: "الرياضيات", unit: "الأعداد", situationType: undefined };

describe("تكييف المنصة لمواد الاجتماعيات", () => {
  it("يتعرف على مواد الاجتماعيات بكل صيغها", () => {
    expect(isSocialStudies("التاريخ والجغرافيا")).toBe(true);
    expect(isSocialStudies("التربية المدنية")).toBe(true);
    expect(isSocialStudies("تاريخ")).toBe(true);
    expect(isSocialStudies("جغرافيا")).toBe(true);
    expect(isSocialStudies("الرياضيات")).toBe(false);
    expect(isSocialStudies("اللغة العربية")).toBe(false);
  });

  it("تبدل تسميات الحقول: الوحدة ← المقطع", () => {
    expect(fieldLabelsFor("التاريخ والجغرافيا").unit).toBe("المقطع");
    expect(fieldLabelsFor("الرياضيات").unit).toBe("الوحدة");
  });

  it("تولّد مذكرة بمراحل الوضعية (سند ← بناء ← تركيب ← تقويم)", () => {
    const plan = lessonPlanContentSchema.parse(
      lessonPlanDemo({
        meta: socialMeta,
        objectives: objectivesDemo(socialMeta),
        competency: competencyDemo(socialMeta),
        strategy: "case_study",
      }),
    );
    const titles = plan.phases.map((p) => p.title);
    expect(titles[0]).toContain("تقديم الوضعية");
    expect(titles[1]).toContain("السندات");
    expect(plan.phases.reduce((a, p) => a + p.durationMin, 0)).toBe(55);
    expect(plan.teachingMethods.join(" ")).toContain("الوثائق");
  });

  it("تولّد وضعية إدماج كلي بمراحلها المعيارية عند اختيارها", () => {
    const plan = lessonPlanContentSchema.parse(
      lessonPlanDemo({
        meta: { ...socialMeta, situationType: "integration" },
        objectives: objectivesDemo(socialMeta),
        competency: competencyDemo(socialMeta),
        strategy: "case_study",
      }),
    );
    const titles = plan.phases.map((p) => p.title).join(" ");
    expect(titles).toContain("وضعية الإدماج");
    expect(titles).toContain("المعايير");
  });

  it("تبقى مواد العلوم بالبنية العادية (لا تتأثر)", () => {
    const plan = lessonPlanContentSchema.parse(
      lessonPlanDemo({
        meta: scienceMeta,
        objectives: objectivesDemo(scienceMeta),
        competency: competencyDemo(scienceMeta),
        strategy: "inquiry_based",
      }),
    );
    expect(plan.phases[0]!.title).toBe("وضعية الانطلاق");
  });

  it("يولّد اختبار اجتماعيات بوضعية إدماجية كاملة (سياق + تعليمة) بلا سند من الدرس", () => {
    const exam = assessmentContentSchema.parse(
      assessmentDemo({
        meta: socialMeta,
        options: { kind: "exam", questionCount: 8, totalPoints: 20, difficulty: "medium", durationMin: 60, bloom: "understand", types: [] },
      }),
    );
    /* التقويم لا يُسند من الحزمة أو المذكرة: الجزء الأول بلا سند — والإدماج بسياق وتعليمة */
    expect(exam.questions.every((q) => !(q.document ?? "").trim())).toBe(true);
    expect(exam.questions.some((q) => q.type === "integration" && (q.instruction ?? "").length > 8 && (q.context ?? "").length > 8)).toBe(true);
    expect(exam.questions.reduce((a, q) => a + q.points, 0)).toBe(exam.totalPoints);
  });

  it("المقاطع الثلاثة معرفة كخيارات جاهزة", () => {
    expect(SOCIAL_SEGMENTS).toHaveLength(3);
  });
});
