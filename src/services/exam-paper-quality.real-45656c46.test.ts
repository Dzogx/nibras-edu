import { describe, expect, it } from "vitest";
import { auditPaperQuality, type Paper } from "./exam-paper-quality";

/* ============================================================
 * ورقة إنتاج حقيقية: 45656c46 (28 نوفمبر 2026)
 * طلب: التاريخ والجغرافيا — 4م — فصلان — 20 نقطة
 * ما جرى فعلًا: حُفظت، وسُجّلت score = 100، و needsReview = null.
 *
 * هذه الورقة هي السبب في العلامة الحمراء (requiresHumanReview):
 * التدقيق كان يرى الأعطال ويكتبها، لكن لا شيء كان يمنع اعتبارها
 * «جاهزة». الغرض من هذا الملف: ألّا تعود ورقة كهذه تُعدّ نظيفة.
 *
 * توزيعها كما في قاعدة البيانات (استعلام مباشر على assessments):
 *   التاريخ   4 أسئلة = 13 نقطة
 *   الجغرافيا 3 أسئلة =  7 نقاط
 * ============================================================ */

const REAL_PAPER = {
  kind: "exam",
  title: "التقويم التحصيلي في مادة: التاريخ والجغرافيا",
  totalPoints: 20,
  questions: [
    { type: "short", part: 1, points: 4, bloom: "remember", subject: "التاريخ",
      text: "عرّف المصطلحات الآتية.", instruction: "عرّف المصطلحات الآتية." },
    { type: "analytical", part: 1, points: 3, bloom: "analyze", subject: "التاريخ",
      text: "حلّل السند.", instruction: "حلّل السند الآتي.",
      sources: [{ label: "السند 1", text: "نص تاريخي." }] },
    { type: "analytical", part: 1, points: 2, bloom: "analyze", subject: "التاريخ",
      text: "فسّر العبارة.", instruction: "فسّر العبارة الآتية." },
    { type: "integration", part: 2, points: 4, bloom: "analyze", subject: "التاريخ",
      text: "أنجز الوضعية.", instruction: "أنجز الوضعية الإدماجية الآتية." },
    { type: "short", part: 1, points: 3, bloom: "understand", subject: "الجغرافيا",
      text: "اشرح المفهوم.", instruction: "اشرح المفهوم الآتي." },
    { type: "analytical", part: 1, points: 1, bloom: "analyze", subject: "الجغرافيا",
      text: "استخرج من الجدول.", instruction: "استخرج من الجدول الآتي.",
      sources: [{ label: "الجدول", text: "بيانات سكانية." }] },
    { type: "integration", part: 2, points: 3, bloom: "analyze", subject: "الجغرافيا",
      text: "أنجز الوضعية.", instruction: "أنجز الوضعية الإدماجية الآتية." },
  ],
} as unknown as Paper;

const CTX = {
  level: "4AM",
  subject: "التاريخ والجغرافيا",
  semesters: [1, 2],
  mode: "with-context" as const,
  situations: [
    { semester: 1, segment: "الوثائق التاريخية", subject: "التاريخ" },
    { semester: 2, segment: "السكان والتنمية", subject: "الجغرافيا" },
  ],
};

describe("ورقة الإنتاج 45656c46 — كانت score=100 وهي معطوبة", () => {
  const r = auditPaperQuality(REAL_PAPER, CTX);

  it("تحمل المادتين (لا تصحّح سجلًا خاطئًا: سجلتُها تاريخًا فقط وكان خطأ)", () => {
    const subjects = new Set(REAL_PAPER.questions.map((q) => q.subject));
    expect(subjects).toEqual(new Set(["التاريخ", "الجغرافيا"]));
    expect(r.findings.filter((f) => f.ruleId === "VE-11")).toHaveLength(0);
  });

  it("المجموع مطابق (20 = 20) — فلا VE-12", () => {
    expect(r.findings.filter((f) => f.ruleId === "VE-12")).toHaveLength(0);
    expect(REAL_PAPER.questions.reduce((n, q) => n + q.points, 0)).toBe(20);
  });

  it("كتلة النقاط مخالفة للمواصفة في المادتين — أربعة أعطال جوهري", () => {
    const ve06 = r.findings.filter((f) => f.ruleId === "VE-06");
    expect(ve06).toHaveLength(4);
    expect(ve06.every((f) => f.severity === "high")).toBe(true);
  });

  it("التاريخ: بسيط 9/12 وإدماج 4/8", () => {
    const msgs = r.findings.filter((f) => f.ruleId === "VE-06").map((f) => f.message);
    expect(msgs.some((m) => m.includes("«التاريخ»") && m.includes("9") && m.includes("12"))).toBe(true);
    expect(msgs.some((m) => m.includes("«التاريخ»") && m.includes("4") && m.includes("8"))).toBe(true);
  });

  it("الجغرافيا: بسيط 4/12 وإدماج 3/8", () => {
    const msgs = r.findings.filter((f) => f.ruleId === "VE-06").map((f) => f.message);
    expect(msgs.some((m) => m.includes("«الجغرافيا»") && m.includes("4") && m.includes("12"))).toBe(true);
    expect(msgs.some((m) => m.includes("«الجغرافيا»") && m.includes("3") && m.includes("8"))).toBe(true);
  });

  it("كانت تُحفظ بوصفها نظيفة — الآن توجب مراجعة صريحة", () => {
    expect(r.requiresHumanReview).toBe(true);
    expect(r.blockingFindings).toContain("VE-06");
  });

  it("سؤال بنقطة واحدة موجود — يُرصد ولا يُصلح تلقائيًا", () => {
    /* حكم تربوي للأستاذ لا للكود: سؤال مستقل بنقطة واحدة.
       نُثبت وجوده فقط، ولا نفرض حدًّا أدنى مخترعًا. */
    expect(REAL_PAPER.questions.some((q) => q.points === 1)).toBe(true);
  });
});
