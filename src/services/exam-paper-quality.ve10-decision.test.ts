import { describe, expect, it } from "vitest";
import { auditPaperQuality, type Paper, type PaperQuestion } from "./exam-paper-quality";

/* ============================================================
 * قرار VE-10 (2026-11-30) — توثيق سلوك القاعدة بحالاتها الأربع.
 *
 * الخلفية: قاعدة VE-10 القديمة كانت تعدّ **كل** حقل تعليمة فارغ عيبًا
 * حاجزًا، فتحجب أوراق الميدان التي نصّها هو مطلبها («الوضعية الأولى:
 * عرّف المصطلحين…»). العيب الحقيقي المرصود في 2026-11-26 كان أسوأ:
 * ثلاث وضعيات طُبعت **بلا أي مطلب** (نص معرفي بلا فعل). القرار: يُقاس
 * وجود المطلب لا وجود الحقل.
 *
 * اختبار إضافة فقط.
 * ============================================================ */

const ctx = { level: "السنة الرابعة متوسط", subject: "التاريخ", semesters: [1], mode: "paper-only" as const };
const q = (over: Partial<PaperQuestion>): PaperQuestion => ({ subject: "التاريخ", part: 1, type: "short", points: 2, answer: "إجابة", ...over });
const paper = (questions: PaperQuestion[]): Paper => ({ title: "ورقة", totalPoints: 20, durationMin: 90, questions });

const ve10 = (p: Paper) => auditPaperQuality(p, ctx).findings.filter((f) => f.ruleId === "VE-10");

describe("VE-10 — القرار: المطلب لا الحقل", () => {
  it("نص سؤال بمطلب وتعليمة فارغة ⇒ لا عيب (عرف ورقة الميدان)", () => {
    const p = paper([q({ text: "الوضعية الأولى: عرّف المصطلحين الآتيين: «حقوق الإنسان» و«الدولة».", instruction: "" })]);
    expect(ve10(p)).toHaveLength(0);
  });

  it("تعليمة صريحة ونص معرفي ⇒ لا عيب (الورقة الشائعة)", () => {
    const p = paper([q({ text: "مفهوم الهوية الوطنية.", instruction: "اشرح المفهوم بأسلوبك." })]);
    expect(ve10(p)).toHaveLength(0);
  });

  it("لا تعليمة ولا فعل مطلب ⇒ عيب حاجز (العيب الأصلي 2026-11-26)", () => {
    const p = paper([q({ text: "مفهوم الهوية الوطنية وعناصرها.", instruction: "" })]);
    const hit = ve10(p);
    expect(hit).toHaveLength(1);
    expect(hit[0]!.severity).toBe("blocker");
    expect(hit[0]!.humanReview).toBe(false);
  });

  it("لا تعليمة ونص قصير جدًا ⇒ عيب حاجز (لا شيء يُطبع كسؤال)", () => {
    const p = paper([q({ text: "الهوية", instruction: "" })]);
    expect(ve10(p)).toHaveLength(1);
  });
});
