import { describe, expect, it } from "vitest";
import { assessmentDemo } from "@/lib/ai/demo-engine";

/* ============================================================
 * مطابقة المقطع وموازاة التاريخ/الجغرافيا — حراسة عيب مرصود
 *
 * العيب (عيّنة جغرافيا 4م، 2026-11-30): عنوان المقطع كما يصل من التطبيق
 * («السكان والتنمية» أو «المقطع الثالث: السكان والبيئة (12سا)») لا يطابق
 * مفتاح الخريطة الرسمية، فكانت `getSituations` تعود فارغة ويسأل جزء
 * التاريخ عن درس آخر، وكانت الموازاة بين المادتين بالترتيب الرقمي وحده.
 *
 * اختبار إضافة فقط — لا يعدّل أي اختبار قائم.
 * ============================================================ */

type DemoPaper = {
  questions: { subject?: string; type?: string; text?: string; instruction?: string; sources?: { text?: string }[] }[];
};

function paper(meta: { level: string; subject: string; unit: string; title: string }): DemoPaper {
  return assessmentDemo({
    meta: {
      country: "الجزائر",
      cycle: "التعليم المتوسط",
      level: meta.level,
      subject: meta.subject,
      unit: meta.unit,
      sequence: meta.title,
      domain: "",
      title: meta.title,
      durationMin: 90,
      learnerCount: 32,
      situationType: "integration",
      situationKind: "cognitive",
    },
    options: { kind: "exam", questionCount: 6, totalPoints: 20, durationMin: 90 },
  } as never) as unknown as DemoPaper;
}

const fullText = (p: DemoPaper): string =>
  p.questions.map((q) => `${q.text ?? ""} ${q.instruction ?? ""} ${(q.sources ?? []).map((s) => s.text).join(" ")}`).join(" ");

describe("اختيار المقطع في مولّد الاختبار", () => {
  it("عنوان مقطع رسمي («السكان والتنمية») ⇒ لا نقاط فارغة ولا رموز بديلة", () => {
    const p = paper({ level: "السنة الرابعة متوسط", subject: "الجغرافيا", unit: "السكان والتنمية", title: "الواقع الديمغرافي في الجزائر" });
    expect(fullText(p)).not.toMatch(/———|\[معطى|\[مقطع/);
  });

  it("عنوان مقطع ببادئة ومدّة («المقطع الثالث: … (12سا)») يُحلّ إلى المقطع الصحيح بلا رمز بديل", () => {
    const p = paper({ level: "السنة الرابعة متوسط", subject: "الجغرافيا", unit: "المقطع الثالث: السكان والبيئة (12سا)", title: "البيئة في الجزائر" });
    expect(fullText(p)).not.toMatch(/———|\[معطى|\[مقطع/);
    /* الجغرافيا تبقى المادة المعنية، وجزء التاريخ من مقطع موازٍ لا من درس الجغرافيا */
    expect(p.questions.some((q) => q.subject === "الجغرافيا")).toBe(true);
  });

  it("ورقة 4م تبقى 8 وضعيات بمجموع 20 نقطة بعد الإصلاح", () => {
    const p = paper({ level: "السنة الرابعة متوسط", subject: "التاريخ", unit: "التاريخ الوطني", title: "الثورة التحريرية" });
    const total = p.questions.reduce((n, q) => n + ((q as { points?: number }).points ?? 0), 0);
    expect(p.questions.length).toBe(8);
    expect(total).toBe(20);
  });
});
