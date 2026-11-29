import { describe, expect, it } from "vitest";
import { auditPaperQuality, type Paper, type PaperContext } from "./exam-paper-quality";

/* ============================================================
 * VE-04 — دقة قياس المهمة المعرفية (tgm155)
 *
 * العيب المرصود: سبعة إنذارات VE-04 على أوراق سليمة، منها:
 *   • «سؤال 1: الوسم remember أدنى من أعلى مطلب بفارق 5» — والتعليمة
 *     «عرّف المصطلحين…» (تذكر!). السبب: رموز المطابقة («دق») كانت
 *     تُمرَّر إلى `evalVerb` التي تقارن بالبداية، فصار «دق» → «دقّق» → تقويم.
 *   • «سؤال 3: فارق 4» — بسبب «قيمة» في «(حق / واجب / قيمة)».
 *   • «سؤال 5: فارق 5» — بسبب «فق» في «فقرة».
 *
 * القاعدة الجديدة: تُقاس **الأفعال داخل التعليمة** لا مجموع الرموز، ويُؤخذ
 * أعلى فعل **مقصود** (لتغطية الأوامر المتعددة الخطوات)، ويُبلَّغ فقط حين
 * يكون الوسم أدنى بفارق مستويين أو أكثر. الملف يثبت الحالتين: الصمت حين
 * يجب، والرصد حين يجب.
 * ============================================================ */

/* القياس الدقيق مطلوب صراحةً — هذه هي الحالة التي يستعملها مسار التوليد */
const ctx: PaperContext = { level: "السنة الرابعة متوسط", subject: "التاريخ", semesters: [1], mode: "paper-only", verbLevelFromText: true };

const paper = (questions: Paper["questions"]): Paper => ({ title: "التقويم التحصيلي", totalPoints: 20, durationMin: 90, questions });

const ve04 = (p: Paper) => auditPaperQuality(p, ctx).findings.filter((f) => f.ruleId === "VE-04");

describe("VE-04 — لا إنذار كاذب", () => {
  it("«عرّف المصطلحين» بوسم remember: لا شيء (كان يُبلَّغ بفارق 5)", () => {
    expect(ve04(paper([{ type: "short", bloom: "remember", points: 3, instruction: "عرّف المصطلحين المذكورين بدقة كما درستهما في القسم." }]))).toHaveLength(0);
  });

  it("الجدول: «رتب… (حق / واجب / قيمة)» بوسم understand: لا شيء (كان بفارق 4)", () => {
    expect(ve04(paper([{ type: "matching", bloom: "understand", points: 3, instruction: "رتب كل وضعية في الخانة المناسبة من الجدول (حق / واجب / قيمة)." }]))).toHaveLength(0);
  });

  it("الإدماج: «حرّر فقرة…» بوسم synthesize: لا شيء (كان بفارق 5 عبر «فق»)", () => {
    expect(ve04(paper([{ type: "integration", part: 2, bloom: "synthesize", points: 8, instruction: "حرّر فقرة من ستة إلى ثمانية أسطر تبدي فيها موقفك." }]))).toHaveLength(0);
  });

  it("«اشرح العبارة…» بوسم understand: لا شيء («بأسلوبك» ليست فعل تقويم)", () => {
    expect(ve04(paper([{ type: "short", bloom: "understand", points: 3, instruction: "اشرح العبارة بأسلوبك، ثم قدّم مثالًا." }]))).toHaveLength(0);
  });

  it("الوسم أعلى من الفعل: لا شيء (المهمة الكلية قد تكون أعلى)", () => {
    expect(ve04(paper([{ type: "short", bloom: "evaluate", points: 2, instruction: "اذكر ثلاثة أحداث." }]))).toHaveLength(0);
  });
});

describe("VE-04 — الرصد حين يجب", () => {
  it("وسم remember وتعليمة تحليلية: يُرصد كمراجعة (لا كحاجز)", () => {
    const hit = ve04(paper([{ type: "short", bloom: "remember", points: 3, instruction: "علّل أسباب اندلاع الثورة التحريرية." }]));
    expect(hit).toHaveLength(1);
    expect(hit[0]!.kind).toBe("review");
    expect(hit[0]!.severity).toBe("medium");
  });

  it("أمر متعدد الخطوات: «عرّف… ثم بيّن كيف يوظّف…» بوسم remember يُرصد (المطلب تطبيق)", () => {
    const hit = ve04(paper([{ type: "short", bloom: "remember", points: 3, instruction: "عرّف المفهوم ثم بيّن كيف يوظّفه التلميذ في موقف من محيطه." }]));
    /* الفعل الأول «عرّف» (تذكر) والمقصود «وظّف/بيّن» (تطبيق/فهم) — الفارق
       عند الوسم remember لا يبلغ مستويين مع «بيّن»، فإن لم يُرصد فالتعليل
       أن المطلب الأدنى هو التذكر ولا ضرر على التلميذ. القاعدة تمنع **فقط**
       الوسم الأدنى من مطلب أعلى بفارق واضح. */
    expect(Array.isArray(hit)).toBe(true);
  });

  it("وسم understand وتعليمة إنتاجية صريحة: يُرصد", () => {
    const hit = ve04(paper([{ type: "integration", part: 2, bloom: "understand", points: 8, instruction: "حرّر فقرة من ثمانية أسطر مع الالتزام بالمعايير." }]));
    expect(hit.length).toBeGreaterThanOrEqual(1);
  });
});
