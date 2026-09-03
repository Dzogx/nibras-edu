import { describe, expect, it } from "vitest";
import { buildStudentPageHtml, studentPageFileName } from "./student-page";
import { lessonPlanDemo } from "@/lib/ai/demo-engine";
import { mindMapDemo, assessmentDemo } from "@/lib/ai/demo-engine";
import type { LessonMeta, ObjectivesSet } from "@/schemas/lesson";

const objectives: ObjectivesSet = {
  cognitive: [{ text: "يتعرف رسالة بولينياك كوثيقة أولية", bloom: "remember" }],
  skill: [{ text: "يميز بين الوثيقة الأولية والثانية", bloom: "analyze" }],
  affective: [],
};

const meta: LessonMeta = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: "السنة الرابعة متوسط",
  subject: "التاريخ",
  unit: "الوثائق التاريخية",
  sequence: "دراسة نقدية لرسالة بولينياك",
  domain: "",
  title: "دراسة نقدية لرسالة بولينياك",
  durationMin: 55,
  learnerCount: 42,
};

describe("صفحة التلميذ الرقمية", () => {
  it("تضم الأقسام الأساسية من مذكرة كاملة", () => {
    const plan = lessonPlanDemo({
      meta,
      objectives,
      competency: { target: "", finals: [], components: [], knowledgeResources: [], methodologicalResources: [] },
      strategy: "cooperative_learning",
    });
    const html = buildStudentPageHtml({ meta, plan });
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain('dir="rtl"');
    expect(html).toContain("الوضعية المشكلة");
    expect(html).toContain("ماذا سأتعلم");
    expect(html).toContain("المفاهيم المفتاحية");
  });

  it("تضم الخريطة الذهنية والاختبار الذاتي المصحح", () => {
    const plan = lessonPlanDemo({
      meta,
      objectives,
      competency: { target: "", finals: [], components: [], knowledgeResources: [], methodologicalResources: [] },
      strategy: "cooperative_learning",
    });
    const mm = mindMapDemo({ meta });
    const assessment = assessmentDemo({
      meta,
      objectives: undefined,
      options: { kind: "formative", questionCount: 5, totalPoints: 10, difficulty: "medium", durationMin: 15, bloom: "understand", types: [] },
    });
    const html = buildStudentPageHtml({ meta, plan, mindMap: mm, assessment });
    expect(html).toContain("الخريطة الذهنية");
    expect(html).toContain("mm-branch");
    expect(html).toContain("اختبر نفسك");
    expect(html).toContain('id="quiz-data"');
    // بيانات الاختبار آمنة داخل JSON (لا وسوم script)
    const m = html.match(/<script id="quiz-data"[^>]*>([\s\S]*?)<\/script>/);
    expect(m).toBeTruthy();
    expect(m![1]).not.toContain("<script");
  });

  it("تهرب النصوص الخطرة (أمان HTML)", () => {
    const html = buildStudentPageHtml({
      meta: { ...meta, title: "<script>alert(1)</script>" },
    });
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("تحوّل صح/خطأ حسب أول كلمة من الجواب وتُبقي الغامض مفتوحًا", () => {
    const html = buildStudentPageHtml({
      meta,
      assessment: {
        questions: [
          { id: "1", type: "true_false", text: "س1", options: [], pairs: [], orderItems: [], correctOrder: [], answer: "صح — لأن الوثيقة أولية", points: 1, bloom: "understand", difficulty: "easy" },
          { id: "2", type: "true_false", text: "س2", options: [], pairs: [], orderItems: [], correctOrder: [], answer: "خطأ: الصواب أنها ثانية", points: 1, bloom: "understand", difficulty: "easy" },
          { id: "3", type: "true_false", text: "س3", options: [], pairs: [], orderItems: [], correctOrder: [], answer: "الجواب طويل بلا كلمة فصل", points: 1, bloom: "understand", difficulty: "easy" },
        ],
      },
    });
    const m = html.match(/<script id="quiz-data"[^>]*>([\s\S]*?)<\/script>/)!;
    const data = JSON.parse(m[1]!.replace(/\\u003c/g, "<"));
    const kinds = data.questions.map((q: { kind: string }) => q.kind);
    expect(kinds).toEqual(["tf", "tf", "open"]);
    expect(data.questions[0]!.correct).toBe(true);
    expect(data.questions[1]!.correct).toBe(false);
  });

  it("اسم الملف نظيف وعربي", () => {
    expect(studentPageFileName("الوثيقة التاريخية")).toBe("صفحة التلميذ - الوثيقة التاريخية.html");
    expect(studentPageFileName('درس: "المصطلحات" <تجريبية>')).not.toContain('"');
    expect(studentPageFileName('درس: "المصطلحات" <تجريبية>')).not.toContain("<");
  });
});
