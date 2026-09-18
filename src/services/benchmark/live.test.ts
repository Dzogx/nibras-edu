import { describe, expect, it, vi } from "vitest";

/* ============================================================
 * Nibras Pedagogical Benchmark — الوضع الحي (اختياري)
 *
 * التشغيل: BENCHMARK_LIVE=1 npx vitest run src/services/benchmark/live.test.ts
 * يشغّل الحالات الـ14 السليمة ضد سلسلة المزود الحقيقية كما هي
 * (بلا أي تعديل provider) ويسجل: case_id / run / provider / model /
 * validation / needsReview / latency / tokens.
 *
 * حالات حقن الأعطال لا معنى لها هنا بالتصميم: عزلها حتمي عبر
 * مزود خاضع (اختبار الاتساق في benchmark.test.ts يثبت أن سلوك
 * التحقق لا يختلف باختلاف المزود أصلًا).
 * ============================================================ */

const repoMock = vi.hoisted(() => {
  const state = { lessons: [] as Record<string, unknown>[] };
  return {
    state,
    repo: {
      kind: "local" as const,
      getProfile: async () => null,
      listLessons: async (userId: string) => state.lessons.filter((l) => l.userId === userId),
      getLesson: async (userId: string, id: string) => state.lessons.find((l) => l.userId === userId && l.id === id) ?? null,
      createLesson: async () => ({}),
      updateLesson: async () => ({}),
      listResources: async () => [],
      getResource: async () => null,
      createResource: async () => ({}),
      updateResource: async () => ({}),
      listBankTexts: async () => [],
      addLessonDocument: async () => ({}),
      logGeneration: async () => ({}),
    },
  };
});
/* المستودع مُحاكى (السياق فقط) — المزود حقيقي تمامًا كما هو */
vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));

import { BENCHMARK_CASES, GOOD_CASES, gradeToLevel, subjectName, BENCHMARK_VERSION } from "./cases";
import { runBenchmarkCase, summarize, renderReportMarkdown } from "./harness";
import type { CorrectionRecord } from "@/prompts/correction";

const RUNS = Number(process.env.BENCHMARK_RUNS ?? 2);

describe.skipIf(process.env.BENCHMARK_LIVE !== "1")("Benchmark — الوضع الحي ضد المزود الحقيقي", () => {
  it("الحالات السليمة عبر سلسلة المزود الفعلية — بيانات خام بلا ترتيب", { timeout: 3_600_000 }, async () => {
    expect(GOOD_CASES.length).toBe(14);
    const results = [];
    for (const kase of GOOD_CASES) {
      const userId = `bench-live-${kase.id}`;
      let chainLessonId: string | undefined;
      if (kase.seed?.corrections) {
        const lesson = {
          id: `chain-${kase.id}`,
          userId,
          title: kase.anchor.lessonTitle,
          meta: {
            country: "الجزائر", cycle: "التعليم المتوسط",
            level: gradeToLevel[kase.grade], subject: subjectName[kase.subject],
            unit: kase.anchor.segment ?? "", sequence: kase.anchor.lessonTitle ?? "",
            title: kase.anchor.lessonTitle ?? "", durationMin: 55,
            corrections: kase.seed.corrections.map((c, i): CorrectionRecord => ({
              id: `bc-${i}`, assessmentId: "live-assessment", assessmentTitle: "الفرض",
              studentName: c.studentName, maxPoints: 20,
              result: {
                relevanceScore: c.scores[0], relevanceNote: "", toolsScore: c.scores[1], toolsNote: "",
                coherenceScore: c.scores[2], coherenceNote: "", masteryScore: c.scores[3], masteryNote: "",
                totalScore: c.scores.reduce((a, b) => a + b, 0), feedback: "", strengths: [], improvements: [], teacherPrivateNote: "",
              },
              createdAt: new Date().toISOString(),
            })),
          },
          objectives: null, strategy: null, status: "complete",
        };
        repoMock.state.lessons.push(lesson);
        chainLessonId = lesson.id;
      }
      for (let run = 1; run <= RUNS; run++) {
        const r = await runBenchmarkCase(kase, { run, userId, chainLessonId });
        results.push(r);
        console.log(
          `[LIVE] ${r.caseId} | run=${r.run} | ${r.provider}/${r.model} | pedagogy=${r.metrics.pedagogical} | needsReview=${r.needsReview} | latency=${r.latencyMs}ms${r.error ? ` | ERROR=${r.error}` : ""}`,
        );
      }
    }
    console.log("\\n===== LIVE BENCHMARK REPORT =====");
    console.log(renderReportMarkdown(results));
    console.log("===== END LIVE REPORT =====");
    /* بلا ترتيب ولا درجة — فقط اكتمال البيانات */
    expect(results.length).toBe(GOOD_CASES.length * RUNS);
    expect(results.every((r) => r.version === BENCHMARK_VERSION)).toBe(true);
    void summarize(results);
    void BENCHMARK_CASES;
  });
});
