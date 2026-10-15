import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { OfficialMemoSheet } from "./official-memo-sheet";
import type { LessonPlanContent } from "@/schemas/lesson";

/* نموذج الأستاذ 2026-10-15: الورقة الرسمية تُبنى من المخزون وحده —
   الاختبار يثبت الأعمدة الأربعة والمصطلحات والأمانة (فارغ = منقّط). */

const content = {
  meta: {
    subject: "الجغرافيا",
    level: "السنة الثانية متوسط",
    unit: "المجال الجغرافي",
    title: "موقع الجزائر وأهميته",
    durationMin: 60,
  },
  phases: [
    { title: "الانطلاق", durationMin: 10 },
    { title: "بناء التعلمات", durationMin: 30 },
    { title: "التقويم", durationMin: 10 },
  ],
  dailyMemo: {
    competencyComponent: "الموقع الجغرافي وتقييمه",
    product: "خريطة توضيحية",
    entrySituation: "زيارة سوق الحاج علي بورقلة…",
    integrationSituation: "دمج ما تعلمه حول موقع الجزائر",
    instructions: [
      { text: "حدد موقع الجزائر", sources: "خريطة ص 12", knowledge: "الموقع الجغرافي هو…" },
      { text: "صنّف الموارد", sources: "جدول ص 15", knowledge: "النفط والغاز 90%" },
    ],
  },
  keyTerms: [
    { term: "مضيق", definition: "ممر مائي" },
    { term: "إحداثيات", definition: "(تُدوَّن أثناء الحصة)" },
  ],
  competencyGlobal: "في نهاية السنة الثانية يكون المتعلم قادرًا…",
  strategyProfile: { name: "inquiry_based", rationale: "الخريطة مختبر الجغرافي" },
  materials: ["خريطة إقليمية ص 12"],
} as unknown as LessonPlanContent;

describe("OfficialMemoSheet — نموذج الأستاذ", () => {
  const html = renderToStaticMarkup(
    OfficialMemoSheet({ content, school: "متوسطة الشهيد العربي بن مهدي", teacherName: "الهاشمي عبيدلي" }),
  );

  it("يحمل الأعمدة الأربعة للجدول المنهجي", () => {
    for (const h of ["السندات والتعليمات", "الاستراتيجيات", "الأثر الكتابي", "الزمن"]) {
      expect(html).toContain(h);
    }
  });

  it("يعرض التعليمات والسندات والأثر الكتابي من المخزون", () => {
    expect(html).toContain("حدد موقع الجزائر");
    expect(html).toContain("خريطة ص 12");
    expect(html).toContain("الموقع الجغرافي هو…");
    expect(html).toContain("النفط والغاز 90%");
  });

  it("زمَن مرحلة بناء التعلمات حقيقي لا مختلَق", () => {
    expect(html).toContain("30 د");
    expect(html).toContain("بناء التعلمات — 30 د");
  });

  it("يستخرج الاستراتيجية بالعربية من رمز المولد", () => {
    expect(html).toContain("استراتيجية الاستقصاء");
  });

  it("مصطلحات بمربعات تأشير مرسومة (لا رموز حروف)", () => {
    expect(html).toContain("شرح المصطلحات");
    expect(html).toContain("مضيق");
    expect((html.match(/0.35mm solid #000/g) ?? []).length).toBe(2);
    expect(html).toContain("(تُدوَّن أثناء الحصة)");
  });

  it("بطاقة المعلومات تحمل المؤسسة والأستاذ", () => {
    expect(html).toContain("متوسطة الشهيد العربي بن مهدي");
    expect(html).toContain("الهاشمي عبيدلي");
  });

  it("الحقل الغائب في الكفاءات سطر منقّط لا اختلاق", () => {
    const bare = renderToStaticMarkup(
      OfficialMemoSheet({
        content: { ...content, competencyGlobal: "", competencyFinal: "" } as unknown as LessonPlanContent,
      }),
    );
    expect(bare).toContain("0.3mm dotted #000");
    expect(bare).not.toContain("قادرًا…");
  });

  it("صفحة A4 عمودية بهوامش 8مم", () => {
    expect(html).toContain("@page { size: A4 portrait; margin: 8mm; }");
  });
});
