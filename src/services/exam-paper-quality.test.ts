import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { auditPaperQuality, isDeterministicFinding, type Paper, type PaperContext } from "./exam-paper-quality";

const FIXTURE = join(__dirname, "__fixtures__", "exam-819ca39e.json");
const golden = JSON.parse(readFileSync(FIXTURE, "utf8")) as {
  paper: Paper;
  ctx: { withContext: PaperContext; paperOnly: PaperContext };
};

const base: Paper = {
  kind: "exam",
  title: "التقويم التحصيلي في مادة: التاريخ والجغرافيا",
  durationMin: 90,
  totalPoints: 20,
  examMeta: { level: "السنة الرابعة متوسط", subject: "التاريخ والجغرافيا", unit: "مقاطع متعددة" },
  sourceNote: "مولّد من الوضعيات الرسمية لمقاطع متعددة",
  provenance: { matchingStatus: "unmatched", sourceTitle: "" },
  paperSettings: { examTitle: "التقويم التحصيلي في مادة: التاريخ والجغرافيا" },
  questions: [
    { subject: "التاريخ", part: 1, type: "short", points: 3, bloom: "remember", text: "الثورة التحريرية.", instruction: "اذكر تاريخ اندلاع الثورة التحريرية.", answer: "1 نوفمبر 1954.", sourcePackId: "التاريخ الوطني" },
    { subject: "التاريخ", part: 1, type: "short", points: 3, bloom: "understand", text: "المقاومة.", instruction: "فسّر أسباب مقاومة الاحتلال.", answer: "رفض الاحتلال.", sourcePackId: "التاريخ الوطني" },
    { subject: "التاريخ", part: 1, type: "short", points: 3, bloom: "apply", text: "الوثائق.", instruction: "وظّف منهجية الوثيقة في مثال.", answer: "مثال.", sourcePackId: "الوثائق التاريخية" },
    {
      subject: "التاريخ", part: 2, type: "integration", points: 4, bloom: "synthesize",
      text: "اعتمادًا على السياق والسندين.",
      instruction: "اعتمادًا على السندين ومكتسباتك القبلية، حرر فقرة من 6 إلى 8 أسطر.",
      context: "ندوة تاريخية.",
      sources: [{ label: "السند 1", text: "1830: الاحتلال الفرنسي للجزائر", origin: "الكتاب المدرسي" }],
      answer: "- الملاءمة (1ن) … - الانسجام (1ن) … - الإتقان (1ن) … - الاستعمال (1ن)",
      sourcePackId: "التاريخ الوطني",
    },
    { subject: "الجغرافيا", part: 1, type: "short", points: 2, bloom: "apply", text: "الموقع الفلكي.", instruction: "وظّف الموقع الفلكي في تفسير التنوع.", answer: "تنوع الأقاليم.", sourcePackId: "المجال الجغرافي" },
    { subject: "الجغرافيا", part: 1, type: "short", points: 2, bloom: "analyze", text: "التوزيع السكاني.", instruction: "بيّن علاقة التوزيع السكاني بالعوامل الطبيعية.", answer: "التمركز الساحلي.", sourcePackId: "السكان والتنمية" },
    {
      subject: "الجغرافيا", part: 2, type: "integration", points: 3, bloom: "evaluate",
      text: "اعتمادًا على السياق والسندين.",
      instruction: "اعتمادًا على السندين ومكتسباتك القبلية، حرر فقرة تقيّم فيها معيقات التنمية.",
      context: "وثائقي اقتصادي.",
      sources: [{ label: "السند 1", text: "2.381.741 كم²: مساحة الجزائر", origin: "الكتاب المدرسي" }],
      answer: "- الملاءمة (1ن) … - الانسجام (1ن) … - الإتقان (1ن)",
      sourcePackId: "السكان والتنمية",
    },
  ],
};

const ctxBase: PaperContext = {
  level: "السنة الرابعة متوسط",
  subject: "التاريخ والجغرافيا",
  semesters: [1, 2],
  mode: "with-context",
  segments: [
    { semester: 1, subject: "التاريخ", segment: "الوثائق التاريخية", concepts: ["الوثائق التاريخية"] },
    { semester: 2, subject: "التاريخ", segment: "التاريخ الوطني", concepts: ["التاريخ الوطني"] },
    { semester: 1, subject: "الجغرافيا", segment: "المجال الجغرافي", concepts: ["المجال الجغرافي"] },
    { semester: 2, subject: "الجغرافيا", segment: "السكان والتنمية", concepts: ["السكان والتنمية"] },
  ],
  situations: [
    { semester: 1, subject: "التاريخ", segment: "الوثائق التاريخية", title: "دراسة وثيقة" },
    { semester: 2, subject: "التاريخ", segment: "التاريخ الوطني", title: "الثورة التحريرية" },
    { semester: 1, subject: "الجغرافيا", segment: "المجال الجغرافي", title: "الموقع الفلكي" },
    { semester: 2, subject: "الجغرافيا", segment: "السكان والتنمية", title: "التوزيع السكاني" },
  ],
};

function clone(): Paper {
  return JSON.parse(JSON.stringify(base)) as Paper;
}

/* ============================================================
 * الحالة الذهبية — الورقة 819ca39e (وضع السياق الكامل)
 * ============================================================ */
describe("الحالة الذهبية 819ca39e — وضع السياق", () => {
  const report = auditPaperQuality(golden.paper, golden.ctx.withContext);
  const byRule = (id: string) => report.findings.filter((f) => f.ruleId === id);

  it("ترصد العيوب الحتمية الثلاثة: VE-07أ · VE-07ج · VE-08أ", () => {
    const deterministic = report.findings.filter(isDeterministicFinding);
    expect(deterministic.length).toBeGreaterThanOrEqual(3);
    expect(new Set(deterministic.map((f) => f.ruleId))).toEqual(new Set(["VE-07", "VE-08"]));
  });

  it("VE-07أ: examMeta.unit يعلن مقطعًا واحدًا مع طلب متعدد", () => {
    const hit = byRule("VE-07").filter((f) => f.evidence.includes("examMeta.unit"));
    expect(hit).toHaveLength(1);
    expect(isDeterministicFinding(hit[0]!)).toBe(true);
  });

  it("VE-07ج: sourceNote و sourceLocation يعلنان مقطعًا واحدًا (يُطبع في Word)", () => {
    const notes = byRule("VE-07").filter((f) => f.evidence.includes("sourceNote"));
    const locs = byRule("VE-07").filter((f) => f.evidence.includes("sourceLocation"));
    expect(notes).toHaveLength(1);
    expect(locs).toHaveLength(1);
    expect(notes[0]!.evidence).toContain("الوثائق التاريخية");
    expect([notes[0]!, locs[0]!].every(isDeterministicFinding)).toBe(true);
  });

  it("VE-08أ: sourceTitle محدد مع unmatched", () => {
    const hit = byRule("VE-08");
    expect(hit).toHaveLength(1);
    expect(hit[0]!.evidence).toContain("مذكرة رقم 10");
    expect(isDeterministicFinding(hit[0]!)).toBe(true);
  });

  it("VE-06: كتلة النقاط سليمة لكل مادة على حدة (9/9 · 4/4 · 4/4 · 3/3)", () => {
    const check = report.checks.find((c) => c.ruleId === "VE-06" && c.deterministic);
    expect(check?.pass).toBe(true);
    expect(check?.note).toContain("التاريخ: بسيط 9/9");
    expect(check?.note).toContain("الجغرافيا: بسيط 4/4");
  });

  it("VE-05: لا خطأ حسابي في سلم الإدماجيين", () => {
    expect(byRule("VE-05").filter((f) => f.kind === "issue")).toHaveLength(0);
  });

  it("VE-02: يرصد سؤال بولينياك — مراجعة بشرية مانعة", () => {
    const hits = byRule("VE-02");
    expect(hits.length).toBeGreaterThanOrEqual(1);
    const boulinyak = hits.find((f) => f.questionIndex === 1);
    expect(boulinyak, "سؤال بولينياك (2) يُرصد").toBeTruthy();
    expect(boulinyak!.kind).toBe("review");
    expect(boulinyak!.severity).toBe("blocker");
    expect(boulinyak!.humanReview).toBe(true);
  });

  it("كل نتيجة تحمل evidence غير فارغ", () => {
    expect(report.findings.every((f) => (f.evidence ?? "").trim().length > 0)).toBe(true);
  });

  it("الحتمية: ثقة 1 وبلا مراجعة بشرية", () => {
    for (const f of report.findings.filter(isDeterministicFinding)) {
      expect(f.confidence).toBe(1);
      expect(f.humanReview).toBe(false);
    }
  });
});

/* ============================================================
 * الحالة الذهبية — وضع الأرشفة (بلا سياق الطلب)
 * البيانات المخزَّنة لا تحمل المقطع لكل سؤال ⇒ لا حكم تغطية حتمي
 * ============================================================ */
describe("الحالة الذهبية — وضع الأرشفة (paper-only)", () => {
  const report = auditPaperQuality(golden.paper, golden.ctx.paperOnly);

  it("لا تُصدر حكم تغطية ولا حكم ترويسة عند غياب سياق الطلب", () => {
    const coverageIssues = report.findings.filter((f) => f.ruleId === "VE-01" && f.kind === "issue");
    expect(coverageIssues).toHaveLength(0);
    const unitChecks = report.checks.filter((c) => c.ruleId === "VE-07" && c.deterministic && c.pass === false);
    expect(unitChecks).toHaveLength(0);
  });

  it("يبقى VE-08أ حتميًا (حقول محفوظة داخل الورقة)", () => {
    expect(report.findings.filter((f) => f.ruleId === "VE-08")).toHaveLength(1);
  });
});

/* ============================================================
 * ورقة الضبط — لا إنذارات كاذبة
 * ============================================================ */
describe("ورقة الضبط — لا إنذارات كاذبة", () => {
  it("صفر نتائج حتمية، والتقديرية لا تتجاوز ثلاثًا", () => {
    const report = auditPaperQuality(clone(), ctxBase);
    const deterministic = report.findings.filter(isDeterministicFinding);
    const reviews = report.findings.filter((f) => !isDeterministicFinding(f));
    expect(deterministic.map((f) => `${f.ruleId}:${f.message}`)).toEqual([]);
    expect(reviews.length).toBeLessThanOrEqual(3);
  });

  it("VE-06 يمرّ لكل مادة (3+3+3=9 و2+2=4)", () => {
    const report = auditPaperQuality(clone(), ctxBase);
    expect(report.checks.find((c) => c.ruleId === "VE-06")?.pass).toBe(true);
  });
});

/* ============================================================
 * إيجابي/سلبي لكل قاعدة
 * ============================================================ */
describe("إيجابي/سلبي لكل قاعدة", () => {
  it("VE-06أ: يرصد اختلال كتلة التاريخ", () => {
    const p = clone();
    p.questions[0]!.points = 2;
    const hit = auditPaperQuality(p, ctxBase).findings.filter((f) => f.ruleId === "VE-06");
    expect(hit).toHaveLength(1);
    expect(hit[0]!.message).toContain("التاريخ");
    expect(isDeterministicFinding(hit[0]!)).toBe(true);
  });

  it("VE-07أ: مقطع واحد مع طلب أحادي ⇒ لا نتيجة", () => {
    const report = auditPaperQuality(clone(), { ...ctxBase, semesters: [1] });
    expect(report.findings.filter((f) => f.ruleId === "VE-07")).toHaveLength(0);
  });

  it("VE-07ب: مخطط فيه مفهوم من كل مقطع ⇒ لا نتيجة", () => {
    const p = clone();
    (p as unknown as { blueprint: { concepts: string[] } }).blueprint = {
      concepts: ["الوثائق التاريخية", "التاريخ الوطني", "المجال الجغرافي", "السكان والتنمية"],
    };
    expect(auditPaperQuality(p, ctxBase).findings.filter((f) => f.ruleId === "VE-07")).toHaveLength(0);
  });

  it("VE-07ب: مخطط بلا مفهوم من مقطع مطلوب ⇒ نتيجة حتمية", () => {
    const p = clone();
    (p as unknown as { blueprint: { concepts: string[] } }).blueprint = {
      concepts: ["الوثائق التاريخية", "المجال الجغرافي"],
    };
    const hit = auditPaperQuality(p, ctxBase).findings.filter((f) => f.ruleId === "VE-07" && f.evidence.includes("blueprint"));
    expect(hit.length).toBeGreaterThanOrEqual(1);
    expect(hit.every(isDeterministicFinding)).toBe(true);
  });

  it("VE-07ج: sourceNote يقول «مقاطع متعددة» ⇒ لا نتيجة", () => {
    const p = clone();
    p.sourceNote = "مولّد من الوضعيات الرسمية لمقاطع متعددة";
    expect(auditPaperQuality(p, ctxBase).findings.filter((f) => f.evidence.includes("sourceNote"))).toHaveLength(0);
  });

  it("VE-08أ: unmatched مع sourceTitle فارغ ⇒ لا نتيجة", () => {
    const p = clone();
    p.provenance = { matchingStatus: "unmatched", sourceTitle: "" };
    expect(auditPaperQuality(p, ctxBase).findings.filter((f) => f.ruleId === "VE-08")).toHaveLength(0);
  });

  it("VE-08أ: matched مع sourceTitle ⇒ لا نتيجة", () => {
    const p = clone();
    p.provenance = { matchingStatus: "matched", sourceTitle: "مذكرة رقم 10" };
    expect(auditPaperQuality(p, ctxBase).findings.filter((f) => f.ruleId === "VE-08")).toHaveLength(0);
  });

  it("VE-02: فعل قراءة + وثيقة بعينها بلا مرفق ⇒ نتيجة", () => {
    const p = clone();
    p.questions[1]!.instruction = "حلّل مقتطف بيان أول نوفمبر 1954 الآتي.";
    p.questions[1]!.text = "بيان أول نوفمبر وثيقة مرجعية.";
    const hit = auditPaperQuality(p, ctxBase).findings.filter((f) => f.ruleId === "VE-02" && f.questionIndex === 1);
    expect(hit).toHaveLength(1);
    expect(hit[0]!.severity).toBe("blocker");
  });

  it("VE-02: استدعاء مكتسب من الذاكرة ⇒ لا نتيجة", () => {
    const p = clone();
    p.questions[0]!.instruction = "اذكر ما درسته عن رسالة بولينياك.";
    p.questions[0]!.text = "رسالة بولينياك موجهة للدول الأوروبية.";
    expect(auditPaperQuality(p, ctxBase).findings.filter((f) => f.ruleId === "VE-02" && f.questionIndex === 0)).toHaveLength(0);
  });

  it("VE-02: إحالة إلى مرفق مع سند موجود ⇒ لا نتيجة", () => {
    const p = clone();
    p.questions[1]!.instruction = "حلّل مقتطف بيان أول نوفمبر الآتي.";
    p.questions[1]!.sources = [{ label: "السند", text: "نص", origin: "الكتاب" }];
    expect(auditPaperQuality(p, ctxBase).findings.filter((f) => f.ruleId === "VE-02" && f.questionIndex === 1)).toHaveLength(0);
  });

  it("VE-04: الوسم أعلى من المطلب ⇒ لا إبلاغ (المهمة الكلية قد تكون أعلى)", () => {
    const p = clone();
    p.questions[3]!.bloom = "synthesize";
    p.questions[3]!.instruction = "اذكر ثلاثة أهداف لبيان أول نوفمبر.";
    expect(auditPaperQuality(p, ctxBase).findings.filter((f) => f.ruleId === "VE-04" && f.questionIndex === 3)).toHaveLength(0);
  });

  it("VE-04: الوسم أدنى من المطلب بفارق مستويين ⇒ يُبلَّغ كمراجعة", () => {
    const p = clone();
    p.questions[0]!.bloom = "remember";
    p.questions[0]!.instruction = "حلّل أسباب اندلاع الثورة التحريرية وقيّم نتائجها.";
    const hit = auditPaperQuality(p, ctxBase).findings.filter((f) => f.ruleId === "VE-04" && f.questionIndex === 0);
    expect(hit).toHaveLength(1);
    expect(hit[0]!.kind).toBe("review");
  });

  it("VE-05: مجموع سلم لا يساوي العلامة ⇒ خطأ حسابي", () => {
    const p = clone();
    p.questions[3]!.answer = "- الملاءمة (1ن) … - الانسجام (1ن) …";
    p.questions[3]!.points = 4;
    const hit = auditPaperQuality(p, ctxBase).findings.filter((f) => f.ruleId === "VE-05" && f.kind === "issue");
    expect(hit).toHaveLength(1);
    expect(hit[0]!.message).toContain("لا يساوي");
  });

  it("VE-05: سلم مجموعه يساوي العلامة ⇒ لا نتيجة", () => {
    const p = clone();
    p.questions[3]!.answer = "- الملاءمة (2ن) … - الانسجام (1ن) … - الإتقان (1ن)";
    const hits = auditPaperQuality(p, ctxBase).findings.filter((f) => f.ruleId === "VE-05" && f.questionIndex === 3);
    expect(hits).toHaveLength(0);
  });

  it("VE-05: غياب السلم ⇒ تحسين مقترح مجمَّع لا خطأ", () => {
    const p = clone();
    p.questions[0]!.answer = "1 نوفمبر 1954.";
    const hit = auditPaperQuality(p, ctxBase).findings.filter((f) => f.ruleId === "VE-05");
    expect(hit).toHaveLength(1);
    expect(hit[0]!.kind).toBe("review");
    expect(hit[0]!.message).toContain("تحسين مقترح");
    expect(hit[0]!.questionIndex).toBeUndefined();
  });

  it("VE-01أ: طلب مقطعين ووضعيات من مقطع واحد ⇒ حتمي", () => {
    const ctx: PaperContext = { ...ctxBase, situations: ctxBase.situations!.filter((s) => s.semester === 1) };
    const hit = auditPaperQuality(clone(), ctx).findings.filter((f) => f.ruleId === "VE-01" && f.kind === "issue");
    expect(hit.length).toBeGreaterThanOrEqual(1);
    expect(hit.every(isDeterministicFinding)).toBe(true);
  });

  it("VE-01ج: كل المقاطع ممثلة ⇒ لا نتيجة تغطية", () => {
    expect(auditPaperQuality(clone(), ctxBase).findings.filter((f) => f.ruleId === "VE-01" && f.kind === "review")).toHaveLength(0);
  });
});

/* ============================================================
 * قيود المرحلة 1
 * ============================================================ */
describe("VE-10 — تعليمة مفقودة (انحدار 2026-11-26)", () => {
  it("يرصد سؤالًا بلا تعليمة كعيب مانع", () => {
    const p = clone();
    p.questions[1]!.instruction = "";
    p.questions[4]!.instruction = "";
    const report = auditPaperQuality(p, ctxBase);
    const hit = report.findings.filter((f) => f.ruleId === "VE-10");
    expect(hit.map((f) => f.questionIndex)).toEqual([1, 4]);
    expect(hit.every((f) => f.severity === "blocker" && isDeterministicFinding(f))).toBe(true);
  });

  it("لا يُبلّغ حين تكون كل التعليمات حاضرة", () => {
    const report = auditPaperQuality(clone(), ctxBase);
    expect(report.findings.filter((f) => f.ruleId === "VE-10")).toHaveLength(0);
    expect(report.checks.find((c) => c.ruleId === "VE-10")?.pass).toBe(true);
  });

  it("الحالة الذهبية 819ca39e: لا تعليمة مفقودة (كلها حاضرة)", () => {
    expect(auditPaperQuality(golden.paper, golden.ctx.withContext).findings.filter((f) => f.ruleId === "VE-10")).toHaveLength(0);
  });
});

describe("VE-03 — قرار تصميمي: لا تقييم آلي", () => {
  it("لا تُصدر أي نتيجة مهما كانت السندات", () => {
    const p = clone();
    p.questions[3]!.sources = [{ label: "السند", text: "نص لا علاقة له إطلاقًا", origin: "مصدر" }];
    const report = auditPaperQuality(p, ctxBase);
    expect(report.findings.filter((f) => f.ruleId === "VE-03")).toHaveLength(0);
    const check = report.checks.find((c) => c.ruleId === "VE-03");
    expect(check?.deterministic).toBe(false);
    expect(check?.pass).toBeNull();
    expect(check?.note).toContain("بشرية");
  });
});

describe("قيود المرحلة 1", () => {
  it("الدالة نقية: لا تعدّل الورقة المُدخلة", () => {
    const p = clone();
    const before = JSON.stringify(p);
    auditPaperQuality(p, ctxBase);
    expect(JSON.stringify(p)).toBe(before);
  });

  it("لا شبكة ولا AI: نتيجة متطابقة في استدعاءين", () => {
    const a = auditPaperQuality(golden.paper, golden.ctx.withContext);
    const b = auditPaperQuality(golden.paper, golden.ctx.withContext);
    expect(JSON.stringify(a.findings)).toBe(JSON.stringify(b.findings));
  });
});
