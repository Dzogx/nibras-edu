import { describe, expect, it } from "vitest";
import { enforceInspectorStandard, repairHollowLessonPlan } from "./inspector-enforce";
import type { LessonPlanContent } from "@/schemas/lesson";
import type { LessonMeta } from "@/schemas/lesson";

const meta: LessonMeta = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: "السنة الرابعة متوسط",
  subject: "التاريخ",
  unit: "التاريخ الوطني",
  sequence: "نداء أول نوفمبر واستنتاج دلالاته",
  title: "نداء أول نوفمبر واستنتاج دلالاته",
  durationMin: 55,
  learnerCount: 32,
};

describe("إصلاح القوالب الجوفاء بعد النموذج", () => {
  it("يستبدل حوار الزملاء بفجوة السند", () => {
    const plan = {
      dailyMemo: {
        entrySituation: "بينما كنت تناقش زملاءك في القسم حول نداء نوفمبر",
        integrationSituation: "غاب أحد زملائك عن الحصة",
        competencyComponent: "تحليل وثيقة",
      },
      phases: [{ title: "انطلاق", durationMin: 10, activity: "وضعية انطلاق من سند مناسب للموضوع (نص/وثيقة)" }],
    } as unknown as LessonPlanContent;
    repairHollowLessonPlan(plan, meta);
    expect(plan.dailyMemo!.entrySituation).toMatch(/بيان|نوفمبر/);
    expect(plan.dailyMemo!.entrySituation).toMatch(/ص\s*82/);
    expect(plan.dailyMemo!.integrationSituation).toMatch(/ص\s*82|بيان|نوفمبر/);
    expect(plan.phases[0]!.activity).not.toMatch(/سند مناسب/);
  });

  it("يرقّي فجوة «لا سند مكتوب» إلى مصطلحات 4م", () => {
    const plan = {
      dailyMemo: {
        entrySituation: "لا سند مكتوب في بنك نبراس لوضعية «نداء أول نوفمبر واستنتاج دلالاته». انسخ فقرة الوثيقة من الكتاب.",
        integrationSituation: "لا سند مكتوب في بنك نبراس لوضعية «نداء أول نوفمبر واستنتاج دلالاته».",
      },
      phases: [],
    } as unknown as LessonPlanContent;
    repairHollowLessonPlan(plan, meta);
<<<<<<< HEAD
    expect(plan.dailyMemo!.entrySituation).toMatch(/ص\s*82|بيان أول نوفمبر/);
=======
    expect(plan.dailyMemo!.entrySituation).toMatch(/سند المصطلحات المعتمدة/);
    expect(plan.dailyMemo!.entrySituation).toMatch(/بيان أول نوفمبر/);
>>>>>>> origin/main
  });

  it("لا يزرع زميلك في الإطلاقية عند غياب النص الرسمي", () => {
    const plan = { dailyMemo: { entrySituation: "اقرأ بيان نوفمبر" } } as unknown as LessonPlanContent;
    enforceInspectorStandard(plan, meta);
    expect(plan.segmentLaunchSituation ?? "").not.toMatch(/زميلك/);
  });
});
