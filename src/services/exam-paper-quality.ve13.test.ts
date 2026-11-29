import { describe, expect, it } from "vitest";
import { auditPaperQuality, type Paper, type PaperContext, type PaperQuestion } from "./exam-paper-quality";

/* ============================================================
 * VE-13 — الأدوار البنيوية للورقة المشتركة (4م)
 *
 * اختبار إضافة فقط: لا يعدّل أي اختبار قائم. يحرس العيب الذي وُلدت
 * القاعدة لأجله: ورقة 4م بخمسين سؤال «اذكر/عرّف» — صفر جدول تصنيف
 * وصفر موقف قيمي — مرّت `score:100, state:"validated"` لأن معيار
 * الاتساق القديم يقيس الوسوم لا البنية.
 * ============================================================ */

const ctx: PaperContext = { level: "السنة الرابعة متوسط", subject: "التاريخ", semesters: [1], mode: "paper-only", expectStructuralRoles: true };

const simple = (over: Partial<PaperQuestion>): PaperQuestion => ({
  subject: "التاريخ",
  part: 1,
  type: "short",
  points: 2,
  bloom: "remember",
  text: "وقائع من تاريخ الجزائر المعاصر.",
  instruction: "أرّخ الوقائع المذكورة.",
  answer: "1830 — 1954 — 1962.",
  ...over,
});

const table = (): PaperQuestion => ({
  subject: "التاريخ",
  part: 1,
  type: "matching",
  points: 4,
  bloom: "understand",
  text: "رتب حسب الفئة الوقائع الآتية.",
  instruction: "رتب كل واقعة في خانتها من الجدول.",
  pairs: [
    { left: "اندلاع الثورة التحريرية", right: "واقعة وطنية" },
    { left: "مؤتمر الصومام", right: "محطة مفصلية" },
    { left: "الحرب العالمية الثانية", right: "خارج الفئتين" },
  ],
  answer: "التصنيف السليم وفق الدرس.",
});

const values = (): PaperQuestion => ({
  subject: "التاريخ",
  part: 1,
  type: "analytical",
  points: 1,
  bloom: "evaluate",
  text: "قضية للنقاش: هل يكفي حفظ تواريخ الثورة لفهمها؟",
  instruction: "أبدِ رأيك في سطرين مع تبرير موقفك بمورد واحد.",
  answer: "موقف صريح + تعليل بمورد واحد.",
});

const paperOf = (questions: PaperQuestion[]): Paper => ({
  title: "التقويم التحصيلي",
  totalPoints: 20,
  durationMin: 90,
  questions,
});

describe("VE-13 — الأدوار البنيوية للورقة المشتركة", () => {
  it("ورقة سليمة (جدول تصنيف + موقف قيمي + تعليمات) ⇒ لا عيب حاجز", () => {
    const report = auditPaperQuality(paperOf([simple({}), table(), values()]), ctx);
    const check = report.checks.find((c) => c.ruleId === "VE-13")!;
    expect(check.pass).toBe(true);
    expect(report.blockingFindings).not.toContain("VE-13");
  });

  it("ورقة بلا جدول تصنيف (نمط الورقة 31095332) ⇒ VE-13 حاجز", () => {
    const report = auditPaperQuality(paperOf([simple({}), simple({}), simple({})]), ctx);
    expect(report.blockingFindings).toContain("VE-13");
    expect(report.requiresHumanReview).toBe(true);
    const finding = report.findings.find((f) => f.ruleId === "VE-13" && /تصنيف/.test(f.message))!;
    expect(finding.severity).toBe("high");
    expect(finding.confidence).toBe(1);
    expect(finding.humanReview).toBe(false);
  });

  it("جدول بأزواج فارغة لا يُحتسب جدول تصنيف", () => {
    const hollow = { ...table(), pairs: [{ left: "………", right: "حق" }, { left: "", right: "" }, { left: "", right: "" }] };
    const report = auditPaperQuality(paperOf([simple({}), hollow, values()]), ctx);
    expect(report.blockingFindings).toContain("VE-13");
  });

  it("ورقة بلا موقف قيمي ⇒ VE-13 حاجز", () => {
    const report = auditPaperQuality(paperOf([simple({}), table(), simple({})]), ctx);
    const finding = report.findings.find((f) => f.ruleId === "VE-13" && /قيمي/.test(f.message))!;
    expect(finding).toBeDefined();
    expect(report.requiresHumanReview).toBe(true);
  });

  it("وضعية بلا مطلب (لا تعليمة ولا نص) ⇒ VE-13 حاجز", () => {
    const report = auditPaperQuality(paperOf([simple({}), table(), values(), simple({ text: "", instruction: "" })]), ctx);
    const finding = report.findings.find((f) => f.ruleId === "VE-13" && /بلا مطلب/.test(f.message))!;
    expect(finding).toBeDefined();
  });

  it("المستويات 1–3م خارج نطاق القاعدة (pass = null) — لا حجب", () => {
    const report = auditPaperQuality(paperOf([simple({}), simple({})]), { ...ctx, level: "السنة الثانية متوسط" });
    const check = report.checks.find((c) => c.ruleId === "VE-13")!;
    expect(check.pass).toBeNull();
    expect(report.blockingFindings).not.toContain("VE-13");
  });
});
