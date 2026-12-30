import { describe, expect, it, vi, beforeEach } from "vitest";

/* ============================================================
 * اختبارات التوصيل الفعلي للمولدات (Generator Wiring)
 * لكل مولد من السبعة: هل وصل الموجّه للمزود حاملًا سياق الأستاذ
 * والمواصفة؟ وهل حُفظ المحتوى بمصدره وتحققه؟
 * الهدف: إثبات التوصيل عمليًا — لا مجرد وجود imports.
 * ============================================================ */

const providerMock = vi.hoisted(() => {
  const calls: {
    task: string;
    system: string;
    user: string;
    schema?: { parse: (v: unknown) => unknown };
    images?: string[];
    input?: unknown;
  }[] = [];
  let responder: ((req: { task: string; input?: unknown; schema?: unknown }) => unknown) | null = null;
  let demoMode = false;
  return {
    calls,
    setResponder(fn: typeof responder) {
      responder = fn;
    },
    /* W2: محاكاة مزوّد تجريبي حقيقي النتيجة (isDemo=true من complete نفسه) */
    setDemoMode(v: boolean) {
      demoMode = v;
    },
    reset() {
      calls.length = 0;
      responder = null;
      demoMode = false;
    },
    provider: {
      name: "mock-provider",
      model: "mock-model-1",
      isDemo: false,
      async complete(req: {
        task: string; system: string; user: string;
        schema?: { parse: (v: unknown) => unknown }; images?: string[]; input?: unknown;
      }) {
        calls.push(req);
        const raw = responder ? responder(req) : {};
        const data = req.schema ? req.schema.parse(raw) : raw;
        return {
          data,
          provider: demoMode ? "demo" : "mock-provider",
          model: demoMode ? "template-engine-v1" : "mock-model-1",
          isDemo: demoMode,
          usage: { inputTokens: 10, outputTokens: 10 }, attempts: 1, durationMs: 1,
        };
      },
    },
  };
});

const repoMock = vi.hoisted(() => {
  const state = {
    lessons: [] as Record<string, unknown>[],
    resources: [] as Record<string, unknown>[],
    profile: null as Record<string, unknown> | null,
  };
  const repo = {
    kind: "local" as const,
    getProfile: async () => state.profile,
    listLessons: async (userId: string) => state.lessons.filter((l) => l.userId === userId),
    getLesson: async (userId: string, id: string) =>
      state.lessons.find((l) => l.userId === userId && l.id === id) ?? null,
    createLesson: async (userId: string, data: Record<string, unknown>) => {
      const lesson = {
        id: `lesson-${state.lessons.length + 1}`,
        userId,
        title: data.title,
        meta: data.meta,
        objectives: null,
        strategy: null,
        status: data.status,
        createdAt: new Date().toISOString(),
      };
      state.lessons.push(lesson);
      return lesson;
    },
    updateLesson: async (userId: string, id: string, patch: Record<string, unknown>) => {
      const lesson = state.lessons.find((l) => l.id === id);
      if (lesson) Object.assign(lesson, patch);
      return lesson;
    },
    listResources: async (userId: string, opts?: { lessonId?: string }) =>
      state.resources.filter(
        (r) => r.userId === userId && (!opts?.lessonId || r.lessonId === opts.lessonId),
      ),
    getResource: async (userId: string, type: string, id: string) =>
      state.resources.find((r) => r.userId === userId && r.type === type && r.id === id) ?? null,
    createResource: async (userId: string, data: Record<string, unknown>) => {
      state.resources.push({ ...data, userId });
      return { ...data, userId };
    },
    updateResource: async (userId: string, _type: string, id: string, patch: Record<string, unknown>) => {
      const r = state.resources.find((x) => x.id === id);
      if (r) Object.assign(r, patch);
      return r;
    },
    listBankTexts: async () => [],
    addLessonDocument: async () => ({}),
    logGeneration: async () => ({}),
  };
  return {
    repo, state,
    reset() {
      state.lessons = [];
      state.resources = [];
      state.profile = null;
    },
  };
});

vi.mock("@/lib/ai", () => ({
  resolveAIProvider: () => providerMock.provider,
  AIError: class MockAIError extends Error {
    code = "AI_ERROR";
  },
}));
vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "teacher-1", fullName: "أستاذ التجربة" }),
  UnauthorizedError: class MockUnauthorized extends Error {},
}));
/* W1: عدّاد المعدل الذاكري مشترك عبر هذا الملف وحده؛ نداءات POST الكثيرة هنا
   تتجاوز نافذته قبل اختبارات W1. لا اختبار في هذا الملف يتحقق من 429،
   وسلوك المحدّد نفسه مختبر في ملفاته الخاصة. */
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: () => ({ allowed: true, remaining: 999, resetInMs: 0 }),
  checkRateLimitShared: async () => ({ allowed: true, remaining: 999, resetInMs: 0 }),
}));

import { POST as semesterExamPOST, GET as semesterExamGET } from "@/app/api/generate/semester-exam/route";
import { POST as correctPOST } from "@/app/api/correct/route";
import { POST as remediationPOST } from "@/app/api/generate/remediation/route";
import { generateSingleResource, generateLessonPackage } from "./generation";
import { SITUATIONS } from "@/data/situations";
import {
  objectivesDemo,
  competencyDemo,
  lessonPlanDemo,
  activeCardDemo,
  mindMapDemo,
  activitiesDemo,
  assessmentDemo,
  rubricDemo,
  pickStrategy,
} from "@/lib/ai/demo-engine";
import type { LessonMeta } from "@/schemas/lesson";

/* ═══════════ بيانات مشتركة ═══════════ */

const META: LessonMeta = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: "السنة الرابعة متوسط",
  subject: "التاريخ",
  unit: "التاريخ الوطني",
  sequence: "الثورة التحريرية",
  domain: "",
  title: "الثورة التحريرية",
  durationMin: 55,
  learnerCount: 32,
  situationType: "learning",
  situationKind: "cognitive",
};

/** أول مقطع في تاريخ السنة الرابعة (= الفصل الأول) */
const SEG1 = Object.keys((SITUATIONS as Record<string, Record<string, Record<string, unknown>>>)["4AM"]!["sub-hist"]!)[0]!;

function postJson(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function seedLesson(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const lesson = {
    id: `lesson-${repoMock.state.lessons.length + 1}`,
    userId: "teacher-1",
    title: META.title,
    meta: { ...META },
    objectives: null,
    strategy: null,
    status: "complete",
    createdAt: new Date().toISOString(),
    ...overrides,
  };
  repoMock.state.lessons.push(lesson);
  return lesson;
}

function seedResource(resource: Record<string, unknown>): Record<string, unknown> {
  const record = { id: `res-${repoMock.state.resources.length + 1}`, userId: "teacher-1", isFavorite: false, tags: [], kind: null, ...resource };
  repoMock.state.resources.push(record);
  return record;
}

const VALID_ASSESSMENT = {
  kind: "exam" as const,
  title: "الفرض الكتابي الأول",
  instructions: "أجب عن كل الوضعيات",
  durationMin: 60,
  totalPoints: 20,
  questions: [
    { type: "short", text: "اذكر تاريخ اندلاع الثورة التحريرية.", answer: "اندلاع الثورة التحريرية في أول نوفمبر 1954", points: 6, bloom: "remember" },
    { type: "mcq", text: "متى وقعت مظاهرات 11 ديسمبر 1960؟", options: [{ text: "1960", isCorrect: true }, { text: "1954" }], answer: "1960", points: 6, bloom: "remember" },
    { type: "short", text: "وضّح المقصود بالمقاومة الشعبية مع ذكر مثالين.", answer: "المير عبد القادر، لالة فاطمة", points: 8, bloom: "understand" },
  ],
  meta_info: {},
};

/** استجابة جاهزة للمهام حسب نوعها — بيانات المحرك التجريبي السليمة */
function demoResponder(req: { task: string; input?: unknown }): unknown {
  const input = (req.input ?? {}) as Record<string, never>;
  switch (req.task) {
    case "objectives":
      return objectivesDemo((input.meta ?? META) as never);
    case "strategy":
      return { strategy: "cooperative_learning" };
    case "lesson_plan":
      return lessonPlanDemo({
        meta: (input.meta ?? META) as never,
        objectives: objectivesDemo((input.meta ?? META) as never),
        competency: competencyDemo((input.meta ?? META) as never),
        strategy: pickStrategy((input.meta ?? META) as never),
      });
    case "active_card":
      return activeCardDemo({
        meta: (input.meta ?? META) as never,
        strategy: "cooperative_learning",
        objective: "هدف النشاط",
      });
    case "mind_map":
      return mindMapDemo({ meta: (input.meta ?? META) as never });
    case "activities":
      return activitiesDemo({ meta: (input.meta ?? META) as never, options: (input.options ?? { count: 4, difficulty: "medium" }) as never });
    case "assessment":
      return assessmentDemo({
        meta: (input.meta ?? META) as never,
        options: (input.options ?? { kind: "formative", questionCount: 5, totalPoints: 10, durationMin: 15, difficulty: "easy", bloom: "understand", types: [] }) as never,
      });
    case "rubric": {
      /* الحزمة تمرر input.task كائن RubricInput، والمسار المنفرد يمرر input نفسه */
      const raw = input as unknown as { task?: unknown };
      const rubricInput =
        typeof raw.task === "string"
          ? (raw as unknown as Parameters<typeof rubricDemo>[0])
          : (raw.task as Parameters<typeof rubricDemo>[0] | undefined);
      return rubricDemo(rubricInput ?? { task: "وضعية إدماجية", level: META.level, competency: "", criteriaCount: 4 });
    }
    default:
      return {};
  }
}

/* ═══════════ 1) التقويم التحصيلي (semester_exam) ═══════════ */

/** يصرف بث SSE وينتظر اكتمال التوليد كاملًا، ثم يستخرج نتيجة done */
async function readExamSSE(res: Response): Promise<{
  events: { type: string }[];
  result: {
    usedOfficialFallback: boolean;
    usedOfficialSupplement: boolean;
    situationsUsed: string[];
    resourceId: string;
    needsReview: boolean;
    groundingIssues: string[];
    paperSource: "detector" | "ai" | "demo";
    message: string;
  };
}> {
  const text = await res.text();
  const events = text
    .split("\n\n")
    .map((c) => c.trim())
    .filter(Boolean)
    .map((c) => JSON.parse(c.replace(/^data: /, "")) as { type: string });
  const done = events.find((e) => e.type === "done") as { type: "done"; result: never } | undefined;
  if (!done) throw new Error(`بثّ بلا اكتمال: ${text.slice(0, 300)}`);
  return { events, result: done.result };
}

describe("التوصيل الفعلي — مولد التقويم التحصيلي", () => {
  beforeEach(() => {
    providerMock.reset();
    repoMock.reset();
  });

  it("الموجّه يحمل سياق الأستاه + مواصفة التقويم التحصيلي، والمحتوى يُحفظ بمصدره", async () => {
    seedLesson({ meta: { ...META, unit: SEG1, sequence: "الوثيقة التاريخية", title: "الوثيقة التاريخية" } });
    providerMock.setResponder(demoResponder);

    const res = await semesterExamPOST(postJson("https://app/api/generate/semester-exam", {
      level: META.level, subject: "التاريخ", semester: 1,
    }));
    expect(res.status).toBe(200);
    await readExamSSE(res); // يصرف البثّ وينتظر اكتمال التوليد

    const sent = providerMock.calls.find((c) => c.task === "assessment")!;
    expect(sent.user).toContain("سياق الأستاذ");
    expect(sent.user).toContain("مواصفة بيداغوجية: التقويم التحصيلي");
    expect(sent.user).toContain("قيود إلزامية");
    expect(sent.user).toContain("الوضعية الإدماجية");

    const saved = repoMock.state.resources.find((r) => r.type === "assessment") as { content: Record<string, unknown> } | undefined;
    expect(saved).toBeDefined();
    expect((saved!.content.provenance as { generator: string }).generator).toBe("semester_exam");
    expect((saved!.content.provenance as { matchingStatus: string }).matchingStatus).toBeDefined();
    expect((saved!.content.provenance as { confidence: number }).confidence).toBeGreaterThan(0);
  });

  it("W3 — detector يُختم بـprovenance عند الإنشاء ولا يستدعي مزوّد AI", async () => {
    const previous = process.env.SEMESTER_PAPER_ENGINE;
    process.env.SEMESTER_PAPER_ENGINE = "deterministic";
    try {
      const res = await semesterExamPOST(postJson("https://app/api/generate/semester-exam", {
        level: "السنة الرابعة متوسط", subject: "التاريخ", semester: 2,
      }));
      expect(res.status).toBe(200);
      const { result: body } = await readExamSSE(res);
      expect(body.paperSource).toBe("detector");
      expect(providerMock.calls.filter((c) => c.task === "assessment")).toHaveLength(0);

      const saved = repoMock.state.resources.find((r) => r.type === "assessment") as { content: Record<string, unknown> } | undefined;
      expect(saved).toBeDefined();
      const provenance = saved!.content.provenance as { generator?: string; model?: string; provider?: string };
      expect(provenance.generator).toBe("detector");
      expect(provenance.model).toBe("semester-paper-engine");
      expect(provenance.provider).toBeUndefined();
      expect(saved!.content.paperSource).toBe("detector");
      expect((saved!.content.approval as { status?: string }).status).toBe("draft");
    } finally {
      if (previous === undefined) delete process.env.SEMESTER_PAPER_ENGINE;
      else process.env.SEMESTER_PAPER_ENGINE = previous;
    }
  });

  it("ورقة تاريخ+جغرافيا: إذا دُرّست مادة واحدة فقط، تُستكمل الأخرى رسميًا ويظهر المصدر المختلط", async () => {
    const histSegment = Object.keys((SITUATIONS as Record<string, Record<string, Record<string, unknown>>>)["4AM"]!["sub-hist"]!)[0]!;
    const geoSegment = Object.keys((SITUATIONS as Record<string, Record<string, Record<string, unknown>>>)["4AM"]!["sub-geo"]!)[0]!;
    const officialGeo = (SITUATIONS as Record<string, Record<string, Record<string, { title: string; integration?: boolean }[]>>>)["4AM"]!["sub-geo"]![geoSegment]!
      .filter((s) => !s.integration).map((s) => s.title);
    seedLesson({ meta: { ...META, unit: histSegment, sequence: "وثيقة مدروسة", title: "وثيقة مدروسة" } });
    providerMock.setResponder(demoResponder);

    const res = await semesterExamPOST(postJson("https://app/api/generate/semester-exam", {
      level: "السنة الرابعة متوسط", subject: "التاريخ", semester: 1,
    }));
    expect(res.status).toBe(200);
    const { result: body } = await readExamSSE(res);
    expect(body.usedOfficialFallback).toBe(false);
    expect(body.usedOfficialSupplement).toBe(true);
    for (const title of officialGeo) expect(body.situationsUsed).toContain(title);

    const sent = providerMock.calls.find((c) => c.task === "assessment")!;
    expect(sent.user).toContain("المصدر: مذكرة الأستاذ");
    expect(sent.user).toContain("المصدر: وضعية رسمية للمقطع");
    const saved = repoMock.state.resources.find((r) => r.type === "assessment") as { content: Record<string, unknown> };
    const blueprint = saved.content.blueprint as { coverage: { source: string; taught: string[]; supplemented: string[] } };
    expect(blueprint.coverage.source).toBe("mixed");
    expect(blueprint.coverage.taught).toContain("وثيقة مدروسة");
    expect(blueprint.coverage.supplemented).toEqual(officialGeo);
    expect(saved.content.sourceNote).toContain("مزيج موثق");
  });

  it("يركّز الموجّه على أضعف معيار بمتوسط كل تصحيحات المقطعين، لا أول درس فقط", async () => {
    const histSegment = Object.keys((SITUATIONS as Record<string, Record<string, Record<string, unknown>>>)["4AM"]!["sub-hist"]!)[0]!;
    const geoSegment = Object.keys((SITUATIONS as Record<string, Record<string, Record<string, unknown>>>)["4AM"]!["sub-geo"]!)[0]!;
    seedLesson({
      meta: { ...META, unit: histSegment, sequence: "وضعية تاريخ", corrections: [
        { id: "h1", result: { relevanceScore: 7, toolsScore: 3, coherenceScore: 8, masteryScore: 7 } },
      ] },
    });
    seedLesson({
      meta: { ...META, subject: "الجغرافيا", unit: geoSegment, sequence: "وضعية جغرافيا", corrections: [
        { id: "g1", result: { relevanceScore: 2, toolsScore: 9, coherenceScore: 8, masteryScore: 8 } },
      ] },
    });
    providerMock.setResponder(demoResponder);
    const res = await semesterExamPOST(postJson("https://app/api/generate/semester-exam", {
      level: "السنة الرابعة متوسط", subject: "التاريخ", semester: 1,
    }));
    expect(res.status).toBe(200);
    await readExamSSE(res); // يصرف البثّ وينتظر اكتمال التوليد
    const sent = providerMock.calls.find((c) => c.task === "assessment")!;
    expect(sent.user).toContain("أضعف معيار عام عند القسم هو: **الوجاهة**");
  });

  it("المعاينة ترفض مستوى/مادة خارج الاختيارات المعتمدة بدل افتراض حقل افتراضي", async () => {
    const request = new Request("https://app/api/generate/semester-exam?level=مستوى%20غير%20معروف&subject=anything");
    const res = await semesterExamGET(request);
    expect(res.status).toBe(400);
  });

  it("المعاينة لا تنسخ مقطعًا مجهولًا إلى الفصول الثلاثة", async () => {
    seedLesson({ meta: { ...META, unit: "مقطع مبهم لا يطابق المنهاج", sequence: "درس غير مصنف" } });
    const request = new Request("https://app/api/generate/semester-exam?level=%D8%A7%D9%84%D8%B3%D9%86%D8%A9%20%D8%A7%D9%84%D8%B1%D8%A7%D8%A8%D8%B9%D8%A9%20%D9%85%D8%AA%D9%88%D8%B3%D8%B7&subject=%D8%A7%D9%84%D8%AA%D8%A7%D8%B1%D9%8A%D8%AE");
    const res = await semesterExamGET(request);
    expect(res.status).toBe(200);
    const body = await res.json() as { bySemester: Record<string, { title: string }[]>; unassigned: { title: string }[] };
    expect(body.bySemester["1"]).toHaveLength(0);
    expect(body.bySemester["2"]).toHaveLength(0);
    expect(body.bySemester["3"]).toHaveLength(0);
    expect(body.unassigned.map((x) => x.title)).toContain("درس غير مصنف");
  });

  it("اختبار بمجموع خاطئ → totalPoints يُعاد حسابه + needsReview يُحفظ", async () => {
    seedLesson({ meta: { ...META, unit: SEG1, sequence: "الوثيقة التاريخية", title: "الوثيقة التاريخية" } });
    providerMock.setResponder(() => {
      const demo = demoResponder({ task: "assessment" }) as { questions: unknown[]; totalPoints: number };
      return { ...demo, totalPoints: 99, questions: demo.questions.slice(0, 2) };
    });

    const res = await semesterExamPOST(postJson("https://app/api/generate/semester-exam", {
      level: META.level, subject: "التاريخ", semester: 1,
    }));
    expect(res.status).toBe(200);
    await readExamSSE(res); // يصرف البثّ وينتظر اكتمال التوليد

    const saved = repoMock.state.resources.find((r) => r.type === "assessment") as { content: Record<string, unknown> } | undefined;
    /* المجموع أعيد من الأسئلة حتميًا */
    const questions = saved!.content.questions as { points: number }[];
    const sum = questions.reduce((n, q) => n + q.points, 0);
    expect(saved!.content.totalPoints).toBe(sum);
    expect(saved!.content.needsReview).toBe(true);
    expect((saved!.content.validationIssues as string[]).length).toBeGreaterThan(0);
  });
});

/* ═══════════ 2) التصحيح (correction) ═══════════ */

describe("التوصيل الفعلي — مساعد التصحيح", () => {
  beforeEach(() => {
    providerMock.reset();
    repoMock.reset();
  });

  it("الموجّه يحمل السياق والمواصفة، والعلامات تُخفض لسقوفها حتميًا مع إثبات المصدر", async () => {
    const lesson = seedLesson();
    const assessment = seedResource({
      lessonId: lesson.id, type: "assessment", kind: "exam",
      title: "الفرض الكتابي", content: VALID_ASSESSMENT,
    });

    providerMock.setResponder(() => ({
      relevanceScore: 6, relevanceNote: "تجاوز السقف",
      toolsScore: 4, toolsNote: "",
      coherenceScore: 4, coherenceNote: "",
      masteryScore: 5, masteryNote: "",
      totalScore: 22, feedback: "أحسنت", strengths: ["محاولة جيدة"], improvements: ["راجع"], teacherPrivateNote: "",
    }));

    const res = await correctPOST(postJson("https://app/api/correct", {
      lessonId: lesson.id,
      assessmentId: assessment.id,
      studentName: "تلميذ تجريبي",
      answerText: "إجابة التلميذ النموذجية هنا لغرض الاختبار",
    }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { correction: { result: Record<string, number>; validation: { passed: boolean; issues: string[] }; provenance: { generator: string } } };

    const sent = providerMock.calls.find((c) => c.task === "assessment")!;
    expect(sent.user).toContain("سياق الأستاذ");
    expect(sent.user).toContain("مواصفة بيداغوجية: تصحيح بالمعايير");
    expect(sent.user).toContain("المعايير الأربعة الرسمية");

    /* الحصر الحتمي: الوجاهة 6 → 5 والمجموع 22 → 19 (= 5+4+4+5) */
    expect(body.correction.result.relevanceScore).toBe(5);
    expect(body.correction.result.totalScore).toBe(18);
    expect(body.correction.validation.passed).toBe(false);
    expect(body.correction.validation.issues.some((i) => i.includes("الوجاهة"))).toBe(true);
    expect(body.correction.provenance.generator).toBe("correction");
  });
});

/* ═══════════ 3) المعالجة (remediation) ═══════════ */

describe("التوصيل الفعلي — مولد مذكرة المعالجة", () => {
  beforeEach(() => {
    providerMock.reset();
    repoMock.reset();
  });

  function seedRemediationLesson() {
    const lesson = seedLesson();
    const assessment = seedResource({
      lessonId: lesson.id, type: "assessment", kind: "exam",
      title: "الفرض الكتابي", content: VALID_ASSESSMENT,
    });
    seedResource({
      lessonId: lesson.id, type: "lesson_plan",
      title: "مذكرة", content: lessonPlanDemo({
        meta: META, objectives: objectivesDemo(META), competency: competencyDemo(META), strategy: pickStrategy(META as never),
      }),
    });
    (lesson.meta as Record<string, unknown>).corrections = [
      {
        id: "c1", assessmentId: assessment.id, assessmentTitle: "الفرض الكتابي",
        studentName: "تلميذ", maxPoints: 20,
        result: {
          relevanceScore: 2, relevanceNote: "", toolsScore: 2, toolsNote: "",
          coherenceScore: 2, coherenceNote: "", masteryScore: 2, masteryNote: "",
          totalScore: 8, feedback: "", strengths: [], improvements: [], teacherPrivateNote: "",
        },
        createdAt: new Date().toISOString(),
      },
    ];
    return lesson;
  }

  it("الموجّه يحمل السياق + مواصفة المعالجة، والمذكرة تُحفظ بمصدرها ووسم معالجة", async () => {
    seedRemediationLesson();
    providerMock.setResponder(demoResponder);

    const res = await remediationPOST(postJson("https://app/api/generate/remediation", { lessonId: "lesson-1" }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { resourceId: string; weakest: string };

    const sent = providerMock.calls.find((c) => c.task === "lesson_plan")!;
    expect(sent.user).toContain("سياق الأستاذ");
    expect(sent.user).toContain("مواصفة بيداغوجية: معالجة");
    expect(sent.user).toContain("تقويم قصير");

    const saved = repoMock.state.resources.find((r) => r.id === body.resourceId) as { content: Record<string, unknown>; kind: string };
    expect(saved.kind).toBe("remediation");
    expect((saved.content.provenance as { generator: string }).generator).toBe("remediation");
    expect(((saved.content.meta as Record<string, unknown>).title as string)).toContain("معالجة");
  });

  it("مذكرة معالجة بلا مرحلة تقويم تحقق → needsReview (قيد المواصفة يُطبق)", async () => {
    seedRemediationLesson();
    providerMock.setResponder(() => {
      const plan = demoResponder({ task: "lesson_plan" }) as { phases: Record<string, unknown>[] };
      /* نحذف مراحل التقويم — مذكرة علاج بلا تحقق */
      plan.phases = plan.phases.filter((p) => !String(p.title).includes("تقويم"));
      return plan;
    });

    const res = await remediationPOST(postJson("https://app/api/generate/remediation", { lessonId: "lesson-1" }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { resourceId: string };

    const saved = repoMock.state.resources.find((r) => r.id === body.resourceId) as { content: Record<string, unknown> };
    expect(saved.content.needsReview).toBe(true);
    expect((saved.content.validationIssues as string[]).some((i) => i.includes("تقويم تحقق"))).toBe(true);
  });
});

/* ═══════════ 4) التوليد المنفرد (5 أنواع) ═══════════ */

describe("التوصيل الفعلي — التوليد المنفرد لكل الأنواع", () => {
  beforeEach(() => {
    providerMock.reset();
    repoMock.reset();
    providerMock.setResponder(demoResponder);
  });

  const cases: { type: "active_card" | "mind_map" | "activities" | "assessment" | "rubric"; task: string; specLabel: string }[] = [
    { type: "active_card", task: "active_card", specLabel: "استراتيجية تعلم نشط" },
    { type: "mind_map", task: "mind_map", specLabel: "خريطة ذهنية" },
    { type: "activities", task: "activities", specLabel: "نشاط" },
    { type: "assessment", task: "assessment", specLabel: "تقويم تكويني" },
    { type: "rubric", task: "rubric", specLabel: "شبكة تقييم" },
  ];

  for (const c of cases) {
    it(`${c.type}: السياق والمواصفة (${c.specLabel}) في الموجّه + مصدر المحتوى المحفوظ`, async () => {
      const lesson = seedLesson();
      const options =
        c.type === "assessment"
          ? { kind: "formative", questionCount: 5, totalPoints: 10, durationMin: 15 }
          : c.type === "rubric"
            ? { task: "وضعية إدماجية حول الثورة", level: META.level, competency: "", criteriaCount: 4 }
            : c.type === "activities"
              ? { count: 4, difficulty: "medium", durationMin: 30, learnerCount: 32, types: [], objective: "" }
              : { strategy: "cooperative_learning", objective: "هدف" };

      const { resourceId } = await generateSingleResource("teacher-1", c.type, {
        lessonId: lesson.id as string,
        options,
      });

      const sent = providerMock.calls.find((call) => call.task === c.task)!;
      expect(sent.user).toContain("سياق الأستاذ");
      expect(sent.user).toContain(`مواصفة بيداغوجية: ${c.specLabel}`);
      expect(sent.user).toContain("قيود إلزامية");

      const saved = repoMock.state.resources.find((r) => r.id === resourceId) as { content: Record<string, unknown> } | undefined;
      expect(saved).toBeDefined();
      expect(saved!.content.provenance).toBeDefined();
      expect((saved!.content.provenance as { matchingStatus: string }).matchingStatus).toBeDefined();
    });
  }

  it("تقويم منفرد فاسد النقاط → needsReview + المجموع يُصحح حتميًا", async () => {
    const lesson = seedLesson();
    providerMock.setResponder(() => {
      const demo = demoResponder({ task: "assessment" }) as { questions: { points: number }[]; totalPoints: number };
      return { ...demo, totalPoints: 50, questions: demo.questions.slice(0, 1) };
    });
    const { resourceId } = await generateSingleResource("teacher-1", "assessment", {
      lessonId: lesson.id as string,
      options: { kind: "formative", questionCount: 5, totalPoints: 10, durationMin: 15 },
    });
    const saved = repoMock.state.resources.find((r) => r.id === resourceId) as { content: Record<string, unknown> };
    const questions = saved.content.questions as { points: number }[];
    expect(saved.content.totalPoints).toBe(questions.reduce((n, q) => n + q.points, 0));
    expect(saved.content.needsReview).toBe(true);
  });
});

/* ═══════════ 5) الحزمة الكاملة (كل المولدات معًا) ═══════════ */

describe("التوصيل الفعلي — الحزمة الكاملة عبر العقد", () => {
  beforeEach(() => {
    providerMock.reset();
    repoMock.reset();
    providerMock.setResponder(demoResponder);
  });

  it("كل نداء AI للمستندات يحمل السياق والمواصفة، وكل مورد يُحفظ بمصدره", async () => {
    const report = vi.fn(async () => {});
    const pkg = await generateLessonPackage(
      "teacher-1",
      {
        lazy: false,
        engine: "local",
        meta: META,
        objectivesMode: "auto",
        strategyMode: "auto",
        resources: { lessonPlan: true, activeCard: true, mindMap: true, activities: true, formative: true, exam: true, rubric: true, summaryKeyTerms: false },
      },
      report,
    );

    /* المذكرة محلية مؤرَّضة (وضعية رسمية بمذكرة مطابقة) — لم يُستدعَ AI لها */
    expect(pkg.plan).toBeDefined();

    /* كل نداء وثائقي حمل السياق والمواصفة */
    const documentTasks = ["activities", "active_card", "assessment", "mind_map", "rubric"];
    const documentCalls = providerMock.calls.filter((c) => documentTasks.includes(c.task));
    expect(documentCalls.length).toBeGreaterThanOrEqual(5);
    for (const call of documentCalls) {
      expect(call.user).toContain("سياق الأستاذ");
      expect(call.user).toMatch(/مواصفة بيداغوجية: (تقويم تكويني|الفرض الكتابي|نشاط|استراتيجية تعلم نشط|خريطة ذهنية|شبكة تقييم)/);
    }

    /* فرض السنة الرابعة حصل على مواصفة الفرض (لا التكويني) مع إدماج BEM */
    const examCall = providerMock.calls.find((c) => c.task === "assessment" && (c.input as { options?: { kind?: string } })?.options?.kind === "exam");
    expect(examCall!.user).toContain("مواصفة بيداغوجية: الفرض الكتابي");
    expect(examCall!.user).toContain("المستويات 1-3");

    /* كل الموارد المحفوظة تحمل مصدرها */
    const saved = repoMock.state.resources as { type: string; kind?: string | null; content: Record<string, unknown> }[];
    expect(saved.length).toBeGreaterThanOrEqual(7);
    for (const r of saved) {
      expect(r.content.provenance).toBeDefined();
      const prov = r.content.provenance as { matchingStatus: string; confidence: number; generator?: string; model?: string };
      expect(prov.matchingStatus).toBeDefined();
      expect(typeof prov.confidence).toBe("number");
    }

    /* المذكرة المحلية: مصدرها مذكرة الوضعية الأصلية بثقة عالية */
    const plan = saved.find((r) => r.type === "lesson_plan")!;
    const planProv = plan.content.provenance as { model: string; matchingStatus: string; confidence: number };
    expect(planProv.model).toBe("local_grounded");
    expect(planProv.matchingStatus).toBe("confirmed");
    expect(planProv.confidence).toBeGreaterThanOrEqual(0.9);

    /* الفرض يطابق بنية الورقة المشتركة (تاريخ 13 + جغرافيا 7 = 20) — لا needsReview زائف */
    const exam = saved.find((r) => r.type === "assessment" && r.kind === "exam");
    expect(exam).toBeDefined();
    expect(exam!.content.needsReview).toBeUndefined();
    expect(exam!.content.totalPoints).toBe(20);
  });

  it("حزمة بوضعية غير رسمية: مذكرة AI تحمل مواصفة المذكرة ومصدرها المعلن", async () => {
    const unofficialMeta = { ...META, sequence: "درس غير رسمي للتجربة", title: "درس غير رسمي للتجربة" };
    await generateLessonPackage(
      "teacher-1",
      {
        meta: unofficialMeta,
        objectivesMode: "auto",
        strategyMode: "auto",
        resources: { lessonPlan: true, activeCard: false, mindMap: false, activities: false, formative: false, exam: false, rubric: false, summaryKeyTerms: false },
      },
      async () => {},
    );

    const planCall = providerMock.calls.find((c) => c.task === "lesson_plan");
    expect(planCall).toBeDefined();
    expect(planCall!.user).toContain("سياق الأستاذ");
    expect(planCall!.user).toContain("مواصفة بيداغوجية: مذكرة درس");
    expect(planCall!.user).toContain("غير موجود في البرنامج الرسمي");

    const saved = repoMock.state.resources.find((r) => r.type === "lesson_plan") as { content: Record<string, unknown> };
    const prov = saved.content.provenance as { matchingStatus: string };
    expect(prov.matchingStatus).toBe("unmatched");
  });
});

/* ═══════════ W1 — إشارة نجاح التوليد لا تخفي قضايا التحقق المدمجة ═══════════ */

describe("W1 — needsReview حدث done يُشتق من حالة التحقق النهائية الموحدة", () => {
  beforeEach(() => {
    providerMock.reset();
    repoMock.reset();
  });

  function seedTaughtLesson() {
    seedLesson({ meta: { ...META, unit: SEG1, sequence: "الوثيقة التاريخية", title: "الوثيقة التاريخية" } });
  }

  function savedAssessmentContent(): Record<string, unknown> {
    const saved = repoMock.state.resources.find((r) => r.type === "assessment") as
      | { content: Record<string, unknown> }
      | undefined;
    expect(saved).toBeDefined();
    return saved!.content;
  }

  function resultValidationIssues(body: unknown): string[] {
    const v = (body as Record<string, unknown>).validationIssues;
    return Array.isArray(v) ? (v as string[]) : [];
  }

  it("1) نتيجة سليمة بلا قضايا → needsReview=false (نجاح صحيح)", async () => {
    seedTaughtLesson();
    providerMock.setResponder(demoResponder);
    const res = await semesterExamPOST(postJson("https://app/api/generate/semester-exam", {
      level: META.level, subject: "التاريخ", semester: 1,
    }));
    expect(res.status).toBe(200);
    const { result: body } = await readExamSSE(res);
    expect(body.needsReview).toBe(false);
    expect(body.groundingIssues).toEqual([]);
    expect(savedAssessmentContent().needsReview).toBeUndefined();
  });

  it("2) groundingIssues غير فارغة → needsReview=true", async () => {
    seedTaughtLesson();
    providerMock.setResponder((req) => {
      const demo = demoResponder(req) as { questions: { text?: string }[] };
      const questions = demo.questions.map((q, i) =>
        i === 0 ? { ...q, text: `${q.text ?? ""} كما ورد في جريدة جزائرية.` } : q,
      );
      return { ...demo, questions };
    });
    const res = await semesterExamPOST(postJson("https://app/api/generate/semester-exam", {
      level: META.level, subject: "التاريخ", semester: 1,
    }));
    expect(res.status).toBe(200);
    const { result: body } = await readExamSSE(res);
    expect(body.groundingIssues.length).toBeGreaterThan(0);
    expect(body.needsReview).toBe(true);
  });

  it("3) قضية validation مدمجة (عنوان مسرّب) رغم groundingIssues فارغة → needsReview=true وتفاصيل القضايا في النتيجة", async () => {
    seedTaughtLesson();
    providerMock.setResponder((req) => {
      const demo = demoResponder(req) as { questions: { text?: string }[] };
      const questions = demo.questions.map((q, i) =>
        i === 0 ? { ...q, text: `التقويم التحصيلي: ${q.text ?? ""}` } : q,
      );
      return { ...demo, questions };
    });
    const res = await semesterExamPOST(postJson("https://app/api/generate/semester-exam", {
      level: META.level, subject: "التاريخ", semester: 1,
    }));
    expect(res.status).toBe(200);
    const { result: body } = await readExamSSE(res);
    /* شرط الضبط: العيب المقصود هو pipeline-فقط — المحتوى المخزّن needs_review بلا قضية استناد */
    expect(savedAssessmentContent().needsReview).toBe(true);
    expect(body.groundingIssues).toEqual([]);
    /* الإشارة التي يبني عليها الـToast نبرته يجب أن تقول الحقيقة نفسها */
    expect(body.needsReview).toBe(true);
    expect(resultValidationIssues(body).length).toBeGreaterThan(0);
  });

  it("4) النوعان معًا (validation + grounding) → needsReview=true وكل القضايا حاضرة", async () => {
    seedTaughtLesson();
    providerMock.setResponder((req) => {
      const demo = demoResponder(req) as { totalPoints: number; questions: { text?: string }[] };
      const questions = demo.questions.map((q, i) =>
        i === 0 ? { ...q, text: `${q.text ?? ""} كما ورد في جريدة جزائرية.` } : q,
      );
      return { ...demo, totalPoints: 99, questions };
    });
    const res = await semesterExamPOST(postJson("https://app/api/generate/semester-exam", {
      level: META.level, subject: "التاريخ", semester: 1,
    }));
    expect(res.status).toBe(200);
    const { result: body } = await readExamSSE(res);
    expect(body.groundingIssues.length).toBeGreaterThan(0);
    expect(body.needsReview).toBe(true);
    expect(resultValidationIssues(body).length).toBeGreaterThan(0);
  });

  it("5) فشل المزود/pipeline → حدث error بلا done وبلا حفظ (لا نجاح كاذب من اكتمال البث)", async () => {
    seedTaughtLesson();
    providerMock.setResponder(() => {
      throw new Error("provider down");
    });
    const res = await semesterExamPOST(postJson("https://app/api/generate/semester-exam", {
      level: META.level, subject: "التاريخ", semester: 1,
    }));
    expect(res.status).toBe(200);
    const text = await res.text();
    const events = text
      .split("\n\n")
      .map((c) => c.trim())
      .filter(Boolean)
      .map((c) => JSON.parse(c.replace(/^data: /, "")) as { type: string });
    expect(events.some((e) => e.type === "done")).toBe(false);
    expect(events.some((e) => e.type === "error")).toBe(true);
    expect(repoMock.state.resources.find((r) => r.type === "assessment")).toBeUndefined();
  });
});

/* ═══════════ W2 — إفصاح مصدر الورقة: demo لا تُختم ai قسرًا ═══════════ */

describe("W2 — مصدر ورقة التحصيلي مشتق من المسار الفعلي (SSE + تخزين)", () => {
  beforeEach(() => {
    providerMock.reset();
    repoMock.reset();
  });

  function seedTaughtW2() {
    seedLesson({ meta: { ...META, unit: SEG1, sequence: "الوثيقة التاريخية", title: "الوثيقة التاريخية" } });
  }

  function savedAssessmentW2(): Record<string, unknown> {
    const saved = repoMock.state.resources.find((r) => r.type === "assessment") as
      | { content: Record<string, unknown> }
      | undefined;
    expect(saved).toBeDefined();
    return saved!.content;
  }

  it("Demo: حدث done والمحتوى المخزّن يعلنان demo صراحة (لا ai قسرًا)", async () => {
    seedTaughtW2();
    providerMock.setDemoMode(true);
    providerMock.setResponder((req) => demoResponder(req));
    const res = await semesterExamPOST(postJson("https://app/api/generate/semester-exam", {
      level: META.level, subject: "التاريخ", semester: 1,
    }));
    expect(res.status).toBe(200);
    const { result: body } = await readExamSSE(res);
    expect(body.paperSource).toBe("demo");
    expect(body.message).toContain("تجريبي");

    const content = savedAssessmentW2();
    expect(content.paperSource).toBe("demo");
    const meta = content.meta_info as { provider?: string; note?: string; model?: string };
    expect(meta.provider).toBe("demo");
    expect(meta.note).toContain("الوضع التجريبي");
    expect((content.provenance as { model?: string }).model).toBe("template-engine-v1");
  });

  it("AI حقيقي: paperSource=ai، بلا وسم demo وبلا ملاحظة تجريبية في الختم الخادمي", async () => {
    seedTaughtW2();
    providerMock.setResponder((req) => demoResponder(req));
    const res = await semesterExamPOST(postJson("https://app/api/generate/semester-exam", {
      level: META.level, subject: "التاريخ", semester: 1,
    }));
    expect(res.status).toBe(200);
    const { result: body } = await readExamSSE(res);
    expect(body.paperSource).toBe("ai");
    expect(body.message).not.toContain("تجريبي");

    const content = savedAssessmentW2();
    expect(content.paperSource).toBe("ai");
    const meta = content.meta_info as { provider?: string; note?: string };
    expect(meta.provider).not.toBe("demo");
    expect(meta.note ?? "").not.toContain("الوضع التجريبي");
  });

  it("AI مزوّد بيانات تحمل meta_info demo مزوّرة → الختم الخادمي يجرّدها ويبقي ai", async () => {
    seedTaughtW2();
    providerMock.setResponder((req) => ({
      ...(demoResponder(req) as Record<string, unknown>),
      meta_info: {
        provider: "demo",
        model: "template-engine-v1",
        note: "هذا المحتوى مولَّد في الوضع التجريبي (محرك القوالب المحلي بدون مزود ذكاء اصطناعي) — راجعه وعدّله قبل الاستعمال الصفي.",
      },
    }));
    const res = await semesterExamPOST(postJson("https://app/api/generate/semester-exam", {
      level: META.level, subject: "التاريخ", semester: 1,
    }));
    expect(res.status).toBe(200);
    const { result: body } = await readExamSSE(res);
    expect(body.paperSource).toBe("ai");

    const content = savedAssessmentW2();
    expect(content.paperSource).toBe("ai");
    const meta = content.meta_info as { provider?: string; note?: string };
    expect(meta.provider).toBe("mock-provider");
    expect(meta.note ?? "").not.toContain("الوضع التجريبي");
  });

  it("Detector: paperSource=detector في الحدث والتخزين، بلا أي علامة demo", async () => {
    const previous = process.env.SEMESTER_PAPER_ENGINE;
    process.env.SEMESTER_PAPER_ENGINE = "deterministic";
    try {
      const res = await semesterExamPOST(postJson("https://app/api/generate/semester-exam", {
        level: "السنة الرابعة متوسط", subject: "التاريخ", semester: 2,
      }));
      expect(res.status).toBe(200);
      const { result: body } = await readExamSSE(res);
      expect(body.paperSource).toBe("detector");
      expect(body.message).not.toContain("تجريبي");

      const content = savedAssessmentW2();
      expect(content.paperSource).toBe("detector");
      expect(content.meta_info).toBeUndefined();
    } finally {
      if (previous === undefined) delete process.env.SEMESTER_PAPER_ENGINE;
      else process.env.SEMESTER_PAPER_ENGINE = previous;
    }
  });
});
