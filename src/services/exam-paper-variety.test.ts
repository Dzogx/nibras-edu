/**
 * VE-13 — حرّاس «الورقة التي تشبه اختبار اجتماعيات»
 *
 * الحقيقتان المرجعيتان:
 *  · `45656c46` — ورقة سليمة بنيويًا: 9+4 و4+3، صفر عيب جوهري. يجب أن تبقى هادئة.
 *  · `31095332` — ورقة ثانية موثّقة بالبيانات المسحوبة: صفر جدول، صفر دور قيمي،
 *    وسؤال بنقطة واحدة. لو مرّت بلا علامة، فالتدقيق أعمى.
 *
 * لا بيانات مُختلقة هنا: كل حقل منسوخ من `assessments` كما هو.
 
 * (نُقل الفحص من المدقّق إلى لحظة التوليد: الأرشيف يُقاس بمعياره الذي كُتب به،
 * والتنويع واجب لحظة الإنتاج.)
 */
import { describe, expect, it } from "vitest";
import { auditPaperVariety, varietyFindingsForReview } from "./exam-paper-variety";

const CTX_BEM = { level: "السنة الرابعة متوسط", subject: "التاريخ والجغرافيا" };

type Q = Record<string, unknown>;

/** بصمة الورقة 31095332 كما هي في القاعدة (النقاط/الأنواع/بلوم) */
const PAPER_31095332: Q[] = [
  { subject: "التاريخ", part: 1, type: "analytical", bloom: "understand", points: 3,
    instruction: "حدّد الهدف المعلن (الظاهر) لرسالة بولينياك، ثم اشرح الهدف الخفي (الحقيقي) من احتلال الجزائر." },
  { subject: "التاريخ", part: 1, type: "analytical", bloom: "apply", points: 2,
    instruction: "طبّق خطوة تقديم الوثيقة التاريخية بتحديد عناصرها الأساسية على وثيقة «بيان أول نوفمبر 1954»." },
  { subject: "التاريخ", part: 1, type: "short", bloom: "remember", points: 4,
    instruction: "سمِّ أنواع الوثائق التاريخية حسب طبيعتها مع ذكر مثال واحد لكل نوع." },
  { subject: "الجغرافيا", part: 1, type: "analytical", bloom: "analyze", points: 1,
    instruction: "علّل تذبذب الجريان المائي وقصر طول الأودية في القسم الشمالي للجزائر." },
  { subject: "الجغرافيا", part: 1, type: "short", bloom: "apply", points: 3,
    instruction: "وظّف معرفتك بالموقع الفلكي للجزائر لبيان تأثيره على تنوع الأقاليم المناخية والنباتية من الشمال إلى الجنوب." },
  { subject: "التاريخ", part: 2, type: "integration", bloom: "synthesize", points: 4,
    instruction: "اعتمادًا على السندين ومكتسباتك القبلية، حرر فقرة من 6 إلى 8 أسطر.",
    context: "خلال متابعتك لشريط وثائقي...",
    sources: [{ label: "السند 1", text: "1830" }, { label: "السند 2", text: "1954" }] },
  { subject: "الجغرافيا", part: 2, type: "integration", bloom: "evaluate", points: 3,
    instruction: "اعتمادًا على السندين ومكتسباتك القبلية، حرر فقرة من 6 إلى 8 أسطر.",
    context: "خلال متابعتك لشريط وثائقي...",
    sources: [{ label: "السند 1", text: "2.381.741 كم²" }, { label: "السند 2", text: "20% و80%" }] },
];

/** الورقة نفسها بعد إصلاح الأدوار: جدولان حقيقيان + دور قيمي بنقطة */
const PAPER_FIXED: Q[] = [
  { subject: "التاريخ", part: 1, type: "short", bloom: "remember", points: 4, instruction: "حدّد التواريخ..." },
  { subject: "التاريخ", part: 1, type: "matching", bloom: "understand", points: 4, instruction: "صنّف...",
    pairs: [{ left: "بيان أول نوفمبر", right: "وثيقة رسمية" }, { left: "رسالة بولينياك", right: "وثيقة سياسية" }, { left: "5 جويلية 1830", right: "محطة تاريخية" }] },
  { subject: "التاريخ", part: 1, type: "analytical", bloom: "evaluate", points: 1, instruction: "خذ موقفًا..." },
  { subject: "الجغرافيا", part: 1, type: "short", bloom: "remember", points: 3, instruction: "عرّف..." },
  { subject: "الجغرافيا", part: 1, type: "matching", bloom: "understand", points: 1, instruction: "صنّف...",
    pairs: [{ left: "التل", right: "إقليم شمالي" }, { left: "الهضاب", right: "إقليم وسط" }, { left: "الصحراء", right: "إقليم جنوبي" }] },
  { subject: "التاريخ", part: 2, type: "integration", bloom: "synthesize", points: 4, instruction: "اعتمادًا...",
    context: "سياق", sources: [{ text: "سند1" }, { text: "سند2" }] },
  { subject: "الجغرافيا", part: 2, type: "integration", bloom: "evaluate", points: 3, instruction: "اعتمادًا...",
    context: "سياق", sources: [{ text: "سند1" }, { text: "سند2" }] },
];

describe("VE-13 — تنويع الورقة", () => {
  it("الورقة 31095332 (بلا جدول وبلا دور قيمي) تُعلَّم للمراجعة — لا تمرّ صامتة", () => {
    const report = auditPaperVariety(PAPER_31095332 as never, CTX_BEM.level);
    expect(report.issues.filter((i) => i.severity === "high").length).toBeGreaterThanOrEqual(2);
    const messages = report.issues.map((i) => i.message).join(" ");
    expect(messages).toContain("جدول");
    expect(messages).toContain("قيمية");
    expect(report.passes, "ورقة كهذه لا يجوز أن تُقال لها متحقَّقة").toBe(false);
    expect(varietyFindingsForReview(PAPER_31095332 as never, CTX_BEM.level).length).toBeGreaterThanOrEqual(2);
  });

  it("تعيّن العيب الدقيق: جدول بلا أزواج ≠ جدول", () => {
    const fake = [
      { subject: "التاريخ", part: 1, type: "matching", bloom: "understand", points: 4, pairs: [] },
      { subject: "التاريخ", part: 1, type: "analytical", bloom: "evaluate", points: 1 },
    ];
    const report = auditPaperVariety(fake as never, CTX_BEM.level);
    const f = report.issues.find((x) => x.message.includes("بلا أزواج"));
    expect(f, "«pairs: []» يجب أن يُدان صراحةً").toBeDefined();
    expect(f!.kind).toBe("empty-table");
  });

  it("الورقة بعد إصلاح الأدوار تمرّ نظيفة من VE-13", () => {
    const report = auditPaperVariety(PAPER_FIXED as never, CTX_BEM.level);
    expect(report.issues.filter((i) => i.severity === "high")).toHaveLength(0);
    expect(report.passes).toBe(true);
  });

  it("لا يفعّل على مادة غير اجتماعية", () => {
    const math = [
      { subject: "الرياضيات", part: 1, type: "short", bloom: "apply", points: 4 },
      { subject: "الرياضيات", part: 1, type: "short", bloom: "apply", points: 3 },
    ];
    const report = auditPaperVariety(math as never, "السنة الرابعة متوسط");
    expect(report.issues).toHaveLength(0);
  });

  it("الوزن الرمزي (≤1ن) يُعلَّم مراجعةً لا مانعًا", () => {
    const report = auditPaperVariety(PAPER_FIXED as never, CTX_BEM.level);
    const symbol = report.issues.find((i) => i.message.includes("رمزي"));
    expect(symbol).toBeDefined();
    expect(symbol!.severity, "الوزن الرمزي ملاحظة تربوية لا مانع نشر").toBe("medium");
    expect(report.passes, "الملاحظة لا تمنع النشر").toBe(true);
  });
});
