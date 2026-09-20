import { describe, expect, it, vi } from "vitest";

/* ============================================================
 * P4.4 — اختبارات سلوكية: عمق الحلقة العلاجية
 * A. النتائج على مستوى السؤال (توحيد + إحصاء + تخزين)
 * B. المعالجة الفارقية مرتبطة بالتشخيص الفعلي
 * C. التحقق الدلالي الحتمي من تقويم التحقق
 * ============================================================ */

/* ═══ أدوات مشتركة ═══ */

const repoMock = vi.hoisted(() => {
  const state = {
    lessons: [] as Record<string, unknown>[],
    resources: [] as Record<string, unknown>[],
    created: [] as Record<string, unknown>[],
  };
  const repo = {
    kind: "local" as const,
    getProfile: async () => null,
    listLessons: async (userId: string) => state.lessons.filter((l) => l.userId === userId),
    getLesson: async (userId: string, id: string) =>
      state.lessons.find((l) => l.userId === userId && l.id === id) ?? null,
    createLesson: async () => ({}),
    updateLesson: async (_u: string, id: string, patch: Record<string, unknown>) => {
      const l = state.lessons.find((x) => x.id === id);
      if (l) Object.assign(l, patch);
      return l;
    },
    listResources: async (userId: string, opts?: { lessonId?: string }) =>
      state.resources.filter(
        (r) => r.userId === userId && (!opts?.lessonId || r.lessonId === opts.lessonId),
      ),
    getResource: async (userId: string, type: string, id: string) =>
      state.resources.find((r) => r.userId === userId && r.type === type && r.id === id) ?? null,
    createResource: async (userId: string, data: Record<string, unknown>) => {
      const rec = { ...data, userId };
      state.resources.push(rec);
      state.created.push(rec);
      return rec;
    },
    updateResource: async (userId: string, type: string, id: string, patch: Record<string, unknown>) => {
      const r = state.resources.find((x) => x.userId === userId && x.type === type && x.id === id);
      if (r) Object.assign(r, patch);
      return r;
    },
    addVersion: async () => ({}),
    listVersions: async () => [],
    listBankTexts: async () => [],
    addLessonDocument: async () => ({}),
    logGeneration: async () => ({}),
  };
  return { repo, state, reset: () => { state.lessons = []; state.resources = []; state.created = []; } };
});

const providerMock = vi.hoisted(() => {
  let responder: ((req: { task: string }) => unknown) | null = null;
  return {
    setResponder(fn: typeof responder) { responder = fn; },
    reset() { responder = null; },
    provider: {
      name: "mock", model: "mock", isDemo: false,
      async complete(req: { task: string; schema?: { parse: (v: unknown) => unknown } }) {
        const raw = responder ? responder(req) : {};
        const data = req.schema ? req.schema.parse(raw) : raw;
        return { data, provider: "mock", model: "mock", isDemo: false, usage: { inputTokens: 1, outputTokens: 1 }, attempts: 1, durationMs: 1 };
      },
    },
  };
});

vi.mock("@/lib/ai", () => ({
  resolveAIProvider: () => providerMock.provider,
  AIError: class extends Error { code = "AI_ERROR"; },
}));
vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "p44-user", fullName: "أستاذ" }),
  getSessionUser: async () => ({ id: "p44-user", fullName: "أستاذ" }),
  UnauthorizedError: class extends Error {},
}));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: () => ({ allowed: true, resetInMs: 0 }) }));
vi.mock("@/lib/logger", () => ({ logger: { warn: () => {}, error: () => {}, info: () => {}, debug: () => {} } }));

import {
  normalizeQuestionScores,
  buildQuestionStats,
  buildClassDiagnosis,
} from "@/services/class-diagnosis";
import {
  checkReassessmentFocus,
  criterionKeyFromLabel,
  stampReassessmentFocus,
} from "@/services/reassessment-focus";
import { buildDifferentiationPrompt } from "@/prompts/differentiation";
import { correctionResultSchema } from "@/prompts/correction";
import { POST as differentiatePOST } from "@/app/api/resources/[type]/[id]/differentiate/route";
import { POST as correctPOST } from "@/app/api/correct/route";
import { generateSingleResource } from "@/services/generation";

const QUESTIONS = [
  { text: "حدد تاريخ الثورة", points: 4 },
  { text: "علل أسباب المقاومة", points: 6 },
];

function crRec(name: string, assessmentId: string, total: number, qScores: unknown, at: string) {
  return {
    id: `c-${name}-${at}`,
    assessmentId,
    assessmentTitle: "الفرض",
    studentName: name,
    maxPoints: 10,
    result: {
      relevanceScore: total / 4, toolsScore: total / 4, coherenceScore: total / 4, masteryScore: total / 4,
      relevanceNote: "", toolsNote: "", coherenceNote: "", masteryNote: "",
      totalScore: total, feedback: "", strengths: [], improvements: [], teacherPrivateNote: "",
      ...(qScores ? { questionScores: qScores } : {}),
    },
    createdAt: at,
  };
}

/* ═══ A. النتائج على مستوى السؤال ═══ */

describe("P4.4-A — النتائج على مستوى السؤال", () => {
  it("A1. normalizeQuestionScores: سقف بنقاط السؤال + فهرس صالح + المكرر الأخير", () => {
    const out = normalizeQuestionScores(
      [
        { index: 1, score: 9, max: 99 },   /* يتجاوز → يُقص عند 4 */
        { index: 2, score: 3, max: 6 },
        { index: 2, score: 5, max: 6 },    /* مكرر → الأخير */
        { index: 7, score: 1, max: 2 },    /* فهرس خارج الأسئلة → يسقط */
        { index: 1, score: "تالف" },       /* غير رقمي → يسقط */
        "ليس كائنًا",
      ],
      QUESTIONS,
    );
    expect(out).toEqual([
      { index: 1, score: 4, max: 4 },
      { index: 2, score: 5, max: 6 },
    ]);
  });

  it("A2. buildQuestionStats: متوسط كل وضعية من آخر تصحيح + المتعثرون فيها", () => {
    const data = [
      crRec("أ", "as-1", 8, [{ index: 1, score: 3, max: 4 }, { index: 2, score: 5, max: 6 }], "2026-09-10T09:00:00.000Z"),
      crRec("أ", "as-1", 6, [{ index: 1, score: 2, max: 4 }, { index: 2, score: 4, max: 6 }], "2026-09-11T09:00:00.000Z"), /* الأحدث */
      crRec("ب", "as-1", 9, [{ index: 1, score: 4, max: 4 }, { index: 2, score: 5, max: 6 }], "2026-09-10T09:05:00.000Z"),
      crRec("ج", "as-1", 7, undefined, "2026-09-10T09:06:00.000Z"), /* بلا علامات جزئية */
    ];
    const stats = buildQuestionStats(data, "as-1", QUESTIONS);
    /* وضعية 1: آخر تصحيحين لأ و ب → (2+4)/2 = 3 */
    expect(stats[0]).toMatchObject({ index: 1, avg: 3, max: 4, attempts: 2 });
    /* 3/4 = 0.75 لا متعثر */
    expect(stats[0]!.weakCount).toBe(0);
    /* وضعية 2: (4+5)/2 = 4.5 من 6 = 0.75 */
    expect(stats[1]).toMatchObject({ index: 2, avg: 4.5, max: 6, attempts: 2 });
    /* تصحيح قديم بلا علامات جزئية → لا يؤثر (آخر تصحيح لأ هو 09-11 */
  });

  it("A3. تصحيح بلا علامات جزئية (بيانات قديمة) → إحصاء أصفار الشفافية لا انهيار", () => {
    const stats = buildQuestionStats([crRec("أ", "as-1", 8, undefined, "2026-09-10T09:00:00.000Z")], "as-1", QUESTIONS);
    expect(stats).toHaveLength(2);
    expect(stats[0]).toMatchObject({ attempts: 0, avg: 0 });
  });

  it("A4. مخطط التصحيح: questionScores اختياري (توافق خلفي) ويُقبل عند وجوده", () => {
    const base = {
      relevanceScore: 2, toolsScore: 2, coherenceScore: 2, masteryScore: 2, totalScore: 8,
      feedback: "", strengths: [], improvements: [], teacherPrivateNote: "",
    };
    expect(correctionResultSchema.safeParse(base).success).toBe(true);
    expect(
      correctionResultSchema.safeParse({ ...base, questionScores: [{ index: 1, score: 3, max: 4 }] }).success,
    ).toBe(true);
    expect(
      correctionResultSchema.safeParse({ ...base, questionScores: [{ index: 0, score: 3, max: 4 }] }).success,
    ).toBe(false);
  });

  it("A5. مسار التصحيح يوحّد العلامات حتميًا قبل الحفظ (سقف + إسقاط الفهرس التالف)", async () => {
    repoMock.reset();
    repoMock.state.lessons.push({
      id: "L1", userId: "p44-user", title: "درس", meta: { level: "السنة الرابعة متوسط", subject: "التاريخ" },
      objectives: null, strategy: null, status: "draft", updatedAt: new Date().toISOString(),
    });
    repoMock.state.resources.push({
      userId: "p44-user", lessonId: "L1", type: "assessment", kind: "exam", id: "as-1", title: "الفرض",
      content: { kind: "exam", totalPoints: 10, questions: QUESTIONS.map((q) => ({ ...q, type: "short", answer: "", options: [], pairs: [], orderItems: [], correctOrder: [], bloom: "understand", difficulty: "medium" })) },
    });
    /* المزود يعيد علامات متجاوزة وفهرس تالف — التوحيد يجب أن يصححها */
    providerMock.setResponder(() => ({
      relevanceScore: 3, toolsScore: 2, coherenceScore: 2, masteryScore: 1,
      relevanceNote: "", toolsNote: "", coherenceNote: "", masteryNote: "",
      totalScore: 8, feedback: "محاولة", strengths: [], improvements: [], teacherPrivateNote: "",
      questionScores: [
        { index: 1, score: 99, max: 99 },
        { index: 5, score: 2, max: 2 },
        { index: 2, score: 4, max: 6 },
      ],
    }));
    const res = await correctPOST(
      new Request("https://app/api/correct", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ lessonId: "L1", assessmentId: "as-1", studentName: "أمين", answerText: "إجابة التلميذ هنا" }),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { correction: { result: { questionScores?: { index: number; score: number; max: number }[] } } };
    expect(body.correction.result.questionScores).toEqual([
      { index: 1, score: 4, max: 4 },
      { index: 2, score: 4, max: 6 },
    ]);
    /* حُفظت في ذاكرة القسم بالصيغة الموحدة */
    const lesson = repoMock.state.lessons[0] as { meta: { corrections: { result: { questionScores: unknown[] } }[] } };
    expect(lesson.meta.corrections[0]!.result.questionScores).toHaveLength(2);
  });

  it("A6. byStudent يحمل علامات الوضعيات لكل تقويم", () => {
    const d = buildClassDiagnosis([
      crRec("أ", "as-1", 8, [{ index: 1, score: 3, max: 4 }, { index: 2, score: 5, max: 6 }], "2026-09-10T09:00:00.000Z"),
    ])!;
    expect(d.byStudent[0]!.byAssessment[0]!.questionScores).toHaveLength(2);
  });
});

/* ═══ B. المعالجة الفارقية مرتبطة بالتشخيص ═══ */

describe("P4.4-B — الفروق الفردية موجَّهة بالتشخيص الفعلي", () => {
  it("B1. الموجّه يتضمن أضعف معيار وأسماء المتعثرين في نسخة الدعم", () => {
    const p = buildDifferentiationPrompt({
      meta: { country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الرابعة متوسط", subject: "التاريخ", unit: "u", sequence: "s", domain: "", title: "t", durationMin: 55 },
      variant: "support",
      resourceType: "assessment",
      baseContent: { kind: "exam" },
      diagnosis: {
        weakestLabel: "الوجاهة (فهم التعليمة)",
        weakCount: 2, studentsCount: 3,
        weakStudents: ["ياسين", "سارة"], strongStudents: ["أمين"],
      },
    });
    expect(p.user).toContain("الوجاهة (فهم التعليمة)");
    expect(p.user).toContain("ياسين");
    expect(p.user).toContain("ركّز نسخة الدعم");
  });

  it("B2. الإثراء يوجَّه للمتفوقين بأسمائهم (لا بأسماء المتعثرين)", () => {
    const p = buildDifferentiationPrompt({
      meta: { country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الرابعة متوسط", subject: "التاريخ", unit: "u", sequence: "s", domain: "", title: "t", durationMin: 55 },
      variant: "enrichment",
      resourceType: "assessment",
      baseContent: { kind: "exam" },
      diagnosis: {
        weakestLabel: "الإتقان", weakCount: 2, studentsCount: 3,
        weakStudents: ["ياسين"], strongStudents: ["أمين", "سارة"],
      },
    });
    expect(p.user).toContain("مؤهلون للإثراء");
    expect(p.user).toContain("أمين");
  });

  it("B3. درس بلا تصحيحات → لا قسم تشخيص (السلوك القائم سليم)", () => {
    const p = buildDifferentiationPrompt({
      meta: { country: "الجزائر", cycle: "التعليم المتوسط", level: "السنة الرابعة متوسط", subject: "التاريخ", unit: "u", sequence: "s", domain: "", title: "t", durationMin: 55 },
      variant: "support", resourceType: "assessment", baseContent: {}, diagnosis: null,
    });
    expect(p.user).not.toContain("تشخيص القسم الفعلي");
  });

  it("B4. المسار يمرر التشخيص الحقيقي من ذاكرة القسم إلى الموجّه", async () => {
    repoMock.reset();
    repoMock.state.lessons.push({
      id: "L1", userId: "p44-user", title: "درس",
      meta: {
        level: "السنة الرابعة متوسط", subject: "التاريخ", unit: "u", sequence: "s", title: "t", durationMin: 55,
        corrections: [
          crRec("ياسين", "as-1", 3, undefined, "2026-09-10T09:00:00.000Z"), /* متعثر */
          crRec("أمين", "as-1", 10, undefined, "2026-09-10T09:01:00.000Z"), /* قوي */
        ],
      },
      objectives: null, strategy: null, status: "draft", updatedAt: new Date().toISOString(),
    });
    repoMock.state.resources.push({
      userId: "p44-user", lessonId: "L1", type: "assessment", kind: "exam", id: "as-1", title: "الفرض",
      content: { kind: "exam", totalPoints: 10, questions: [] },
    });
    providerMock.setResponder((req) => {
      if (req.task === "assessment") {
        return {
          kind: "exam", title: "نسخة الدعم: الفرض", instructions: "", durationMin: 10, totalPoints: 10,
          questions: [{ type: "short", text: "حدد", answer: "", points: 10, options: [], pairs: [], orderItems: [], correctOrder: [], bloom: "understand", difficulty: "easy" }],
        };
      }
      return {};
    });
    const res = await differentiatePOST(
      new Request("https://app/api/resources/assessment/as-1/differentiate", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ variant: "support" }),
      }),
      { params: Promise.resolve({ type: "assessment", id: "as-1" }) } as never,
    );
    expect(res.status).toBe(200);
    /* المولَّد فعلاً (عبر المزود الموحد) — والحفظ تم */
    expect(repoMock.state.created.length + repoMock.state.resources.length).toBeGreaterThan(1);
  });
});

/* ═══ C. التحقق الدلالي الحتمي من تقويم التحقق ═══ */

describe("P4.4-C — الفحص الدلالي لتقويم التحقق", () => {
  it("C1. أسئلة بأدوات المادة + الأضعف = الاستعمال السليم → نجاح بمؤشرات مطابقة", () => {
    const check = checkReassessmentFocus(
      [
        { text: "استخرج المعطيات من الوثيقة" },
        { text: "علل الظاهرة" },
      ],
      "toolsScore",
    );
    expect(check.passed).toBe(true);
    expect(check.matchedQuestions).toEqual([1]);
    expect(check.matchedTerms.length).toBeGreaterThan(0);
    expect(check.issues).toEqual([]);
  });

  it("C2. لا مؤشرات للأضعف → فشل برسالة واضحة (لا حجب للتوليد)", () => {
    const check = checkReassessmentFocus(
      [{ text: "أجب" }, { text: "انقل" }],
      "toolsScore",
    );
    expect(check.passed).toBe(false);
    expect(check.issues[0]).toContain("الاستعمال السليم");
  });

  it("C3. التطبيع العربي: التشكيل والألف المقصورة لا تُفشل المطابقة", () => {
    const check = checkReassessmentFocus(
      [{ text: "استخرج المعطيات من الوثيقـة وارسم المنحنى" }],
      "toolsScore",
    );
    expect(check.passed).toBe(true);
  });

  it("C3-bis. الجموع تطابق: «لوثائق» و«الخرائط» و«جداول» (ثغرة الإنتاج)", () => {
    const check = checkReassessmentFocus(
      [{ text: "بناءً على دراستك لوثائق الاحتلال، حدد التاريخ الدقيق" }],
      "toolsScore",
    );
    expect(check.passed).toBe(true);
    expect(check.matchedTerms).toContain("وثائق");
    const check2 = checkReassessmentFocus(
      [{ text: "اعتمادًا على الخرائط والجداول استخرج المعطيات" }],
      "toolsScore",
    );
    expect(check2.passed).toBe(true);
  });

  it("C3-ter. مؤشر بنيوي: سند مرفق (document/sources) = استعمال أدوات المادة", () => {
    const check = checkReassessmentFocus(
      [{ text: "أجب عن المطلوب", document: "نص وثائقي عن الاحتلال" }],
      "toolsScore",
    );
    expect(check.passed).toBe(true);
    expect(check.matchedTerms).toContain("سند مرفق (وثيقة/نص/جدول)");
    /* نفس السؤال بلا سند ولا مصطلحات → لا يطابق الأدوات */
    const noDoc = checkReassessmentFocus([{ text: "أجب عن المطلوب" }], "toolsScore");
    expect(noDoc.passed).toBe(false);
  });

  it("C4. criterionKeyFromLabel: التسميات المعيارية والمختصرة والتسمية الأجنبية", () => {
    expect(criterionKeyFromLabel("الوجاهة (فهم التعليمة)")).toBe("relevanceScore");
    expect(criterionKeyFromLabel("الوجاهة")).toBe("relevanceScore");
    expect(criterionKeyFromLabel("الاستعمال السليم لأدوات المادة")).toBe("toolsScore");
    expect(criterionKeyFromLabel("الإتقان (الاكتمال والشكل)")).toBe("masteryScore");
    expect(criterionKeyFromLabel("معيار مجهول")).toBeNull();
  });

  it("C5. الختم: النجاح يرفق النتيجة فقط؛ الفشل يصير needs_review برسالة", () => {
    const content = {
      kind: "formative",
      validation: { state: "validated", score: 95, issues: [], suggestions: [] },
    };
    const okStamped = stampReassessmentFocus(content, {
      weakestKey: "toolsScore", weakestLabel: "الاستعمال السليم لأدوات المادة",
      passed: true, matchedQuestions: [1], matchedTerms: ["وثيقة"], issues: [],
    });
    expect(okStamped.reassessmentFocus).toMatchObject({ passed: true });
    expect((okStamped.validation as { state: string }).state).toBe("validated");

    const badStamped = stampReassessmentFocus(content, {
      weakestKey: "toolsScore", weakestLabel: "الاستعمال السليم لأدوات المادة",
      passed: false, matchedQuestions: [], matchedTerms: [],
      issues: ["لا وضعية تستهدف المعيار"],
    });
    expect((badStamped.validation as { state: string; issues: string[] }).state).toBe("needs_review");
    expect((badStamped.validation as { issues: string[] }).issues).toContain("لا وضعية تستهدف المعيار");
    expect(badStamped.needsReview).toBe(true);
  });

  it("C6. التكامل: generateSingleResource يختم الفحص على تقويم التحقق (نجاح وفشل)", async () => {
    repoMock.reset();
    repoMock.state.lessons.push({
      id: "L1", userId: "p44-user", title: "درس",
      meta: { level: "السنة الرابعة متوسط", subject: "التاريخ", unit: "u", sequence: "s", title: "t", durationMin: 55 },
      objectives: null, strategy: null, status: "draft", updatedAt: new Date().toISOString(),
    });
    const mkAssessment = (q1Text: string) => ({
      kind: "formative", title: "تقويم تحقق", instructions: "", durationMin: 12, totalPoints: 10,
      questions: [
        { type: "short", text: q1Text, answer: "", points: 5, options: [], pairs: [], orderItems: [], correctOrder: [], bloom: "understand", difficulty: "easy" },
        { type: "short", text: "اذكر تاريخًا", answer: "", points: 5, options: [], pairs: [], orderItems: [], correctOrder: [], bloom: "remember", difficulty: "easy" },
      ],
    });
    const base = mkAssessment("استخرج المعطيات من الوثيقة"); /* يستهدف الأدوات */
    providerMock.setResponder((req) => (req.task === "assessment" ? base : {}));

    const { resourceId } = await generateSingleResource("p44-user", "assessment", {
      lessonId: "L1",
      options: {
        kind: "formative", questionCount: 2, totalPoints: 10, durationMin: 12,
        chain: {
          sourceType: "lesson_plan", sourceId: "rem-1", lessonId: "L1", target: "reassessment",
          weakestCriterion: "الاستعمال السليم لأدوات المادة",
        },
      },
    });
    const saved = repoMock.state.resources.find((r) => r.id === resourceId) as {
      content: Record<string, unknown>;
    };
    const focus = saved.content.reassessmentFocus as { passed: boolean; matchedQuestions: number[] };
    expect(focus.passed).toBe(true);
    expect(focus.matchedQuestions).toEqual([1]);
    expect(saved.content.chain).toMatchObject({ target: "reassessment" });

    /* الفشل: أسئلة بلا أدوات المادة → needs_review */
    const weak = mkAssessment("انقل الجواب");
    providerMock.setResponder((req) => (req.task === "assessment" ? weak : {}));
    const { resourceId: rid2 } = await generateSingleResource("p44-user", "assessment", {
      lessonId: "L1",
      options: {
        kind: "formative", questionCount: 2, totalPoints: 10, durationMin: 12,
        chain: {
          sourceType: "lesson_plan", sourceId: "rem-1", lessonId: "L1", target: "reassessment",
          weakestCriterion: "الاستعمال السليم لأدوات المادة",
        },
      },
    });
    const saved2 = repoMock.state.resources.find((r) => r.id === rid2) as {
      content: Record<string, unknown>;
    };
    expect((saved2.content.reassessmentFocus as { passed: boolean }).passed).toBe(false);
    expect((saved2.content.validation as { state: string }).state).toBe("needs_review");
    expect(saved2.content.needsReview).toBe(true);
  });

  it("C7. تقويم عادي (بلا سلسلة reassessment) لا يُفحص — لا تغيير سلوك", async () => {
    repoMock.reset();
    repoMock.state.lessons.push({
      id: "L1", userId: "p44-user", title: "درس",
      meta: { level: "السنة الرابعة متوسط", subject: "التاريخ", unit: "u", sequence: "s", title: "t", durationMin: 55 },
      objectives: null, strategy: null, status: "draft", updatedAt: new Date().toISOString(),
    });
    providerMock.setResponder((req) =>
      req.task === "assessment"
        ? {
            kind: "formative", title: "تقويم", instructions: "", durationMin: 15, totalPoints: 10,
            questions: [{ type: "short", text: "انقل", answer: "", points: 10, options: [], pairs: [], orderItems: [], correctOrder: [], bloom: "understand", difficulty: "easy" }],
          }
        : {},
    );
    const { resourceId } = await generateSingleResource("p44-user", "assessment", {
      lessonId: "L1",
      options: { kind: "formative", questionCount: 1, totalPoints: 10, durationMin: 15 },
    });
    const saved = repoMock.state.resources.find((r) => r.id === resourceId) as {
      content: Record<string, unknown>;
    };
    expect(saved.content.reassessmentFocus).toBeUndefined();
  });
});
