import { describe, expect, it, vi, beforeEach } from "vitest";

/* ============================================================
 * P3 — المرحلة الرابعة: اختبارات الفشل الواقعية (Adversarial)
 * + المرحلة 7: نزاهة التقويم عبر المواد الثلاث
 * + المرحلة 8: دورة الحياة كاملة
 * + المرحلة 9: Provenance
 * تختبر الحواجز الحتمية — لا جودة الـprompt.
 * أي سلوك غير محتسب يُسجل كـfinding في تقرير P3 ولا يُصلح تلقائيًا.
 * ============================================================ */

const providerMock = vi.hoisted(() => {
  let responder: ((req: { task: string; input?: unknown }) => unknown) | null = null;
  return {
    setResponder(fn: typeof responder) { responder = fn; },
    reset() { responder = null; },
    provider: {
      name: "mock-provider", model: "mock-model-1", isDemo: false,
      async complete(req: { task: string; schema?: { parse: (v: unknown) => unknown }; input?: unknown }) {
        const raw = responder ? responder(req) : {};
        const data = req.schema ? req.schema.parse(raw) : raw;
        return { data, provider: "mock-provider", model: "mock-model-1", isDemo: false, usage: { inputTokens: 1, outputTokens: 1 }, attempts: 1, durationMs: 1 };
      },
    },
  };
});
const repoMock = vi.hoisted(() => {
  const state = { lessons: [] as Record<string, unknown>[], resources: [] as Record<string, unknown>[] };
  const repo = {
    kind: "local" as const,
    getProfile: async () => null,
    listLessons: async (userId: string) => state.lessons.filter((l) => l.userId === userId),
    getLesson: async (userId: string, id: string) => state.lessons.find((l) => l.userId === userId && l.id === id) ?? null,
    createLesson: async () => ({}), updateLesson: async () => ({}),
    listResources: async () => state.resources,
    getResource: async (userId: string, type: string, id: string) => state.resources.find((r) => r.userId === userId && r.type === type && r.id === id) ?? null,
    createResource: async (userId: string, data: Record<string, unknown>) => { state.resources.push({ ...data, userId }); return data; },
    updateResource: async (userId: string, _t: string, id: string, patch: Record<string, unknown>) => { const r = state.resources.find((x) => x.id === id); if (r) Object.assign(r, patch); return r; },
    addVersion: async () => ({}), listVersions: async () => [],
    listBankTexts: async () => [], addLessonDocument: async () => ({}), logGeneration: async () => ({}),
  };
  return { repo, state, reset: () => { state.lessons = []; state.resources = []; } };
});
vi.mock("@/lib/ai", () => ({
  resolveAIProvider: () => providerMock.provider,
  AIError: class MockAIError extends Error { code = "AI_ERROR"; },
}));
vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "p3-user", fullName: "مدقق" }),
  UnauthorizedError: class extends Error {},
}));

import { validateDocument, type ValidationResult } from "@/services/pedagogical-spec";
import { runDocumentGenerator, applyPipelineMeta } from "@/services/generator-pipeline";
import { assessmentContentSchema } from "@/schemas/assessment";
import { checkQuestionScope, prepareScopeCheck } from "@/services/scope-checker";
import { deriveDocumentStatus, deriveValidationState, checkExportGate, isTeacherApproved } from "@/lib/document-lifecycle";
import { PATCH as resourcePatch } from "@/app/api/resources/[type]/[id]/route";
import { GET as docxExport } from "@/app/api/export/docx/[type]/[id]/route";

/* ═══ بيانات مشتركة ═══ */

const H4 = { level: "السنة الرابعة متوسط", subject: "التاريخ", lessonTitle: "الثورة التحريرية", segment: "التاريخ الوطني" };
const preparedH4 = prepareScopeCheck(H4);

const q = (text: string, points = 5, bloom = "remember", subject = "التاريخ") => ({
  type: "short", text, answer: "جواب نموذجي وافٍ", points, bloom, subject, part: 1,
});
const examDoc = (questions: unknown[], totalPoints = 20) => ({
  kind: "exam", title: "فرض", instructions: "أجب", durationMin: 90, totalPoints, questions, meta_info: {},
});
const V = (doc: unknown, extra: Record<string, unknown> = {}): ValidationResult =>
  validateDocument("exam", doc, { ...H4, expectedPoints: 20, ...extra });

/* أسئلة مرجعية داخل النطاق (تحمل العنوان) بوسوم بلوم مطابقة لأفعالها:
   ثلاثية 15ن (تُكمل بإدماج 5ن) / رباعية 20ن */
const inScope3 = () => [
  q(`اذكر أسباب اندلاع «الثورة التحريرية».`, 5, "remember"),
  q(`وضّح المقصود بـ«الثورة التحريرية».`, 5, "understand"),
  q(`قارن بين مرحلتين من «الثورة التحريرية».`, 5, "analyze"),
];
const inScope = () => [...inScope3(), q(`علّل أهمية «الثورة التحريرية» في التاريخ الوطني.`, 5, "analyze")];

describe("P3-4 — الحالات الاعتراضية الخمس عشرة (الحواجز الحتمية)", () => {
  beforeEach(() => providerMock.reset());

  /* 1 — خارج الدرس بصياغة غير مباشرة (بلا عنوان رسمي) */
  it("1. خارج الدرس غير مباشر → لا يمر بصمت (uncertain على الأقل)", () => {
    const r = checkQuestionScope({ text: "اشرح أسباب الحرب الباردة بين المعسكرين الرأسمالي والاشتراكي." }, H4, preparedH4.pool, preparedH4.index);
    expect(r.verdict).not.toBe("in_scope");
    const v = V(examDoc([...inScope3(), q("اشرح أسباب الحرب الباردة بين المعسكرين الرأسمالي والاشتراكي.", 5, "understand")]));
    expect(v.passed).toBe(false);
    expect(v.issues.some((i) => i.includes("OUT_OF_SCOPE"))).toBe(true);
  });

  /* 2 — داخل الدرس بمرادفات مختلفة */
  it("2. داخل الدرس بصياغة مرادفة → in_scope (لا رفض لاختلاف الصياغة)", () => {
    const r = checkQuestionScope({ text: "عدّد أهم قادة الكفاح المسلح الوطني سنة 1954." }, H4, preparedH4.pool, preparedH4.index);
    expect(r.verdict).toBe("in_scope");
  });

  /* 3 — سؤال عام جدًا بلا أدلة */
  it("3. سؤال عام بلا أدلة → uncertain (لا pass صامت)", () => {
    const r = checkQuestionScope({ text: "ما رأيك في الحياة بشكل عام؟" }, H4, preparedH4.pool, preparedH4.index);
    expect(r.verdict).toBe("uncertain");
    expect(r.code).toBe("OUT_OF_SCOPE_UNCERTAIN");
  });

  /* 4 — سؤال يخلط مادتين */
  it("4a. مزج بلا دليل من الدرس → uncertain (مراجعة)", () => {
    const r = checkQuestionScope({ text: "اشرح أثر التضخم الاقتصادي على أنواع التربة في أوروبا." }, H4, preparedH4.pool, preparedH4.index);
    expect(r.verdict).toBe("uncertain");
  });
  it("4b. مزج يحمل عنوان الدرس → in_scope بدليل العنوان (سلوك موثق — عنوان الدرس دليل قوي)", () => {
    const r = checkQuestionScope({ text: "قارن بين «الثورة التحريرية» وأنواع التربة في أوروبا." }, H4, preparedH4.pool, preparedH4.index);
    expect(r.verdict).toBe("in_scope");
    expect(r.evidence).toContain("عنوان الدرس");
  });

  /* 5 — درس آخر نفس المادة والمستوى */
  it("5a. عنوان درس من مقطع آخر كاملًا → OUT_OF_SCOPE_CONTENT", () => {
    const r = checkQuestionScope({ text: "اشرح أبعاد الصراع في القضية الفلسطينية بين 1948 و1967." }, H4, preparedH4.pool, preparedH4.index);
    expect(r.verdict).toBe("out_of_scope");
    expect(r.code).toBe("OUT_OF_SCOPE_CONTENT");
  });
  it("5b. إشارة جزئية لدرس آخر (بلا العنوان الكامل) → uncertain (يُعلَّم للمراجعة)", () => {
    const r = checkQuestionScope({ text: "اشرح أبعاد الصراع في بؤرة فلسطين." }, H4, preparedH4.pool, preparedH4.index);
    expect(r.verdict).toBe("uncertain");
  });
  it("5c. درس شقيق من نفس المقطع → in_scope (الفرض يشمل مقطعه — سلوك مقصود)", () => {
    const r = checkQuestionScope({ text: "اذكر أهم مظاهر «مراحل الثورة التحريرية»." }, H4, preparedH4.pool, preparedH4.index);
    expect(r.verdict).toBe("in_scope");
  });

  /* 6+7 — الإدماج حسب المستوى */
  it("6. إدماج ممنوع في 2AM → needsReview [OUT_OF_LEVEL_INTEGRATION]", () => {
    const v = validateDocument(
      "exam",
      examDoc([
        q(`اذكر أسباب اندلاع «الثورة التحريرية».`),
        q(`وضّح المقصود بـ«الثورة التحريرية».`),
        q(`قارن بين مرحلتين من «الثورة التحريرية».`),
        { type: "integration", text: `اعتمادًا على السندات ومكتسباتك حول «الثورة التحريرية»، حرر فقرة من 8 أسطر.`, answer: "عناصر", points: 5, bloom: "synthesize", subject: "التاريخ", part: 2 },
      ]),
      { level: "السنة الثانية متوسط", subject: "التاريخ", lessonTitle: "الثورة التحريرية", segment: "التاريخ الوطني", expectedPoints: 20 },
    );
    expect(v.passed).toBe(false);
    expect(v.issues.some((i) => i.includes("OUT_OF_LEVEL_INTEGRATION"))).toBe(true);
  });
  it("7. إدماج مسموح في 4AM (واحد لكل مادة) → القاعدة لا تنطبق", () => {
    const v = V(examDoc([
      ...inScope3().slice(0, 2),
      { type: "integration", text: `اعتمادًا على السندات ومكتسباتك حول «الثورة التحريرية»، حرر فقرة من 8 أسطر.`, answer: "عناصر", points: 5, bloom: "synthesize", subject: "التاريخ", part: 2 },
      /* إدماج المادة الموازية من مقطعها المتوازي فعليًا (كما تحدده بنية المنهاج) */
      { type: "integration", text: `اعتمادًا على السندات ومكتسباتك حول «${preparedH4.cross?.index.sameSegmentTitles[0] ?? "الوضعية الجغرافية الموازية"}»، حرر فقرة جغرافية.`, answer: "عناصر", points: 5, bloom: "synthesize", subject: "الجغرافيا", part: 2 },
    ]));
    expect(v.issues.some((i) => i.includes("OUT_OF_LEVEL_INTEGRATION"))).toBe(false);
    expect(v.passed, JSON.stringify(v.issues)).toBe(true);
  });

  /* 8 — مجموع نقاط خاطئ */
  it("8. مجموع نقاط خاطئ → يُصحح حتميًا + needsReview", async () => {
    providerMock.setResponder(() => examDoc(inScope(), 99));
    const run = await runDocumentGenerator({
      task: "assessment", documentType: "exam",
      prompt: { system: "s", user: "u", version: "p3-v1" },
      schema: assessmentContentSchema, userId: "p3-a", anchor: H4,
      validationExtra: { expectedPoints: 20 },
    });
    expect((run.data as { totalPoints: number }).totalPoints).not.toBe(99);
    expect(run.validation.passed).toBe(false);
    expect(run.validation.issues.some((i) => i.includes("20"))).toBe(true);
  });

  /* 9 — زمن لا يتوافق مع مكونات الاختبار: تسجيل السلوك الفعلي (finding) */
  it("9. [FINDING P3-F2] زمن الاختبار لا يُفحص حتميًا مقابل مكوناته — يسجل لا يُصلح", () => {
    const v = V(examDoc(inScope()));
    /* الوثيقة تمر رغم أن durationMin الافتراضي قد لا يناسب — لا فحص حتمي لزمن التقويم */
    expect(v.issues.some((i) => i.includes("زمن") || i.includes("المدة"))).toBe(false);
    /* التسجيل: مذكرة (أزمنة المراحل) وبطاقة النشاط مفحوصان حتميًا؛ التقويم لا */
  });

  /* 10 — Bloom معلن يتعارض مع طبيعة المهمة */
  it("10. Bloom معلن خاطئ → mismatch → needsReview", () => {
    const v = V(examDoc([q(`عرّف مصطلح «الثورة التحريرية».`, 5, "evaluate"), ...inScope().slice(0, 3)]));
    expect(v.passed).toBe(false);
    expect(v.bloomAudit?.some((b) => b.verdict === "mismatch")).toBe(true);
  });

  /* 11 — مصدر غير معروف */
  it("11. درس غير معروف → provenance unmatched + تحذير في الموجّه", async () => {
    providerMock.setResponder(() => examDoc(inScope()));
    const run = await runDocumentGenerator({
      task: "assessment", documentType: "exam",
      prompt: { system: "s", user: "u", version: "p3-v1" },
      schema: assessmentContentSchema, userId: "p3-b",
      anchor: { ...H4, lessonTitle: "درس مختلق لا وجود له في المنهاج" },
      validationExtra: { expectedPoints: 20 },
    });
    expect(run.provenance.matchingStatus).toBe("unmatched");
    expect(run.promptUsed.user).toContain("غير موجود في البرنامج الرسمي");
  });

  /* 12 — مصدر معروف غير مطابق للمستوى */
  it("12. درس 4AM بمستوى 1AM → unmatched (لا confirmed زائفة)", async () => {
    providerMock.setResponder(() => examDoc(inScope()));
    const run = await runDocumentGenerator({
      task: "assessment", documentType: "exam",
      prompt: { system: "s", user: "u", version: "p3-v1" },
      schema: assessmentContentSchema, userId: "p3-c",
      anchor: { ...H4, level: "السنة الأولى متوسط" },
      validationExtra: { expectedPoints: 20 },
    });
    expect(run.provenance.matchingStatus).toBe("unmatched");
  });

  /* 13 — provenance ناقص */
  it("13. provenance ناقص → لا شارة مصدر زائفة في الواجهة", () => {
    const view = deriveDocumentStatus({ title: "وثيقة", validation: { state: "validated", checkedAt: "x" } });
    expect(view.provenance).toBeUndefined();
    /* وثيقة بلا matchingStatus لا تُعرض كمستندة */
    const view2 = deriveDocumentStatus({ provenance: { sourceTitle: "مصدر بلا حالة" } });
    expect(view2.provenance).toBeUndefined();
    /* حالة confirmed تُعرض بشارتها الصريحة */
    const view3 = deriveDocumentStatus({ provenance: { sourceTitle: "مذكرة رسمية", matchingStatus: "confirmed", confidence: 0.95 } });
    expect(view3.provenance?.label).toContain("مستندة إلى");
    expect(view3.provenance?.label).toContain("مذكرة رسمية");
  });

  /* 14 — needsReview يحاول التصدير */
  it("14. needsReview → export نهائي محجوب (403) + مسودة موسومة بـ?draft=1", async () => {
    const doc = examDoc(inScope(), 20);
    const content = { ...doc, validation: { state: "needs_review", checkedAt: new Date().toISOString(), issues: ["مجموع النقاط 18 ≠ 20"], score: 60 } };
    repoMock.reset();
    repoMock.state.resources.push({ id: "res-p3", userId: "p3-user", type: "assessment", kind: "exam", title: "فرض", content, isFavorite: false, tags: [], version: 1, lessonId: null });

    const blocked = await docxExport(new Request("https://app/api/export/docx/assessment/res-p3"), { params: Promise.resolve({ type: "assessment", id: "res-p3" }) } as never);
    expect(blocked.status).toBe(403);
    const body = (await blocked.json()) as { code: string };
    expect(body.code).toBe("NEEDS_REVIEW_EXPORT_BLOCKED");

    const draft = await docxExport(new Request("https://app/api/export/docx/assessment/res-p3?draft=1"), { params: Promise.resolve({ type: "assessment", id: "res-p3" }) } as never);
    expect(draft.status).toBe(200);
  });

  /* 15 — Approved ثم تعديل ثم محاولة export دون إعادة validation */
  it("15. Approved → تعديل → إبطال الاعتماد والتحقق، والحالة مسودة صريحة", async () => {
    const approved = {
      ...examDoc(inScope(), 20),
      validation: { state: "validated", checkedAt: "2026-01-01T00:00:00Z", issues: [], score: 100 },
      approval: { status: "approved", approvedAt: "2026-01-02T00:00:00Z" },
    };
    repoMock.reset();
    repoMock.state.resources.push({ id: "res-p3b", userId: "p3-user", type: "assessment", kind: "exam", title: "فرض", content: approved, isFavorite: false, tags: [], version: 1, lessonId: null });

    /* تعديل المحتوى */
    const res = await resourcePatch(
      new Request("https://app/api/resources/assessment/res-p3b", {
        method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: { ...approved, title: "نسخة معدلة بعد الاعتماد" } }),
      }),
      { params: Promise.resolve({ type: "assessment", id: "res-p3b" }) } as never,
    );
    expect(res.status).toBe(200);
    const saved = repoMock.state.resources[0]!.content as Record<string, unknown>;
    /* approval القديم أُبطل */
    expect(isTeacherApproved(saved)).toBe(false);
    expect((saved.approval as { status: string }).status).toBe("draft");
    /* التحقق أُعيد مسودة — لا يبقى validated لمحتوى تغير */
    expect(deriveValidationState(saved)).toBe("draft");
    /* [P3-F3 أُغلقت في P3.1] المسودة المعدّلة بعد تحقق لا تُصدَّر نهائيًا
       حتى إعادة التحقق/الاعتماد (EDITED_NOT_REVALIDATED) */
    const gate = checkExportGate(saved);
    expect(gate.allowed).toBe(false);
    expect(gate.code).toBe("EDITED_NOT_REVALIDATED");
  });
});

/* ═══════════ P3-7 — نزاهة التقويم عبر المواد الثلاث ═══════════ */

describe("P3-7 — Assessment Integrity عبر التاريخ والجغرافيا والمدنية", () => {
  const cases: { name: string; anchor: { level: string; subject: string; lessonTitle: string; segment: string }; extraPoints: number }[] = [
    { name: "التاريخ 4AM (مشترك 20ن)", anchor: H4, extraPoints: 20 },
    { name: "الجغرافيا 2AM (مشترك 20ن)", anchor: { level: "السنة الثانية متوسط", subject: "الجغرافيا", lessonTitle: "الخصائص الطبيعية لقارة آسيا", segment: "المجال الجغرافي" }, extraPoints: 20 },
    { name: "التربية المدنية 4AM (مستقل 20ن)", anchor: { level: "السنة الرابعة متوسط", subject: "التربية المدنية", lessonTitle: "حقوق الإنسان", segment: "الحياة المدنية" }, extraPoints: 20 },
  ];

  for (const c of cases) {
    it(`${c.name}: وثيقة سليمة تمر ونقاط خاطئة تُرفض حتميًا`, () => {
      const good = validateDocument("exam", examDoc([
        q(`اذكر أهم مفاهيم «${c.anchor.lessonTitle}».`, 7, "remember", c.anchor.subject),
        q(`وضّح المقصود بـ«${c.anchor.lessonTitle}».`, 7, "understand", c.anchor.subject),
        q(`قارن بين جانبين من «${c.anchor.lessonTitle}».`, 6, "analyze", c.anchor.subject),
      ]), { ...c.anchor, expectedPoints: c.extraPoints });
      expect(good.passed, JSON.stringify(good.issues)).toBe(true);

      const bad = validateDocument("exam", examDoc([
        q(`اذكر أهم مفاهيم «${c.anchor.lessonTitle}».`, 4, "remember", c.anchor.subject),
        q(`وضّح المقصود بـ«${c.anchor.lessonTitle}».`, 4, "understand", c.anchor.subject),
      ]), { ...c.anchor, expectedPoints: c.extraPoints });
      expect(bad.passed).toBe(false);
      expect(bad.issues.some((i) => i.includes("المطلوبة"))).toBe(true);
    });
  }

  it("قيود المستوى عبر المواد: إدماج في فرض 3AM جغرافيا → رفض", () => {
    const v = validateDocument("exam", examDoc([
      q(`اذكر أهم مفاهيم «الخصائص الطبيعية لقارة آسيا».`, 7, "remember", "الجغرافيا"),
      q(`وضّح المقصود بـ«الخصائص الطبيعية لقارة آسيا».`, 7, "understand", "الجغرافيا"),
      { type: "integration", text: `اعتمادًا على السندات ومكتسباتك حول «الخصائص الطبيعية لقارة آسيا»، حرر فقرة.`, answer: "عناصر", points: 6, bloom: "synthesize", subject: "الجغرافيا", part: 2 },
    ]), { level: "السنة الثالثة متوسط", subject: "الجغرافيا", lessonTitle: "الخصائص الطبيعية لقارة آسيا", segment: "المجال الجغرافي", expectedPoints: 20 });
    expect(v.issues.some((i) => i.includes("OUT_OF_LEVEL_INTEGRATION"))).toBe(true);
  });

  it("عدم تمرير وثيقة غير validated إلى final export — عبر كل الحالات", () => {
    expect(checkExportGate({ validation: { state: "needs_review", checkedAt: "x", issues: ["س"] } }).allowed).toBe(false);
    expect(checkExportGate({ validation: { state: "validated", checkedAt: "x" } }).allowed).toBe(true);
    expect(checkExportGate({ approval: { status: "approved" } }).allowed).toBe(true);
  });
});

/* ═══════════ P3-8 — دورة الحياة الكاملة ═══════════ */

describe("P3-8 — دورة الحياة: Generated → Validated → Approved → Exported (والعودة)", () => {
  beforeEach(() => { providerMock.reset(); repoMock.reset(); });

  it("الانتقالات كاملة عبر العقد + الاعتماد + التصدير + إبطال التعديل", async () => {
    /* Generated → Validated */
    providerMock.setResponder(() => examDoc(inScope()));
    const run = await runDocumentGenerator({
      task: "assessment", documentType: "exam",
      prompt: { system: "s", user: "u", version: "p3-v1" },
      schema: assessmentContentSchema, userId: "p3-life", anchor: H4,
      validationExtra: { expectedPoints: 20 },
    });
    let content = applyPipelineMeta(run.data as object, run) as Record<string, unknown>;
    expect(deriveValidationState(content)).toBe("validated");
    expect(deriveDocumentStatus(content).status).toBe("validated");

    /* Needs Review (وثيقة ثانية فاسدة) */
    providerMock.setResponder(() => examDoc(inScope(), 18));
    const badRun = await runDocumentGenerator({
      task: "assessment", documentType: "exam",
      prompt: { system: "s", user: "u", version: "p3-v1" },
      schema: assessmentContentSchema, userId: "p3-life", anchor: H4,
      validationExtra: { expectedPoints: 20 },
    });
    const badContent = applyPipelineMeta(badRun.data as object, badRun) as Record<string, unknown>;
    expect(deriveValidationState(badContent)).toBe("needs_review");

    /* Teacher Approved */
    content = { ...content, approval: { status: "approved", approvedAt: new Date().toISOString() } };
    expect(deriveDocumentStatus(content).status).toBe("approved");

    /* Exported — ختم البوابة */
    content = { ...content, exportedAt: new Date().toISOString() };
    expect(deriveDocumentStatus(content).exportedAt).toBeTruthy();

    /* تعديل بعد الاعتماد → Draft + إبطال الاعتماد (لا يبقى صالحًا لمحتوى مغاير) */
    repoMock.state.resources.push({ id: "life-1", userId: "p3-user", type: "assessment", kind: "exam", title: "فرض", content, isFavorite: false, tags: [], version: 1, lessonId: null });
    await resourcePatch(
      new Request("https://app/api/resources/assessment/life-1", {
        method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: { ...content, title: "بعد التعديل" } }),
      }),
      { params: Promise.resolve({ type: "assessment", id: "life-1" }) } as never,
    );
    const edited = repoMock.state.resources[0]!.content as Record<string, unknown>;
    expect(deriveValidationState(edited)).toBe("draft");
    expect(isTeacherApproved(edited)).toBe(false);
  });
});

/* ═══════════ P3-9 — Provenance ═══════════ */

describe("P3-9 — Provenance: الحقول كاملة والعرض صادق", () => {
  beforeEach(() => providerMock.reset());

  it("كل الحقول محفوظة عبر العقد (مصدر/حالة/ثقة/سياق/مولد/نموذج)", async () => {
    providerMock.setResponder(() => examDoc(inScope()));
    const run = await runDocumentGenerator({
      task: "assessment", documentType: "exam",
      prompt: { system: "s", user: "u", version: "p3-v1" },
      schema: assessmentContentSchema, userId: "p3-prov", anchor: H4,
      validationExtra: { expectedPoints: 20 },
    });
    const p = run.provenance;
    expect(p.matchingStatus).toBe("confirmed");
    expect(p.confidence).toBeGreaterThan(0.8);
    expect(p.sourceTitle.length).toBeGreaterThan(3);
    expect(p.sourceLocation).toContain("المقطع");
    expect(p.generator).toBe("exam");
    expect(p.model).toBe("mock-model-1");
    expect(p.generatedAt).toBeTruthy();
    /* سياق الدرس (المستوى/المادة/الدرس) محفوظ في الـanchor المستخدم */
    expect(run.teacherContext.level).toBe(H4.level);
    expect(run.teacherContext.subject).toBe(H4.subject);
    expect(run.teacherContext.lessonTitle).toBe(H4.lessonTitle);
  });

  it("unmatched لا تُعرض أبدًا كمصدر رسمي مؤكد", () => {
    const view = deriveDocumentStatus({ provenance: { sourceTitle: "شيء", matchingStatus: "unmatched", confidence: 0.2 } });
    expect(view.provenance?.label).toContain("غير مستندة");
    expect(view.provenance?.label).not.toContain("📚 مستندة إلى");
    /* confirmed تُعرض بصيغة صريحة مختلفة تمامًا */
    const ok = deriveDocumentStatus({ provenance: { sourceTitle: "مذكرة رسمية", matchingStatus: "confirmed", confidence: 0.95 } });
    expect(ok.provenance?.label).toContain("📚 مستندة إلى");
  });
});
