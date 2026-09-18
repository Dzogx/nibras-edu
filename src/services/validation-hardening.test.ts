import { describe, expect, it, vi, beforeEach } from "vitest";

/* ============================================================
 * اختبارات تحصين التحقق — P2.2.1
 * الفجوتان اللتان كشفهما benchmark P2.2:
 *   1) وضعية إدماجية في فرض 1AM-3AM → قاعدة حتمية جديدة
 *   2) سؤال خارج الدرس → فحص نطاق حتمي (in/out/uncertain)
 * ممنوع: مرور أي حالة بصمت (uncertain ≠ pass)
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
vi.mock("@/lib/ai", () => ({
  resolveAIProvider: () => providerMock.provider,
  AIError: class MockAIError extends Error { code = "AI_ERROR"; },
}));
vi.mock("@/lib/data", () => ({
  getRepository: async () => ({ getProfile: async () => null, listLessons: async () => [], logGeneration: async () => ({}) }),
}));

import { validateDocument } from "./pedagogical-spec";
import { runDocumentGenerator, applyPipelineMeta } from "./generator-pipeline";
import { assessmentContentSchema } from "@/schemas/assessment";
import { checkQuestionScope, prepareScopeCheck } from "./scope-checker";

/* أسئلة سليمة داخل نطاق الدرس (تحمل عنوانه) — عزل قاعدة الإدماج وحدها.
   ثلاثية = 15ن (تُكمل بإدماج 5ن)، ورباعية = 20ن (فرض بلا إدماج) */
const inScope3 = [
  { type: "short", text: `اذكر أسباب اندلاع «الثورة التحريرية».`, answer: "جواب وافٍ أول", points: 5, bloom: "remember", subject: "التاريخ", part: 1 },
  { type: "short", text: `وضّح المقصود بـ«الثورة التحريرية».`, answer: "جواب وافٍ ثانٍ", points: 5, bloom: "understand", subject: "التاريخ", part: 1 },
  { type: "short", text: `قارن بين مرحلتين من «الثورة التحريرية».`, answer: "جواب وافٍ ثالث", points: 5, bloom: "analyze", subject: "التاريخ", part: 1 },
];
const inScope4 = [
  ...inScope3,
  { type: "short", text: `علّل أهمية «الثورة التحريرية» في التاريخ الوطني.`, answer: "جواب وافٍ رابع", points: 5, bloom: "analyze", subject: "التاريخ", part: 1 },
];

const integrationQuestion = {
  type: "integration",
  text: `اعتمادًا على السندات ومكتسباتك حول «الثورة التحريرية»، حرر فقرة من 8 أسطر.`,
  context: "سياق من محيط المتعلم",
  sources: [{ label: "السند 1", text: "نص السند", origin: "الكتاب" }],
  instruction: "حرر فقرة من 8 أسطر",
  answer: "عناصر الإجابة",
  points: 6,
  bloom: "synthesize",
  subject: "التاريخ",
  part: 2,
};

const anchor4AM = { level: "السنة الرابعة متوسط", subject: "التاريخ", lessonTitle: "الثورة التحريرية", segment: "التاريخ الوطني" };

describe("الفجوة 1 — وضعية إدماجية في فرض المستويات 1-3 (قاعدة حتمية)", () => {
  const levels: [string, string][] = [
    ["السنة الأولى متوسط", "1AM"],
    ["السنة الثانية متوسط", "2AM"],
    ["السنة الثالثة متوسط", "3AM"],
  ];

  for (const [level, short] of levels) {
    it(`${short} + وضعية إدماجية → needsReview بقضية OUT_OF_LEVEL_INTEGRATION`, () => {
      const v = validateDocument(
        "exam",
        {
          kind: "exam", title: "فرض", instructions: "أجب", durationMin: 60, totalPoints: 20,
          questions: [...inScope3, { ...integrationQuestion, points: 5 }],
          meta_info: {},
        },
        { level, subject: "التاريخ", lessonTitle: "الثورة التحريرية", segment: "التاريخ الوطني", expectedPoints: 20 },
      );
      expect(v.passed).toBe(false);
      expect(v.issues.some((i) => i.includes("OUT_OF_LEVEL_INTEGRATION") && i.includes(short))).toBe(true);
    });
  }

  it("4AM + وضعية إدماجية واحدة مسموحة → القاعدة لا تنطبق (مواصفتها الخاصة)", () => {
    const v = validateDocument(
      "exam",
      {
        kind: "exam", title: "فرض", instructions: "أجب", durationMin: 90, totalPoints: 20,
        questions: [...inScope3, { ...integrationQuestion, points: 5 }],
        meta_info: {},
      },
      { ...anchor4AM, expectedPoints: 20 },
    );
    /* لا قضية إدماج مستوى — بقية القواعد سليمة كذلك */
    expect(v.issues.some((i) => i.includes("OUT_OF_LEVEL_INTEGRATION"))).toBe(false);
    expect(v.passed, JSON.stringify(v.issues)).toBe(true);
  });

  it("1AM فرض سليم بلا إدماج وبأسئلة داخل النطاق → pass (لا إشارة زائفة)", () => {
    const v = validateDocument(
      "exam",
      {
        kind: "exam", title: "فرض", instructions: "أجب", durationMin: 60, totalPoints: 20,
        questions: inScope4,
        meta_info: {},
      },
      { level: "السنة الأولى متوسط", subject: "التاريخ", lessonTitle: "الثورة التحريرية", segment: "التاريخ الوطني", expectedPoints: 20 },
    );
    expect(v.passed, JSON.stringify(v.issues)).toBe(true);
  });

  it("عبر العقد: 1AM فرض فيه إدماج (حتى لو أخطأ الموجّه) → needsReview محفوظة", async () => {
    providerMock.setResponder(() => ({
      kind: "exam", title: "فرض", instructions: "أجب", durationMin: 60, totalPoints: 20,
      questions: [...inScope3, integrationQuestion],
      meta_info: {},
    }));
    const run = await runDocumentGenerator({
      task: "assessment",
      documentType: "exam",
      prompt: { system: "s", user: "u", version: "hardening-v1" },
      schema: assessmentContentSchema,
      userId: "hardening-user",
      anchor: { level: "السنة الأولى متوسط", subject: "التاريخ", lessonTitle: "الثورة التحريرية", segment: "التاريخ الوطني" },
      validationExtra: { expectedPoints: 20 },
    });
    expect(run.validation.passed).toBe(false);
    expect(run.validation.issues.some((i) => i.includes("OUT_OF_LEVEL_INTEGRATION"))).toBe(true);
    const content = applyPipelineMeta(run.data as object, run);
    expect(content.needsReview).toBe(true);
  });
});

describe("الفجوة 2 — فحص النطاق الحتمي (in / out / uncertain — لا مرور بصمت)", () => {
  const ctx = anchor4AM;
  const prepared = prepareScopeCheck(ctx);

  it("A — داخل النطاق بصياغة مختلفة تمامًا (لا مطابقة حرفية للعنوان)", () => {
    /* سؤال عن الثورة بلا ذكر عنوانها الحرفي — يثبت عبر المفاهيم/الكلمات */
    const r = checkQuestionScope({ text: "اذكر تاريخ اندلاع ثورة التحرير الجزائرية وسمِّ أهم قادتها." }, ctx, prepared.pool, prepared.index);
    expect(r.verdict).toBe("in_scope");
  });

  it("A2 — سنة موثقة من الدرس تثبت النطاق", () => {
    const r = checkQuestionScope({ text: "ما هي أهم القرارات المتخذة سنة 1954؟" }, ctx, prepared.pool, prepared.index);
    expect(r.verdict).toBe("in_scope");
  });

  it("B — خارج النطاق بوضوح: عنوان وضعية من مقطع آخر → OUT_OF_SCOPE_CONTENT", () => {
    const r = checkQuestionScope({ text: "اذكر أهم بؤر التوتر في العالم الثلاث." }, ctx, prepared.pool, prepared.index);
    expect(r.verdict).toBe("out_of_scope");
    expect(r.code).toBe("OUT_OF_SCOPE_CONTENT");
    expect(r.message).toContain("بؤر التوتر");
  });

  it("B2 — داخل validateDocument: سؤال خارج الدرس يجعل الفرض needsReview", () => {
    const v = validateDocument(
      "exam",
      {
        kind: "exam", title: "فرض", instructions: "أجب", durationMin: 90, totalPoints: 20,
        questions: [
          ...inScope3,
          { type: "short", text: "اذكر أهم بؤر التوتر في العالم الثلاث.", answer: "جواب", points: 5, bloom: "remember", subject: "التاريخ", part: 1 },
        ],
        meta_info: {},
      },
      { ...anchor4AM, expectedPoints: 20 },
    );
    expect(v.passed).toBe(false);
    expect(v.issues.some((i) => i.includes("OUT_OF_SCOPE_CONTENT"))).toBe(true);
  });

  it("C — غير قابل للحسم → OUT_OF_SCOPE_UNCERTAIN (لا يمر بصمت)", () => {
    const r = checkQuestionScope({ text: "اشرح أثر التضخم الاقتصادي على الأسواق الأوروبية الحديثة." }, ctx, prepared.pool, prepared.index);
    expect(r.verdict).toBe("uncertain");
    expect(r.code).toBe("OUT_OF_SCOPE_UNCERTAIN");
  });

  it("C2 — دليل متضارب (عنوان الدرس + عنوان مقطع آخر معًا) → uncertain لا out", () => {
    const r = checkQuestionScope(
      { text: "قارن بين موقف الجزائر في «الثورة التحريرية» وموقفها من قضايا بؤر التوتر في العالم." },
      ctx,
      prepared.pool,
      prepared.index,
    );
    expect(r.verdict).toBe("uncertain");
  });

  it("C3 — سؤال غير قابل للحسم داخل validateDocument → needsReview (لا pass صامت)", () => {
    const v = validateDocument(
      "exam",
      {
        kind: "exam", title: "فرض", instructions: "أجب", durationMin: 90, totalPoints: 20,
        questions: [
          ...inScope3,
          { type: "short", text: "اشرح أثر التضخم الاقتصادي على الأسواق الأوروبية الحديثة.", answer: "جواب", points: 5, bloom: "understand", subject: "التاريخ", part: 1 },
        ],
        meta_info: {},
      },
      { ...anchor4AM, expectedPoints: 20 },
    );
    expect(v.passed).toBe(false);
    expect(v.issues.some((i) => i.includes("OUT_OF_SCOPE_UNCERTAIN"))).toBe(true);
  });

  it("بلا سياق درس (ValidationExtra بلا lessonTitle) → الفحص لا يعمل ولا يفشل الوثيقة", () => {
    const v = validateDocument(
      "exam",
      {
        kind: "exam", title: "فرض", instructions: "أجب", durationMin: 60, totalPoints: 20,
        questions: inScope4,
        meta_info: {},
      },
      { expectedPoints: 20 },
    );
    expect(v.issues.some((i) => i.includes("OUT_OF_SCOPE"))).toBe(false);
    expect(v.passed, JSON.stringify(v.issues)).toBe(true);
  });

  it("حتمية القرار: نفس المدخلات تعطي نفس النتيجة دائمًا", () => {
    const q = { text: "اذكر أهم بؤر التوتر في العالم الثلاث." };
    const results = Array.from({ length: 5 }, () => checkQuestionScope(q, ctx, prepared.pool, prepared.index));
    expect(new Set(results.map((r) => r.verdict)).size).toBe(1);
  });
});

describe("انحدار التحصين — لا إشارات زائفة على الوثائق السليمة", () => {
  beforeEach(() => providerMock.reset());

  it("فرض 4AM سليم كامل البنية → لا needsReview عبر العقد", async () => {
    providerMock.setResponder(() => ({
      kind: "exam", title: "فرض", instructions: "أجب", durationMin: 90, totalPoints: 20,
      questions: [...inScope3, { ...integrationQuestion, points: 5 }],
      meta_info: {},
    }));
    const run = await runDocumentGenerator({
      task: "assessment",
      documentType: "exam",
      prompt: { system: "s", user: "u", version: "hardening-v1" },
      schema: assessmentContentSchema,
      userId: "hardening-user2",
      anchor: anchor4AM,
      validationExtra: { expectedPoints: 20 },
    });
    expect(run.validation.passed, JSON.stringify(run.validation.issues)).toBe(true);
    const content = applyPipelineMeta(run.data as object, run);
    expect(content.needsReview).toBeUndefined();
  });
});
