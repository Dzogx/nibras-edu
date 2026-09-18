import { describe, expect, it, vi } from "vitest";
import { writeFileSync, mkdirSync } from "fs";
import { join } from "path";

/* ============================================================
 * P3 — Live Benchmark: نفس 20 حالة versioned عبر مسار التوليد الحقيقي
 * التشغيل: BENCHMARK_LIVE=1 npx vitest run src/services/benchmark/live.test.ts
 *
 * قواعد صارمة:
 * - المزود الحقيقي كما هو (بلا أي تعديل) — المزود المستخدم في الإنتاج نفسه.
 * - سقوط صامت إلى المحاكاة ممنوع: أي تشغيل انتهى بمزود تجريبي يسجل
 *   LIVE_PROVIDER_UNAVAILABLE ولا يُحتسب نتيجة حية.
 * - التكرارية: ما يجوز أن يختلف (الصياغة) يقاس منفصلًا عما يجب ألا يختلف
 *   (القرارات الحتمية: تحقق/نطاق/مصدر/دورة حياة/بوابة).
 * ============================================================ */

/* vitest لا يحمّل .env.local (Next يفعل)، واستيرادات ES تُنفَّذ قبل جسم
   الملف — فالتحميل داخل vi.hoisted يجري قبل تهيئة config/ai وسلسلة
   المزود، فتُقرأ مفاتيح الإنتاج نفسها في الوضع الحي */
vi.hoisted(() => {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    console.warn("[LIVE] .env.local غير موجود — قد يسقط المزود إلى المحاكاة ويسجل LIVE_PROVIDER_UNAVAILABLE");
  }
});

const repoMock = vi.hoisted(() => {
  const state = { lessons: [] as Record<string, unknown>[] };
  return {
    state,
    repo: {
      kind: "local" as const,
      getProfile: async () => null,
      listLessons: async (userId: string) => state.lessons.filter((l) => l.userId === userId),
      getLesson: async (userId: string, id: string) => state.lessons.find((l) => l.userId === userId && l.id === id) ?? null,
      createLesson: async () => ({}), updateLesson: async () => ({}),
      listResources: async () => [], getResource: async () => null,
      createResource: async () => ({}), updateResource: async () => ({}),
      listBankTexts: async () => [], addLessonDocument: async () => ({}), logGeneration: async () => ({}),
    },
  };
});
/* المستودع مُحاكى (سياق المعلم/التصحيحات) — المزود حقيقي تمامًا كما في الإنتاج */
vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));

import { BENCHMARK_CASES, BENCHMARK_VERSION, gradeToLevel, subjectName } from "./cases";
import { runBenchmarkCase, type BenchmarkRunInfo } from "./harness";
import { checkQuestionScope, prepareScopeCheck } from "@/services/scope-checker";
import type { CorrectionRecord } from "@/prompts/correction";
import type { BenchmarkRunResult } from "./harness";

const RUNS = Number(process.env.BENCHMARK_RUNS ?? 2);
/* مرشح اختياري: BENCHMARK_ONLY=id1,id2 لإعادة تشغيل حالات بعينها */
const ONLY = (process.env.BENCHMARK_ONLY ?? "").split(",").map((x) => x.trim()).filter(Boolean);
const IS_DEMO = (info: BenchmarkRunInfo) =>
  /demo|template/i.test(info.provider) || /template|demo/i.test(info.model);

interface LiveRunRecord {
  case_id: string;
  run_id: number;
  provider: string;
  model: string;
  generator: string;
  subject: string;
  level: string;
  document_type: string;
  validation_result: "passed" | "needs_review" | "error" | "LIVE_PROVIDER_UNAVAILABLE";
  lifecycle_status: string;
  needsReview: boolean;
  validation_issues: string[];
  bloom: { matches: number; mismatches: number; uncertain: number };
  scope: { in_scope: number; out_of_scope: number; uncertain: number };
  provenance_status: string;
  latency_ms: number;
  failure_error?: string;
}

function scopeOf(data: unknown, kase: (typeof BENCHMARK_CASES)[number]): { in_scope: number; out_of_scope: number; uncertain: number } {
  const questions = ((data as { questions?: unknown[] })?.questions ?? []) as { text?: string; document?: string; subject?: string }[];
  const prepared = prepareScopeCheck({
    level: kase.anchor.level,
    subject: kase.anchor.subject,
    lessonTitle: kase.anchor.lessonTitle ?? "",
    segment: kase.anchor.segment,
  });
  const counts = { in_scope: 0, out_of_scope: 0, uncertain: 0 };
  for (const q of questions) {
    if (!q.text) continue;
    const r = checkQuestionScope({ text: q.text, document: q.document, subject: q.subject }, prepared.ctx, prepared.pool, prepared.index, prepared.cross);
    counts[r.verdict] += 1;
  }
  return counts;
}

function bloomOf(issues: string[]): { matches: number; mismatches: number; uncertain: number } {
  /* من قضايا التحقق نستخرج تدقيق بلوم (مسبوق بـ«بلوم:») */
  const bloomIssues = issues.filter((i) => i.includes("بلوم"));
  return {
    matches: -1, /* غير متاح كسجل منفصل في القضايا — يُستنتج من العدد */
    mismatches: bloomIssues.filter((i) => i.includes("تعارض واضح")).length,
    uncertain: bloomIssues.filter((i) => !i.includes("تعارض واضح")).length,
  };
}

describe.skipIf(process.env.BENCHMARK_LIVE !== "1")("P3 — Live Benchmark (المزود الحقيقي)", () => {
  it("تشغيل حي كامل مع تسجيل دقيق وقياس التكرارية", { timeout: 3_600_000 }, async () => {
    const records: LiveRunRecord[] = [];
    const deterministicKeys = new Map<string, string>();

    const selected = ONLY.length ? BENCHMARK_CASES.filter((k) => ONLY.includes(k.id)) : BENCHMARK_CASES;
    const saveRecords = () => {
      mkdirSync(join(process.cwd(), "docs/benchmark/data"), { recursive: true });
      writeFileSync(
        join(process.cwd(), "docs/benchmark/data/p3-live-runs.json"),
        JSON.stringify({ version: BENCHMARK_VERSION, runs: RUNS, generatedAt: new Date().toISOString(), records }, null, 2),
        "utf8",
      );
    };

    for (const kase of selected) {
      const userId = `bench-live-${kase.id}`;
      let chainLessonId: string | undefined;

      if (kase.seed?.corrections) {
        const lesson = {
          id: `chain-${kase.id}`, userId,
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

      for (let runId = 1; runId <= RUNS; runId++) {
        let info: BenchmarkRunInfo | undefined;
        let result: BenchmarkRunResult | undefined;
        let failure: string | undefined;
        try {
          result = await runBenchmarkCase(kase, {
            run: runId,
            userId,
            chainLessonId,
            onRun: (i) => { info = i; },
          });
        } catch (error) {
          failure = error instanceof Error ? error.message.slice(0, 200) : String(error).slice(0, 200);
        }

        /* كشف السقوط الصامت إلى المحاكاة — ممنوع احتسابه حيًا */
        if (info && IS_DEMO(info)) {
          records.push({
            case_id: kase.id, run_id: runId, provider: info.provider, model: info.model,
            generator: String(kase.generator), subject: kase.subject, level: kase.grade,
            document_type: kase.expected.schema,
            validation_result: "LIVE_PROVIDER_UNAVAILABLE",
            lifecycle_status: "n/a", needsReview: false, validation_issues: [],
            bloom: { matches: 0, mismatches: 0, uncertain: 0 },
            scope: { in_scope: 0, out_of_scope: 0, uncertain: 0 },
            provenance_status: "n/a", latency_ms: info.latencyMs,
            failure_error: "انتهى التشغيل بمزود تجريبي (سقوط السلسلة) — لا يُحتسب نتيجة حية",
          });
          continue;
        }

        /* خطأ داخلي التقطته runBenchmarkCase (لا ترمي استثناء) */
        const internalError = result && !result.metrics.structural ? (result as { error?: string }).error : undefined;
        const rec: LiveRunRecord = {
          case_id: kase.id,
          run_id: runId,
          provider: info?.provider ?? "error",
          model: info?.model ?? "error",
          generator: String(kase.generator),
          subject: kase.subject,
          level: kase.grade,
          document_type: kase.expected.schema,
          validation_result: failure || internalError ? "error" : result?.metrics.pedagogical ? "passed" : "needs_review",
          lifecycle_status: failure || internalError ? "error" : result?.metrics.pedagogical ? "validated" : "needs_review",
          needsReview: failure ? true : Boolean(result && !result.metrics.pedagogical),
          validation_issues: info?.issues ?? [failure ?? internalError ?? "no issues recorded"],
          bloom: bloomOf(info?.issues ?? []),
          scope: info ? scopeOf(info.data, kase) : { in_scope: 0, out_of_scope: 0, uncertain: 0 },
          provenance_status: (info?.provenance.matchingStatus as string) ?? "n/a",
          latency_ms: info?.latencyMs ?? 0,
          failure_error: failure ?? internalError,
        };
        records.push(rec);
        /* حفظ تدريجي: أي مهلة أو انقطاع لا يفقد السجل */
        saveRecords();

        /* مفتاح القرار الحتمي للتكرارية (يجب ألا يختلف بين التشغيلات) */
        const key = JSON.stringify({
          v: rec.validation_result,
          prov: rec.provenance_status,
          scope: rec.scope,
          constraints: result?.constraints.map((c) => `${c.id}:${c.pass ? 1 : 0}`) ?? [],
        });
        const prev = deterministicKeys.get(kase.id);
        if (prev === undefined) deterministicKeys.set(kase.id, key);
        else if (prev !== key) deterministicKeys.set(kase.id, `${prev}||DIVERGED||${key}`);

        console.log(
          `[LIVE] ${kase.id} #${runId} | ${rec.provider}/${rec.model} | ${rec.validation_result} | scope=${JSON.stringify(rec.scope)} | prov=${rec.provenance_status} | ${rec.latency_ms}ms${rec.failure_error ? ` | ERR=${rec.failure_error}` : ""}`,
        );
      }
    }

    saveRecords();

    /* ملخص خام */
    const live = records.filter((r) => r.validation_result !== "LIVE_PROVIDER_UNAVAILABLE");
    const unavailable = records.filter((r) => r.validation_result === "LIVE_PROVIDER_UNAVAILABLE");
    const errors = records.filter((r) => r.validation_result === "error");
    const passed = live.filter((r) => r.validation_result === "passed");
    const needsReview = live.filter((r) => r.validation_result === "needs_review");
    const diverged = [...deterministicKeys.entries()].filter(([, v]) => v.includes("DIVERGED"));
    console.log("===== P3 LIVE SUMMARY =====");
    console.log(`total runs: ${records.length} | live: ${live.length} | unavailable(demo-fallback): ${unavailable.length} | errors: ${errors.length}`);
    console.log(`passed: ${passed.length} | needs_review: ${needsReview.length}`);
    console.log(`deterministic-decision divergence across runs: ${diverged.length}${diverged.length ? " → " + diverged.map(([id]) => id).join("، ") : ""}`);
    console.log(`latency avg: ${live.length ? Math.round(live.reduce((a, r) => a + r.latency_ms, 0) / live.length) : 0}ms | max: ${live.length ? Math.max(...live.map((r) => r.latency_ms)) : 0}ms`);
    console.log("===== END P3 LIVE SUMMARY =====");

    expect(records.length).toBe(selected.length * RUNS);
    expect(BENCHMARK_VERSION).toBe("nibras-pedagogical-bench-v2");
  });
});
