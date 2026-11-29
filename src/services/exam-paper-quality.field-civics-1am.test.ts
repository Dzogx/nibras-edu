import { describe, expect, it } from "vitest";
import { auditPaperQuality, type Paper, type PaperQuestion } from "./exam-paper-quality";

/* ============================================================
 * حالة ميدانية — ورقة أستاذ حقيقية كمقياس للتدقيق
 *
 * المصدر: «التقويم التحصيلي الأول — التربية المدنية — 1 متوسط»
 *         متوسطة الشهيد العربي بن مهيدي، الموسم 2024/2025
 *         /home/user/uploads/التقويم التحصيلي اللأول تربية مدنية 1 م.pdf
 *
 * الغرض: ليست ورقة مولَّدة من المنصة، بل ورقة بشرية معتمدة في القسم.
 * تُستعمل مقياسًا معاكسًا: ما يكتشفه المدقّق فيها هو ما يجب أن يكتشفه
 * في أوراقنا. لذلك تُثبَّت النتائج كما هي فعلًا — لا كما نتمنّاها.
 *
 * ملاحظة أمانة: النصوص نُقلت من PDF بترتيب أُعيد بناؤه يدويًا (المستخرج
 * مشوّش RTL)، والجداول لم تكن مطبوعة بخانات في الأصل.
 * ============================================================ */

/** الوضعية الأولى — عرّف — 4 ن */
const p1: PaperQuestion = {
  id: "field-civ1-p1",
  type: "short",
  part: 1,
  points: 4,
  bloom: "remember",
  text: "عرّف المصطلحات التالية:",
  instruction: "عرّف المصطلحين الآتيين: التنوع الثقافي، التمييز العنصري.",
  answer: "التنوع الثقافي: تعدد الثقافات واللغات والعادات في مجتمع واحد. التمييز العنصري: تفضيل أو تهميش فرد أو جماعة بسبب الأصل أو اللون.",
};

/** الوضعية الثانية — صنّف — 6 ن (الجدول كان فارغًا في المطبوعة) */
const p2: PaperQuestion = {
  id: "field-civ1-p2",
  type: "short",
  part: 1,
  points: 6,
  bloom: "understand",
  text: "صنّف الكلمات التالية في الجدول حسب نوعها: اللباس التقليدي، الأبارتيد، الصهيونية، الأكلات التقليدية، النازية، صحراء التاسيلي.",
  instruction: "ضع كل كلمة في العمود المناسب: تنوع ثقافي / تمييز عنصري.",
  answer: "تنوع ثقافي: اللباس التقليدي، الأكلات التقليدية، صحراء التاسيلي. تمييز عنصري: الأبارتيد، الصهيونية، النازية.",
};

/** الوضعية الثالثة — اقرأ وأجب — 4 ن */
const p3: PaperQuestion = {
  id: "field-civ1-p3",
  type: "short",
  part: 1,
  points: 4,
  bloom: "understand",
  text: "«احترام التنوع الثقافي يُساعد على بناء مجتمع قوي ومتلاحم». ماذا تفهم من هذه العبارة؟ قدّم مثالًا واحدًا من حياتك اليومية يوضح ذلك.",
  instruction: "اشرح العبارة بأسلوبك، ثم قدّم مثالًا واحدًا من حياتك اليومية.",
  answer: "فهم سليم للعبارة + مثال واحد صحيح من الحياة اليومية.",
};

/** الوضعية الإدماجية — 6 ن — الوحيدة في الورقة */
const p4: PaperQuestion = {
  id: "field-civ1-p4",
  type: "integration",
  part: 2,
  points: 6,
  bloom: "synthesize",
  context: "طلب منك أستاذك كتابة فقرة حول أهمية التنوع الثقافي، بمناسبة الاحتفال باليوم الوطني للتنوع الثقافي، لتعزيز الوحدة الوطنية ورفض التفرقة.",
  text: "الوضعية الإدماجية — أهمية التنوع الثقافي",
  sources: [
    { label: "السند 1", text: "«التنوع الثقافي يوضح ثراء المجتمع ويقوّي العلاقات بين أفراده.»", origin: "ورقة التقويم" },
    { label: "السند 2", text: "«يجب علينا توعية الأجيال في المدارس بخطورة التميت العنصري.»", origin: "ورقة التقويم" },
  ],
  instruction: "اعتمادًا على السندات ومكتسباتك القبلية، اكتب فقرة من 8 أسطر تبيّن فيها أهمية التنوع الثقافي ودوره في محاربة العنصرية.",
  answer: "فقرة من 8 أسطر تجمع: تعريف التنوع، أهميته للوحدة الوطنية، دوره في محاربة العنصرية.",
};

export const FIELD_PAPER_CIVICS_1AM: Paper = {
  kind: "exam",
  title: "التقويم التحصيلي الأول في التربية المدنية",
  durationMin: 60,
  totalPoints: 20,
  examMeta: { level: "1AM", subject: "التربية المدنية", unit: "التنوع الثقافي" },
  questions: [p1, p2, p3, p4],
};

const CTX = {
  level: "1AM",
  subject: "التربية المدنية",
  semesters: [1],
  /* أرشفة ورقة مفردة: التعدد المرجعي غير معروف ⇒ الفحوص المعتمدة عليه تقديرية */
  mode: "paper-only" as const,
};

describe("حالة ميدانية — التقويم التحصيلي الأول تربية مدنية 1م", () => {
  const report = auditPaperQuality(FIELD_PAPER_CIVICS_1AM, CTX);

  it("البنية: أربع وضعيات، والمجموع 20 مطابق للترويسة", () => {
    const qs = FIELD_PAPER_CIVICS_1AM.questions;
    expect(qs).toHaveLength(4);
    expect(qs.reduce((n, q) => n + (q.points ?? 0), 0)).toBe(20);
    expect(FIELD_PAPER_CIVICS_1AM.totalPoints).toBe(20);
    /* الوزن كما في الورقة: 4 + 6 + 4 + 6 */
    expect(qs.map((q) => q.points)).toEqual([4, 6, 4, 6]);
  });

  it("كل وضعية تحمل تعليمة صريحة — لا عيب VE-10 في ورقة بشرية", () => {
    for (const q of FIELD_PAPER_CIVICS_1AM.questions) {
      expect((q.instruction ?? "").trim().length, `الوضعية ${q.id}`).toBeGreaterThan(0);
    }
    const ve10 = report.findings.filter((f) => f.ruleId === "VE-10");
    expect(ve10, "VE-10 يجب ألّا تنطبق").toEqual([]);
  });

  it("إدماجية واحدة فقط في الورقة (قرار المستخدم)", () => {
    const integrations = FIELD_PAPER_CIVICS_1AM.questions.filter(
      (q) => q.type === "integration" || q.part === 2,
    );
    expect(integrations).toHaveLength(1);
  });

  /* هذا هو العيب الذي كشفه المدقّق ولم يكن في تحليلي اليدوي:
     الوضعية 3 تطلب «مثالًا من الحياة اليومية» (تطبيق) ووسمها understand.
     القاعدة: VE-04 — مطابقة فعل التعليمة بوسم بلوم. */
  it("يكتشف VE-04 على الوضعية 3: الوسم أدنى من المطلب الفعلي", () => {
    const hit = report.findings.find(
      (f) => f.ruleId === "VE-04" && f.questionIndex === 2,
    );
    expect(hit, "يجب أن يُرصد تضارب الوضعية 3").toBeDefined();
    expect(hit!.kind).toBe("review");
    expect(hit!.message).toContain("فارق 4");
  });

  /* VE-03 (كفاية السند) لا تُقيَّم آليًا — قرار مثبَّت في الكود نفسه.
     والورقة لا تحيل إلى وثيقة غير مطبوعة؛ سندات الإدماج مطبوعة داخلها. */
  it("لا تُعلن كفاية السند عيبًا حتميًا في هذه الورقة", () => {
    const ve03 = report.findings.filter((f) => f.ruleId === "VE-03");
    expect(ve03, "VE-03 تقديرية بحكم التصميم — لا نتائج حتمية").toEqual([]);
  });

  /* VE-05 — سلم التنقيط: الورقة تعطي النقاط للوضعية كاملة لا للتجزئة.
     تحسين مقترح لا مخالفة، والمدقّق يصرّح بذلك في نصّه. */
  it("يرصد VE-05 غياب سلم تنقيط رقمي كتحسين مقترح لا كمخالفة", () => {
    const hit = report.findings.find((f) => f.ruleId === "VE-05");
    expect(hit, "يجب رصد غياب السلم").toBeDefined();
    expect(hit!.kind).toBe("review");
    expect(hit!.severity).toBe("low");
    expect(hit!.message).toContain("تحسين مقترح");
    expect(hit!.message).toContain("4 سؤالًا");
  });

  /* VE-07 — إحالة إلى وثيقة غير مطبوعة: لا توجد في هذه الورقة،
     وسندات الإدماج مطبوعة داخلها. في وضع الأرشفة تُصرّح بعدم الفحص
     بدل ادّعائه. */
  it("لا إحالة إلى وثيقة غير مطبوعة — والسندات مطبوعة في الورقة", () => {
    expect(p4.sources).toHaveLength(2);
    const ve07 = report.findings.filter((f) => f.ruleId === "VE-07");
    expect(ve07, "VE-07 لا تنطبق على هذه الورقة").toEqual([]);
    const ve07Checks = report.checks.filter((c) => c.ruleId === "VE-07");
    expect(ve07Checks.length, "VE-07 تُسجّل فحصًا صريحًا").toBeGreaterThan(0);
    expect(ve07Checks.every((c) => c.pass === null)).toBe(true);
  });

  /* حدّ معروف ومُعلن: في وضع paper-only لا يملك المدقّق مرجع المقاطع،
     فيصرّح بذلك بدل أن يدّعي فحصًا لم يجره. */
  it("في وضع الأرشفة: قواعد الاتساق تُصرّح بأنها لم تُفحص (لا تُحتسب تغطية)", () => {
    const checks = report.checks;
    expect(checks.length).toBeGreaterThan(0);
    const paperOnly = checks.filter((c) => c.deterministic === false);
    expect(paperOnly.length, "قواعد غير حتمية في وضع الأرشفة").toBeGreaterThan(0);
  });
});
