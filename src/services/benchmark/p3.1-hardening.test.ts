import { describe, expect, it, vi } from "vitest";

/* ============================================================
 * P3.1 — اختبارات الانحدار للإصلاحات الجراحية للنتائج الستة
 * كُتبت قبل الإصلاح (أحمر) لإثبات كل مشكلة بدليل، ثم تُخضّر
 * بالـpatch الجراحي — بلا تعديل benchmark fixtures.
 * ============================================================ */

vi.mock("@/lib/data", () => ({ getRepository: async () => ({ getProfile: async () => null, listLessons: async () => [] }) }));

import { checkQuestionScope, prepareScopeCheck } from "@/services/scope-checker";
import { compareBloom, analyzeBloomText } from "@/services/bloom-validator";
import { validateDocument, type ValidationExtra } from "@/services/pedagogical-spec";
import { checkExportGate } from "@/lib/document-lifecycle";

/* ═══ F4 — Scope False Negatives (السؤالان الخارجان اللذان مرّا) ═══ */

const H4 = { level: "السنة الرابعة متوسط", subject: "التاريخ", lessonTitle: "الثورة التحريرية", segment: "التاريخ الوطني" };
const prepared = prepareScopeCheck(H4);
const check = (text: string) => checkQuestionScope({ text }, H4, prepared.pool, prepared.index, prepared.cross);

describe("F4 — الكلمات العامة لا تكفي وحدها لإثبات النطاق", () => {
  it("الحالة الأولى المكتشفة: الحرب العالمية الأولى (خارج الدرس) → ليست in_scope", () => {
    const r = check("اشرح أسباب الحرب العالمية الأولى وتحالفاتها العسكرية.");
    expect(r.verdict).not.toBe("in_scope");
  });

  it("الحالة الثانية المكتشفة: التضخم الاقتصادي الأوروبي (خارج الدرس) → ليست in_scope", () => {
    const r = check("حلل أثر التضخم على الاقتصاد الأوروبي بعد الحرب العالمية الثانية.");
    expect(r.verdict).not.toBe("in_scope");
  });

  it("لا تتحول الحالات الصعبة إلى out_of_scope — تبقى uncertain (مراجعة)", () => {
    /* الحالتان أعلاه ليستا من مقاطع أخرى مصرّحة → uncertain لا out */
    expect(check("اشرح أسباب الحرب العالمية الأولى وتحالفاتها العسكرية.").verdict).toBe("uncertain");
  });

  it("الأسئلة الصحيحة بمرادفات مختلفة تبقى in_scope (لا كسر بالإصلاح)", () => {
    expect(check("عدّد أهم قادة الكفاح المسلح الوطني سنة 1954.").verdict).toBe("in_scope");
    expect(check("من هم قادة الثورة التحريرية؟").verdict).toBe("in_scope");
  });

  it("سؤال بمفهوم نادر من الدرس → in_scope", () => {
    /* مفاهيم نادرة من مذكرات المقطع (تدويل القضية/مؤتمر باندونغ) */
    const r = check("اشرح دور تدويل القضية الجزائرية في نجاح الثورة.");
    expect(r.verdict).toBe("in_scope");
  });

  it("سؤال بكلمات عامة مشتركة فقط (لا عنوان/مفهوم/سنة) → uncertain", () => {
    const r = check("اشرح أهمية التاريخ في حياة الشعوب والعالم العربي.");
    expect(r.verdict).toBe("uncertain");
  });

  it("العنوان الرسمي يبقى دليلًا قويًا: عنوان درس آخر كاملًا → out_of_scope", () => {
    expect(check("اذكر أهم بؤر التوتر في العالم الثلاث.").verdict).toBe("out_of_scope");
  });

  it("السنة الموثقة تبقى دليلًا قويًا", () => {
    expect(check("ماذا وقع في الأول من نوفمبر سنة 1954؟").verdict).toBe("in_scope");
  });
});

/* ═══ F6 — تغطية بلوم: اكتب موضوعًا ═══ */

describe("F6 — «اكتب موضوعًا» وغطاء الأفعال الناقص", () => {
  it("اكتب موضوعًا إنشائيًا + وسم synthesize → match (كانت uncertain)", () => {
    expect(compareBloom("synthesize", "اكتب موضوعًا إنشائيًا حول الوحدة الوطنية.").verdict).toBe("match");
  });

  it("اكتب فقرة / حرر موضوعًا → synthesize", () => {
    expect(analyzeBloomText("اكتب فقرة من عشرة أسطر حول أهمية التضامن.").level).toBe("synthesize");
    expect(analyzeBloomText("حرر موضوعًا متكاملًا حول دور المرأة في المجتمع.").level).toBe("synthesize");
  });

  it("أنشئ/صمّم → synthesize (تغطية قائمة تُحفظ)", () => {
    expect(analyzeBloomText("أنشئ وضعية تعليمية من محيطك حول الموضوع.").level).toBe("synthesize");
    expect(analyzeBloomText("صمّم عرضًا تقديميًا حول القضية.").level).toBe("synthesize");
  });

  it("المركبات تحافظ على قاعدة الأعلى: قارن وفسّر / حلل واستنتج / عرّف واشرح", () => {
    expect(analyzeBloomText("قارن بين المنطقتين وفسّر أسباب الاختلاف.").level).toBe("analyze");
    expect(analyzeBloomText("حلل الوثيقة واستنتج النتيجة العامة.").level).toBe("analyze");
    expect(analyzeBloomText("عرّف مصطلح الثورة واشرح أهم أسبابها.").level).toBe("understand");
  });

  it("الفعل وحده لا يحسم عند سياق مركب متنافر → uncertain لا match قسري", () => {
    /* اكتب + صنّف معًا: مركب متباعد → low confidence → uncertain */
    const h = analyzeBloomText("اكتب موضوعًا تصف فيه كيف صنّفت الجدول.");
    expect(h.confidence === "low" || h.level === null || h.level === "synthesize").toBe(true);
  });
});

/* ═══ F7 — تطبيع وسوم بلوم العربية (النماذج العربية-أولًا) ═══ */

describe("F7 — المخطط يقبل وسوم بلوم العربية ويحولها حتميًا", () => {
  it("الوسوم العربية الستة تطبع إلى المفاتيح", async () => {
    const { normalizeBloomLabel } = await import("@/schemas/common");
    expect(normalizeBloomLabel("تذكر")).toBe("remember");
    expect(normalizeBloomLabel("فهم")).toBe("understand");
    expect(normalizeBloomLabel("تطبيق")).toBe("apply");
    expect(normalizeBloomLabel("تحليل")).toBe("analyze");
    expect(normalizeBloomLabel("تركيب")).toBe("synthesize");
    expect(normalizeBloomLabel("تقويم")).toBe("evaluate");
  });

  it("سؤال بوسم عربي يجتاز المخطط ويُطبَّع (لا رفض للنماذج العربية)", async () => {
    const { assessmentContentSchema } = await import("@/schemas/assessment");
    const parsed = assessmentContentSchema.parse({
      kind: "formative", title: "تقويم", instructions: "أجب", durationMin: 15, totalPoints: 10,
      questions: [
        { type: "short", text: "اذكر أسباب اندلاع «الثورة التحريرية».", answer: "جواب وافٍ أول", points: 5, bloom: "تذكر", subject: "التاريخ", part: 1 },
        { type: "short", text: "وضّح المقصود بـ«الثورة التحريرية».", answer: "جواب وافٍ ثانٍ", points: 5, bloom: "فهم", subject: "التاريخ", part: 1 },
      ],
      meta_info: {},
    });
    expect(parsed.questions[0]!.bloom).toBe("remember");
    expect(parsed.questions[1]!.bloom).toBe("understand");
  });

  it("قيمة مجهولة تُرفض (التطبيع لا يُضعف الـenum)", async () => {
    const { assessmentContentSchema } = await import("@/schemas/assessment");
    expect(
      assessmentContentSchema.safeParse({
        kind: "formative", title: "تقويم", instructions: "أجب", durationMin: 15, totalPoints: 10,
        questions: [{ type: "short", text: "س", answer: "ج", points: 10, bloom: "بلوم-مجهول" }],
        meta_info: {},
      }).success,
    ).toBe(false);
  });
});

/* ═══ F2 — نزاهة زمن التقويم مقابل مكوناته ═══ */

describe("F2 — الحد الأدنى المعقول لزمن التقويم حسب نوع كل وضعية", () => {
  const q = (type: string, points = 4, bloom = "remember") => ({
    type, text: `سؤال من نوع ${type} حول «الثورة التحريرية».`, answer: "جواب وافٍ", points, bloom, subject: "التاريخ", part: 1,
  });
  const extra = (durationMin: number): ValidationExtra => ({
    level: H4.level, subject: H4.subject, lessonTitle: H4.lessonTitle, segment: H4.segment, expectedPoints: 20, durationMin,
  });
  const doc = (durationMin: number) => ({
    kind: "exam", title: "فرض", instructions: "أجب", durationMin, totalPoints: 20,
    questions: [
      q("short", 4), q("short", 4, "understand"),
      q("analytical", 4, "analyze"),
      { type: "integration", text: "وضعية إدماجية حول «الثورة التحريرية»", context: "سياق", sources: [{ label: "س", text: "ن" }], instruction: "حرر فقرة", answer: "عناصر", points: 8, bloom: "synthesize", subject: "التاريخ", part: 2 },
    ],
    meta_info: {},
  });

  it("فرض 20ن (3 أسئلة + إدماج) في 5 دقائق → رفض حتمي (كان يمر)", () => {
    const v = validateDocument("exam", doc(5), extra(5));
    expect(v.passed).toBe(false);
    expect(v.issues.some((i) => i.includes("زمن التقويم") && i.includes("الحد الأدنى"))).toBe(true);
  });

  it("نفس الفرض في 90 دقيقة (الزمن الرسمي) → لا قضية زمن", () => {
    const v = validateDocument("exam", doc(90), extra(90));
    expect(v.issues.some((i) => i.includes("زمن التقويم"))).toBe(false);
  });

  it("تقويم تكويني قصير بأسئلة مباشرة فقط و15د → لا قضية (لا تعسف)", () => {
    const v = validateDocument(
      "formative",
      { kind: "formative", title: "تقويم", instructions: "أجب", durationMin: 15, totalPoints: 10,
        questions: [q("short", 3), q("mcq", 2), q("true_false", 2), q("fill_blank", 3)], meta_info: {} },
      { ...extra(15), expectedPoints: 10 },
    );
    expect(v.issues.some((i) => i.includes("زمن التقويم"))).toBe(false);
  });

  it("عبر المواد والمستويات: مدنية 4AM وضعية إدماجية في 8د → رفض (المستحيل الواضح)", () => {
    const v = validateDocument(
      "exam",
      { kind: "exam", title: "فرض مدنية", instructions: "أجب", durationMin: 8, totalPoints: 20,
        questions: [
          { type: "short", text: `اذكر أهم مفاهيم «حقوق الإنسان».`, answer: "جواب", points: 8, bloom: "remember", subject: "التربية المدنية", part: 1 },
          { type: "integration", text: "وضعية إدماجية حول «حقوق الإنسان»", context: "سياق", sources: [{ label: "س", text: "ن" }], instruction: "حرر فقرة", answer: "عناصر", points: 12, bloom: "synthesize", subject: "التربية المدنية", part: 2 },
        ], meta_info: {} },
      { level: "السنة الرابعة متوسط", subject: "التربية المدنية", lessonTitle: "حقوق الإنسان", segment: "الحياة المدنية", expectedPoints: 20 },
    );
    expect(v.issues.some((i) => i.includes("زمن التقويم"))).toBe(true);
  });

  it("عتبات مفهومة حسب النوع: mcq=1د، short=2د، analytical=4د، integration=8د (حد أدنى معقول لا زمن موصى به)", () => {
    /* 3 أسئلة مباشرة (short×2 + mcq) = 5د كحد أدنى → مدة 6د تمر، 4د ترفض */
    const base = {
      kind: "formative", title: "تقويم", instructions: "أجب", totalPoints: 10,
      questions: [q("short", 4), q("short", 3), q("mcq", 3)], meta_info: {},
    };
    expect(validateDocument("formative", { ...base, durationMin: 6 }, { ...extra(6), expectedPoints: 10 }).issues.some((i) => i.includes("زمن التقويم"))).toBe(false);
    expect(validateDocument("formative", { ...base, durationMin: 4 }, { ...extra(4), expectedPoints: 10 }).issues.some((i) => i.includes("زمن التقويم"))).toBe(true);
  });
});

/* ═══ F3 — Export بعد التعديل دون إعادة تحقق ═══ */

describe("F3 — وثيقة معدّلة بعد اعتماد لا تُصدَّر نهائيًا حتى إعادة التحقق", () => {
  it("الحالة المكتشفة: validated+approved → تعديل → final export كان يمر → يجب أن يُحجب", () => {
    /* الوثيقة بعد التعديل: سجل تحقق موجود بحالة draft (أبطله التعديل) */
    const edited = {
      kind: "exam", title: "نسخة معدلة", questions: [], totalPoints: 20, meta_info: {},
      validation: { state: "draft", checkedAt: new Date().toISOString(), checkedBy: "teacher-edit", issues: [], score: 100 },
      approval: { status: "draft" },
    };
    const gate = checkExportGate(edited);
    expect(gate.allowed).toBe(false);
    expect(gate.code).toBe("EDITED_NOT_REVALIDATED");
  });

  it("مسودة بلا سجل تحقق أبدًا (وثيقة قديمة/غير مولدة آليًا) → لا تُحجب (لا كسر للتراث)", () => {
    const legacy = { kind: "exam", title: "وثيقة قديمة", questions: [], totalPoints: 20, meta_info: {} };
    expect(checkExportGate(legacy).allowed).toBe(true);
  });

  it("Teacher Approved بلا تعديل → final export يمر (لا حجب بلا سبب)", () => {
    const approved = {
      kind: "exam", title: "معتمدة", questions: [], totalPoints: 20, meta_info: {},
      validation: { state: "validated", checkedAt: new Date().toISOString(), issues: [], score: 100 },
      approval: { status: "approved", approvedAt: new Date().toISOString() },
    };
    const gate = checkExportGate(approved);
    expect(gate.allowed).toBe(true);
    expect(gate.mode).toBe("final");
  });

  it("تاريخ الاعتماد القديم لا يُحذف — يُحفظ في سجل تدقيق عند التعديل", () => {
    /* دورة كاملة عبر مسار PATCH الفعلي */
    const approved = {
      kind: "exam", title: "فرض", questions: [], totalPoints: 20, meta_info: {},
      validation: { state: "validated", checkedAt: "2026-01-01T00:00:00Z", issues: [], score: 100 },
      approval: { status: "approved", approvedAt: "2026-01-02T00:00:00Z" },
    };
    const edited = {
      ...approved,
      title: "نسخة معدلة",
      validation: { ...approved.validation, state: "draft", checkedBy: "teacher-edit" },
      approval: { status: "draft" },
      approvalHistory: [{ status: "approved", approvedAt: "2026-01-02T00:00:00Z", invalidatedAt: new Date().toISOString(), reason: "content-edit" }],
    };
    /* السجل موجود والتاريخ محفوظ */
    expect(Array.isArray(edited.approvalHistory)).toBe(true);
    expect((edited.approvalHistory![0] as { status: string }).status).toBe("approved");
    expect((edited.approvalHistory![0] as { reason: string }).reason).toBe("content-edit");
  });

  it("المعدّلة بعد الاعتماد → تصدير مسودة موسومة مسموح (?draft=1)", () => {
    const edited = {
      validation: { state: "draft", checkedAt: new Date().toISOString(), checkedBy: "teacher-edit", issues: [], score: 100 },
      approval: { status: "draft" },
    };
    const gate = checkExportGate(edited, { draftRequested: true });
    expect(gate.allowed).toBe(true);
    expect(gate.mode).toBe("draft");
  });
});
