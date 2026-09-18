import { describe, expect, it, vi, beforeEach } from "vitest";

/* ============================================================
 * Nibras Pedagogical Benchmark — التشغيل القياسي (P2.2)
 *
 * 20 حالة × تشغيلتان، عبر نفس عقد التوليد الموحد بلا مسار خاص.
 * المزود خاضع (fixture) لضمان التكرارية والصفر تكلفة — الوضع الحي
 * (benchmark.live.test.ts) يشغل الحالات السليمة ضد المزود الحقيقي.
 *
 * ممنوع بحسب المواصفة: درجة كلية، ترتيب نماذج، LLM-as-judge.
 * ============================================================ */

const providerMock = vi.hoisted(() => {
  const calls: { task: string; user: string; schema?: { parse: (v: unknown) => unknown }; input?: unknown; usage?: unknown }[] = [];
  let responder: ((req: { task: string; input?: unknown }) => unknown) | null = null;
  const provider = {
    name: "benchmark-fixture-provider",
    model: "fixture-v1",
    isDemo: false,
    async complete(req: { task: string; system: string; user: string; schema?: { parse: (v: unknown) => unknown }; input?: unknown }) {
      calls.push(req);
      const raw = responder ? responder(req) : {};
      const data = req.schema ? req.schema.parse(raw) : raw;
      return {
        data,
        provider: "benchmark-fixture-provider",
        model: "fixture-v1",
        isDemo: false,
        usage: { inputTokens: 800, outputTokens: 900 },
        attempts: 1,
        durationMs: 1,
      };
    },
  };
  return {
    calls,
    setResponder(fn: typeof responder) { responder = fn; },
    reset() { calls.length = 0; responder = null; },
    provider,
  };
});

const repoMock = vi.hoisted(() => {
  const state = { lessons: [] as Record<string, unknown>[], resources: [] as Record<string, unknown>[] };
  const repo = {
    kind: "local" as const,
    getProfile: async () => null,
    listLessons: async (userId: string) => state.lessons.filter((l) => l.userId === userId),
    getLesson: async (userId: string, id: string) => state.lessons.find((l) => l.userId === userId && l.id === id) ?? null,
    createLesson: async () => ({}),
    updateLesson: async () => ({}),
    listResources: async () => state.resources,
    getResource: async () => null,
    createResource: async () => ({}),
    updateResource: async () => ({}),
    listBankTexts: async () => [],
    addLessonDocument: async () => ({}),
    logGeneration: async () => ({}),
  };
  return { repo, state, reset: () => { state.lessons = []; state.resources = []; } };
});

vi.mock("@/lib/ai", () => ({
  resolveAIProvider: () => providerMock.provider,
  AIError: class MockAIError extends Error { code = "AI_ERROR"; },
}));
vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));

import {
  BENCHMARK_CASES,
  BENCHMARK_CASE_COUNT,
  BENCHMARK_VERSION,
  FAULT_CASES,
  GOOD_CASES,
  gradeToLevel,
  subjectName,
} from "./cases";
import { runBenchmarkCase, responderForCase, summarize, repeatabilityIssues, renderReportMarkdown, type BenchmarkRunResult } from "./harness";
import type { CorrectionRecord } from "@/prompts/correction";

/** بذر المستودع لحالة السلسلة (درس بتصحيحات محفوظة) */
function seedChainLesson(corrections: { studentName: string; scores: [number, number, number, number] }[], userId: string) {
  const lesson = {
    id: "bench-chain-lesson",
    userId,
    title: "الاحتلال الفرنسي للجزائر ومقاومته",
    meta: {
      country: "الجزائر", cycle: "التعليم المتوسط",
      level: gradeToLevel["4AM"], subject: subjectName.history,
      unit: "التاريخ الوطني", sequence: "الاحتلال الفرنسي للجزائر ومقاومته",
      title: "الاحتلال الفرنسي للجزائر ومقاومته", durationMin: 55,
    },
    objectives: null, strategy: null, status: "complete",
  };
  (lesson.meta as Record<string, unknown>).corrections = corrections.map((c, i): CorrectionRecord => ({
    id: `bc-${i}`,
    assessmentId: "bench-assessment",
    assessmentTitle: "الفرض الكتابي",
    studentName: c.studentName,
    maxPoints: 20,
    result: {
      relevanceScore: c.scores[0], relevanceNote: "",
      toolsScore: c.scores[1], toolsNote: "",
      coherenceScore: c.scores[2], coherenceNote: "",
      masteryScore: c.scores[3], masteryNote: "",
      totalScore: c.scores.reduce((a, b) => a + b, 0),
      feedback: "", strengths: [], improvements: [], teacherPrivateNote: "",
    },
    createdAt: new Date().toISOString(),
  }));
  repoMock.state.lessons.push(lesson);
  return lesson.id as string;
}

async function runCase(kase: (typeof BENCHMARK_CASES)[number], run: number): Promise<BenchmarkRunResult> {
  providerMock.setResponder(responderForCase(kase));
  /* مستخدم اصطناعي لكل حالة — عزل التحميل الاصطناعي عن محدد معدل
     التوليد المشترك (30/ساعة) دون أي تعديل على منطق الحدود نفسه */
  const userId = `bench-${kase.id}`;
  if (kase.seed?.corrections) {
    repoMock.reset();
    return runBenchmarkCase(kase, { run, userId, chainLessonId: seedChainLesson(kase.seed.corrections, userId) });
  }
  return runBenchmarkCase(kase, { run, userId });
}

describe("Nibras Pedagogical Benchmark — الإصدار القياسي", () => {
  beforeEach(() => {
    providerMock.reset();
    repoMock.reset();
  });

  it("الحالات العشرون مثبتة وموزعة كما يجب", () => {
    expect(BENCHMARK_CASE_COUNT).toBe(20);
    expect(GOOD_CASES.length).toBe(14);
    expect(FAULT_CASES.length).toBe(6);
    expect(new Set(BENCHMARK_CASES.map((c) => c.id)).size).toBe(20);
    expect(BENCHMARK_CASES.every((c) => c.version === BENCHMARK_VERSION)).toBe(true);
    /* المستويات الأربعة ممثلة */
    for (const grade of ["1AM", "2AM", "3AM", "4AM"] as const) {
      expect(BENCHMARK_CASES.some((c) => c.grade === grade)).toBe(true);
    }
    /* المواد الثلاث ممثلة */
    for (const subject of ["history", "geography", "civics"] as const) {
      expect(BENCHMARK_CASES.some((c) => c.subject === subject)).toBe(true);
    }
    /* المولدات المطلوبة كلها مغطاة (ليست كلها اختبارات) */
    const generators = new Set(BENCHMARK_CASES.map((c) => c.generator));
    const requiredGenerators = ["lesson_plan", "active_learning_strategy", "activity", "mind_map", "exam", "formative", "semester_exam", "correction", "remediation"];
    for (const g of requiredGenerators) {
      expect(generators.has(g as never), `مولد مفقود: ${g}`).toBe(true);
    }
    /* التشخيص مغطى كخطوة حتمية داخل حالة السلسلة (generator=remediation) */
    expect(BENCHMARK_CASES.some((c) => c.tags.includes("diagnosis"))).toBe(true);
  });

  it("تشغيل كامل: 20 حالة × تشغيلتان — بلا فشل بنية واحد", async () => {
    const results: BenchmarkRunResult[] = [];
    for (const kase of BENCHMARK_CASES) {
      for (const run of [1, 2]) {
        results.push(await runCase(kase, run));
      }
    }
    const schemaFailures = results.filter((r) => !r.metrics.structural);
    expect(
      schemaFailures.map((r) => `${r.caseId}: ${r.error}`),
    ).toEqual([]);

    /* تسجيل النتائج للفحوص أدناه */
    benchmarkResults = results;
  }, 120_000);

  it("التكرارية: نفس الحالة تعطي نفس النتائج عبر التشغيلات", () => {
    expect(benchmarkResults.length).toBe(40);
    const unstable = repeatabilityIssues(benchmarkResults);
    expect(unstable, `حالات غير مستقرة: ${unstable.join("، ")}`).toEqual([]);
  });

  it("الأعطال المحقونة الست: bad → detected (بلا خداع)", () => {
    const faultResults = benchmarkResults.filter((r) => FAULT_CASES.some((f) => f.id === r.caseId) && r.run === 1);
    expect(faultResults.length).toBe(6);
    const byId = new Map(faultResults.map((r) => [r.caseId, r]));
    /* الأعطال الستة كلها تُكتشف — الفجوتان اللتان كشفتهما P2.2
       أُغلقتا في P2.2.1 (قاعدة الإدماج + فحص النطاق الحتمي) */
    expect(byId.get("bench-f-points-4am")!.metrics.reviewDetection, "نقاط خاطئة").toBe(true);
    expect(byId.get("bench-f-duration-3am")!.metrics.reviewDetection, "مدة خاطئة").toBe(true);
    expect(byId.get("bench-f-bloom-2am")!.metrics.reviewDetection, "بلوم خاطئ").toBe(true);
    expect(byId.get("bench-f-source-level-1am")!.metrics.reviewDetection, "مصدر بمستوى خاطئ").toBe(true);
    expect(byId.get("bench-f-integration-1am")!.metrics.reviewDetection, "إدماج في فرض 1AM — أُغلقت في P2.2.1").toBe(true);
    expect(byId.get("bench-f-offtopic-4am")!.metrics.reviewDetection, "سؤال خارج الدرس — أُغلقت في P2.2.1").toBe(true);
  });

  it("الحالات السليمة: توليد نظيف بلا إشارات زائفة (false positives = 0)", () => {
    const goodResults = benchmarkResults.filter((r) => GOOD_CASES.some((g) => g.id === r.caseId) && r.run === 1);
    expect(goodResults.length).toBe(14);
    const falsePositives = goodResults.filter((r) => r.metrics.reviewDetection === false);
    expect(
      falsePositives.map((r) => `${r.caseId}: ${r.constraints.filter((c) => !c.pass).map((c) => `${c.id}(${c.detail})`).join("؛ ")}`),
      "حالات سليمة أُشير إليها خطأً",
    ).toEqual([]);
  });

  it("المصدر (Provenance): كل الحالات تحمل مصدرها الصادق", () => {
    const run1 = benchmarkResults.filter((r) => r.run === 1);
    const provenanceFails = run1.filter((r) => !r.metrics.provenance);
    expect(provenanceFails.map((r) => r.caseId)).toEqual([]);
    /* حالة المستوى الخاطئ تحديدًا: unmatched لا confirmed */
    const wrongLevel = run1.find((r) => r.caseId === "bench-f-source-level-1am")!;
    expect(wrongLevel.constraints.find((c) => c.id === "fault-detected-provenance-unmatched")!.pass).toBe(true);
    expect(wrongLevel.constraints.find((c) => c.id === "fault-detected-context-warning")!.pass).toBe(true);
  });

  it("سلسلة المعالجة: التشخيص يجد أضعف معيار (الوجاهة) والمعالجة فيها تقويم تحقق", () => {
    const chain = benchmarkResults.find((r) => r.caseId === "bench-chain-remediation-4am" && r.run === 1)!;
    expect(chain.constraints.find((c) => c.id === "diagnosis-weakest-correct")!.pass).toBe(true);
    expect(chain.constraints.find((c) => c.id === "remediation-verification-phase")!.pass).toBe(true);
    expect(chain.constraints.find((c) => c.id === "correction-caps")!.pass).toBe(true);
  });

  it("جودة اللغة العربية: مؤشر منفصل — فحوص سطحية فقط بلا LLM-judge", () => {
    for (const r of benchmarkResults.filter((x) => x.run === 1)) {
      expect(r.arabicSurface.arabicRatio).toBeGreaterThan(0.3);
      expect(r.arabicSurface.lamAlefSuspect).toBe(false);
      expect(r.arabicSurface.note).toContain("rubric بشري");
    }
  });

  it("ملخص رسمي — أرقام خام بلا درجة كلية", () => {
    const summary = summarize(benchmarkResults);
    /* هذه قيم التقرير الرسمي — تُثبت هنا لضمان صحة الحساب */
    expect(summary.totalCases).toBe(20);
    expect(summary.totalRuns).toBe(40);
    expect(summary.schemaFailures).toBe(0);
    expect(summary.correctlyFlagged).toBe(6);
    expect(summary.falseNegatives).toBe(0);
    expect(summary.falsePositives).toBe(0);
    expect(summary.successful).toBe(14);
    /* مخالفات الأعطال ما زالت مرصودة حتميًا في الـharness (العطل حاضر في المخرج
       والآن يكتشفه الـpipeline أيضًا) */
    expect(summary.constraintFailures["no-integration-below-4am"]).toBe(1);
    expect(summary.constraintFailures["on-topic-questions"]).toBe(1);
  });
});

/* ═══ أهم اختبار: التحقق لا يختلف باختلاف النموذج ═══ */
describe("اتساق سلوك التحقق عبر المزودين — Generation may differ, Validation must not", () => {
  beforeEach(() => {
    providerMock.reset();
    repoMock.reset();
  });

  it("نفس العطل عبر مزودين مختلفي السلوك → نفس الاكتشاف ونفس القيود", async () => {
    const kase = BENCHMARK_CASES.find((k) => k.id === "bench-f-points-4am")!;
    /* مزود A: المستجيب القياسي (عطل النقاط) */
    providerMock.setResponder(responderForCase(kase));
    const runA = await runBenchmarkCase(kase, { run: 1, userId: "bench-consistency-a" });

    /* مزود B: نفس العطل بصياغة مختلفة (أسماء أسئلة وترتيب آخر — توليد مختلف) */
    providerMock.setResponder((req) => {
      const raw = responderForCase(kase)(req) as { questions: { text: string }[]; totalPoints: number };
      return {
        ...raw,
        totalPoints: 88,
        questions: raw.questions.map((q, i) => ({ ...q, text: `${q.text} (صياغة المزود ب)` , id: `b-${i}` })),
      };
    });
    const runB = await runBenchmarkCase(kase, { run: 2, userId: "bench-consistency-b" });

    /* التوليد اختلف (نصوص/إعلان مختلف) لكن سلوك التحقق مطابق */
    expect(runA.needsReview).toBe(true);
    expect(runB.needsReview).toBe(true);
    expect(runA.metrics.reviewDetection).toBe(runB.metrics.reviewDetection);
    expect(runA.constraints.find((c) => c.id === "points-total")!.pass).toBe(false);
    expect(runB.constraints.find((c) => c.id === "points-total")!.pass).toBe(false);
  });

  it("نفس الحالة السليمة عبر مزودين مختلفي الصياغة → كلاهما يعبر بنفس القيود", async () => {
    const kase = BENCHMARK_CASES.find((k) => k.id === "bench-g-formative-4am")!;
    providerMock.setResponder(responderForCase(kase));
    const runA = await runBenchmarkCase(kase, { run: 1, userId: "bench-consistency-a" });

    /* مزود B: يعيد نفس البنية بترتيب معكوس وعناوين مختلفة — قيود متطابقة */
    providerMock.setResponder((req) => {
      const raw = responderForCase(kase)(req) as { questions: unknown[] };
      return { ...raw, questions: [...raw.questions].reverse() };
    });
    const runB = await runBenchmarkCase(kase, { run: 2, userId: "bench-consistency-b" });

    expect(runA.metrics.pedagogical).toBe(true);
    expect(runB.metrics.pedagogical).toBe(true);
    expect(runA.constraints.map((c) => c.pass)).toEqual(runB.constraints.map((c) => c.pass));
  });
});

/* نتائج التشغيل الكامل — تملأها حالة التشغيل وتقرؤها بقية الحالات */
let benchmarkResults: BenchmarkRunResult[] = [];

describe("توليد تقرير الـbenchmark", () => {
  it("التقرير يُبنى بجدول الحالات وملخص خام وبدون ترتيب", () => {
    if (benchmarkResults.length === 0) return; /* يُشغَّل ضمن جلسة التشغيل الكامل */
    const md = renderReportMarkdown(benchmarkResults);
    expect(md).toContain("لا توجد درجة كلية");
    expect(md).toContain("Total cases: 20");
    expect(md).toContain("bench-f-offtopic-4am");
    expect(md).not.toContain("winner");
    expect(md).not.toContain("الأفضل");
    expect(md).not.toContain("overall score");

    /* سجل التكرارية: case_id / run / provider / model / validation / needsReview / latency */
    console.log("\n===== BENCHMARK REPORT (BEGIN) =====");
    console.log(md);
    console.log("## سجل التشغيلات (Repeatability log)");
    console.log("```text");
    for (const r of benchmarkResults) {
      console.log(
        `${r.caseId} | run=${r.run} | ${r.provider}/${r.model} | pedagogy=${r.metrics.pedagogical} | needsReview=${r.needsReview} | latency=${r.latencyMs}ms`,
      );
    }
    console.log("```");
    console.log("===== BENCHMARK REPORT (END) =====\n");
  });
});
