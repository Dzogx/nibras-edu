import { describe, expect, it } from "vitest";
import { auditPaperQuality, isDeterministicFinding, type Paper, type PaperContext } from "./exam-paper-quality";

/* ============================================================
 * ورقة إنتاج حقيقية: 31095332-cb52-4dde-beab-60dc3d8d74a2
 *
 * البيانات مسحوبة من قاعدة الإنتاج (Supabase) لا مُختلَقة — قياس
 * 2026-11-30 على جدول `assessments`:
 *   state = "validated" · validation.score = 100 · needsReview = null
 *   سبع وضعيات: تاريخ 4+3+2 وإدماج 4 · جغرافيا 3+1 وإدماج 3 = 20 نقطة
 *   **صفر sؤال بـ"pairs"** (لا جدول تصنيف) · **صفر وضعية قيمية في الجزء الأول**
 *
 * النصوص هنا مقتطعة كما سُحبت من القاعدة (60 حرفًا)، والتأكيد على البنية
 * والحقول المنظمة لا على الصياغة: هذا بالضبط ما تقيسه VE-13.
 *
 * الغرض: إثبات أن القاعدة الجديدة **تحجب** الورقة التي مرّت «متحقَّقة 100»،
 * وأن الحجب حتمي (ثقة 1، بلا مراجعة بشرية) لا تقديري.
 * ============================================================ */

const q = (over: Partial<Paper["questions"][number]>) => ({
  part: 1,
  answer: "عناصر الإجابة كما وردت في الورقة.",
  ...over,
});

const production31095332: Paper = {
  title: "التقويم التحصيلي في مادة: التاريخ والجغرافيا",
  totalPoints: 20,
  durationMin: 90,
  questions: [
    q({ subject: "التاريخ", type: "short", bloom: "remember", points: 4, instruction: "سمِّ أنواع الوثائق التاريخية حسب طبيعتها مع ذكر مثال واحد لكل…", text: "مفهوم الوثيقة التاريخية وأنواعها حسب طبيعتها." }),
    q({ subject: "التاريخ", type: "analytical", bloom: "understand", points: 3, instruction: "حدّد الهدف المعلن (الظاهر) لرسالة بولينياك، ثم اشرح الهدف ال…", text: "رسالة بولينياك 1830 والدوافع الفرنسية للاحتلال." }),
    q({ subject: "التاريخ", type: "analytical", bloom: "apply", points: 2, instruction: "طبّق خطوة تقديم الوثيقة التاريخية بتحديد عناصرها الأساسية عل…", text: "منهجية تقديم الوثائق التاريخية عبر نماذج المقطع." }),
    q({ subject: "التاريخ", type: "integration", part: 2, bloom: "synthesize", points: 4, instruction: "اعتمادًا على السندين ومكتسباتك القبلية، حرر فقرة من 6 إلى 8 …", text: "اعتمادًا على السياق والسندين ومكتسباتك القبلية، أجب عن التع…" }),
    q({ subject: "الجغرافيا", type: "short", bloom: "apply", points: 3, instruction: "وظّف معرفتك بالموقع الفلكي للجزائر لبيان تأثيره على تنوع الأ…", text: "الموقع الفلكي للجزائر وامتداد العروض المناخية." }),
    q({ subject: "الجغرافيا", type: "analytical", bloom: "analyze", points: 1, instruction: "علّل تذبذب الجريان المائي وقصر طول الأودية في القسم الشمالي …", text: "خصائص الشبكة الهيدروغرافية بالجزائر." }),
    q({ subject: "الجغرافيا", type: "integration", part: 2, bloom: "evaluate", points: 3, instruction: "اعتمادًا على السندين ومكتسباتك القبلية، حرر فقرة من 6 إلى 8 …", text: "اعتمادًا على السياق والسندين ومكتسباتك القبلية، أجب عن التع…" }),
  ],
};

const ctx: PaperContext = {
  level: "السنة الرابعة متوسط",
  subject: "التاريخ والجغرافيا",
  semesters: [1],
  mode: "paper-only",
  expectStructuralRoles: true,
};

describe("الإنتاج 31095332 — الورقة التي مرّت «متحقَّقة 100»", () => {
  it("VE-13 يحجبها حتميًا: لا جدول تصنيف ولا وضعية قيمية في الجزء الأول", () => {
    const report = auditPaperQuality(production31095332, ctx);
    expect(report.blockingFindings).toContain("VE-13");
    expect(report.requiresHumanReview).toBe(true);

    const blocking = report.findings.filter((f) => f.ruleId === "VE-13");
    expect(isDeterministicFinding(blocking[0]!)).toBe(true);
    const notes = report.checks.find((c) => c.ruleId === "VE-13")!.note;
    expect(notes).toContain("جداول تصنيف: 0");
  });

  it("المجموع 20 والنقاط سليمة — الحجب لأجل البنية لا لأجل الحساب", () => {
    const report = auditPaperQuality(production31095332, { ...ctx, expectStructuralRoles: false });
    expect(report.findings.filter((f) => f.ruleId === "VE-06")).toHaveLength(0);
    expect(report.findings.filter((f) => f.ruleId === "VE-12")).toHaveLength(0);
    expect(report.blockingFindings).not.toContain("VE-13");
    const total = production31095332.questions.reduce((n, x) => n + (x.points ?? 0), 0);
    expect(total).toBe(20);
  });

  it("الفرق بين الورقة المعطوبة والسليمة يقيسه VE-13 وحده", () => {
    const fixed: Paper = {
      ...production31095332,
      questions: production31095332.questions.map((x, i) =>
        i === 0
          ? {
              ...x,
              type: "matching",
              bloom: "understand",
              points: 4,
              pairs: [
                { left: "رسالة بولينياك", right: "وثيقة رسمية" },
                { left: "مذكرات شاهد", right: "وثيقة شخصية" },
                { left: "خريطة تاريخية", right: "وثيقة بصرية" },
              ],
            }
          : i === 2
            ? { ...x, type: "analytical", bloom: "evaluate", points: 2, instruction: "أبدِ رأيك في العبارة في سطرين مع تبرير موقفك بمورد واحد." }
            : x,
      ),
    };
    const before = auditPaperQuality(production31095332, ctx);
    const after = auditPaperQuality(fixed, ctx);
    expect(before.blockingFindings).toContain("VE-13");
    expect(after.blockingFindings).not.toContain("VE-13");
  });
});
