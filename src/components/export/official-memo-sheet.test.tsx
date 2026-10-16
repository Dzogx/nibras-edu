import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { OfficialMemoSheet } from "./official-memo-sheet";
import { distributeInstructionTimes } from "@/lib/ai/demo-engine";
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
    expect(html).toContain("@page { size: A4 portrait; margin: 12mm 8mm; }");
  });
});

describe("OfficialMemoSheet — حكما الأستاذ 2026-10-15 (بند 2 و3)", () => {
  it("الرأس بترولي داكن كما في صورة الأستاذ (لا رمادي)", () => {
    const html = renderToStaticMarkup(OfficialMemoSheet({ content }));
    expect(html).toContain("#205e6a");
    expect(html).not.toContain("#e4e4e4");
  });

  it("لكل تعليمة استراتيجيتها وزمنها حين يسطّرهما الأستاذ", () => {
    const withPerRow = {
      ...content,
      dailyMemo: {
        ...content.dailyMemo,
        instructions: (content.dailyMemo!.instructions as any[]).map((x, i) => ({
          ...x,
          strategy: i === 0 ? "الكرسي الساخن" : "محطات التعلم",
          durationMin: i === 0 ? 15 : 20,
        })),
      },
    } as unknown as LessonPlanContent;
    const html = renderToStaticMarkup(OfficialMemoSheet({ content: withPerRow }));
    expect(html).toContain("الكرسي الساخن");
    expect(html).toContain("محطات التعلم");
    expect(html).toContain("15 د");
    expect(html).toContain("20 د");
    /* الخلية المدموجة تختفي حين تصير الخانات لكل صف */
    expect(html).not.toContain('rowspan="2"');
  });

  it("المولّد يوزّع زمن مرحلة البناء على التعليمات (حساب لا اختلاق)", () => {
    const memo = distributeInstructionTimes(
      {
        instructions: [{ text: "أ" }, { text: "ب" }, { text: "ج" }],
      } as any,
      60,
    );
    const sum = memo.instructions.reduce((s, x) => s + (x.durationMin ?? 0), 0);
    /* allocateDurations يقرّب كل مرحلة لمضاعفات الخمسة: 60×0.4=24 ← 25،
       والباقي يعاد توزيعه — فالمجموع الفعلي لزمن البناء هو 25 لا 24 */
    expect(sum).toBe(25);
    expect(memo.instructions.every((x) => (x.durationMin ?? 0) > 0)).toBe(true);
  });
});
