/**
 * اختبارات PR-ai-concurrency-limit.
 *
 * الهدف المُعلن من الأستاذ: «groq=7 / demo=0 بدل groq=4 / demo=3».
 * سبب السقوط كان تجاوز حدّ المزود المجاني عند إطلاق ~7 مهام دفعة واحدة،
 * وهذه الاختبارات تُثبت أن السقف مطبَّق فعلًا على **السلسلة** لا على أداة
 * مساعدة معزولة — وإلا كان الاختبار يقيس شيئًا غير ما يعمل في الإنتاج.
 */
import { describe, it, expect } from "vitest";
import { z } from "zod";
import {
  AI_MAX_CONCURRENCY,
  aiConcurrencyStats,
  createLimiter,
  sanitizeConcurrency,
} from "./concurrency";
import { createFallbackChainProvider } from "./providers/chain";
import type { AIProvider, AIRequest, AIResult } from "./provider";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ── عداد التزامن الفعلي ─────────────────────────────────────────────── */
function makeTracker() {
  let active = 0;
  let peak = 0;
  return {
    enter() {
      active += 1;
      peak = Math.max(peak, active);
    },
    exit() {
      active -= 1;
    },
    get active() {
      return active;
    },
    get peak() {
      return peak;
    },
  };
}
type Tracker = ReturnType<typeof makeTracker>;

function trackingProvider(name: string, tracker: Tracker, delayMs = 25): AIProvider {
  return {
    name,
    model: `model-${name}`,
    isDemo: false,
    async complete<T>(req: AIRequest<T>): Promise<AIResult<T>> {
      tracker.enter();
      try {
        await sleep(delayMs);
        return {
          data: { strategy: name } as unknown as T,
          provider: name,
          model: `model-${name}`,
          isDemo: false,
          usage: { inputTokens: 1, outputTokens: 1 },
          attempts: 1,
          durationMs: delayMs,
          _req: req,
        } as AIResult<T>;
      } finally {
        tracker.exit();
      }
    },
  };
}

const sampleRequest: AIRequest<{ strategy: string; rationale?: string }> = {
  task: "strategy",
  system: "اختبار",
  user: "اختبار",
  schema: z.object({ strategy: z.string(), rationale: z.string().default("") }),
};

describe("1-3) sanitizeConcurrency — لا استثناء من إعداد بيئي خاطئ", () => {
  it("1. يقبل القيم الصالحة (مقرَّبة لأسفل)", () => {
    expect(sanitizeConcurrency(3)).toBe(3);
    expect(sanitizeConcurrency(2.7)).toBe(2);
    expect(sanitizeConcurrency(1)).toBe(1);
    expect(sanitizeConcurrency(10)).toBe(10);
  });

  it("2. يرفض ما دون 1 وغير الرقمية → يعود إلى البديل", () => {
    expect(sanitizeConcurrency(0)).toBe(3);
    expect(sanitizeConcurrency(-5)).toBe(3);
    expect(sanitizeConcurrency(NaN)).toBe(3);
    expect(sanitizeConcurrency(Number("ليس رقمًا"))).toBe(3);
    expect(sanitizeConcurrency(0, 1)).toBe(1);
  });

  it("3. السقف الافتراضي في المشروع = 3", () => {
    expect(AI_MAX_CONCURRENCY).toBe(3);
    expect(aiConcurrencyStats().concurrency).toBe(3);
  });
});

describe("4-7) createLimiter — السلوك", () => {
  it("4. لا يتجاوز السقف مهما كثرت المهام", async () => {
    const t = makeTracker();
    const limit = createLimiter(3);
    const results = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        limit(async () => {
          t.enter();
          await sleep(15);
          t.exit();
          return i;
        }),
      ),
    );
    expect(results).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(t.peak).toBeLessThanOrEqual(3);
    expect(t.peak).toBeGreaterThan(1); /* ليس تسلسلًا زائفًا */
    expect(t.active).toBe(0); /* لا فتحة عالقة */
  });

  it("5. السقف 1 يُسلسِل تمامًا", async () => {
    const t = makeTracker();
    const limit = createLimiter(1);
    await Promise.all(
      Array.from({ length: 5 }, () =>
        limit(async () => {
          t.enter();
          await sleep(5);
          t.exit();
        }),
      ),
    );
    expect(t.peak).toBe(1);
  });

  it("6. الخطأ ينتشر ولا يحجز الفتحة (لا تسريب)", async () => {
    const limit = createLimiter(2);
    await expect(
      limit(async () => {
        throw new Error("فشل مقصود");
      }),
    ).rejects.toThrow("فشل مقصود");

    const t = makeTracker();
    const after = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        limit(async () => {
          t.enter();
          await sleep(5);
          t.exit();
          return i;
        }),
      ),
    );
    expect(after).toEqual([0, 1, 2, 3, 4, 5]);
    expect(limit.pendingCount).toBe(0);
  });

  it("7. كل مهمة تُنفَّذ مرة واحدة بالضبط", async () => {
    const limit = createLimiter(3);
    const calls: number[] = [];
    await Promise.all(
      Array.from({ length: 9 }, (_, i) =>
        limit(async () => {
          calls.push(i);
        }),
      ),
    );
    expect(calls).toHaveLength(9);
    expect(new Set(calls).size).toBe(9);
  });
});

describe("8-10) التوصيل الفعلي: سلسلة المزودين تحت السقف", () => {
  it("8. 9 مهام متزامنة عبر السلسلة لا تتجاوز السقف أبدًا", async () => {
    const t = makeTracker();
    const chain = createFallbackChainProvider(
      [trackingProvider("groq", t, 25)],
      trackingProvider("demo-net", t, 1),
    );
    const results = await Promise.all(
      Array.from({ length: 9 }, () => chain.complete(sampleRequest)),
    );
    expect(results).toHaveLength(9);
    expect(results.every((r) => r.provider === "groq")).toBe(true);
    expect(t.peak).toBeLessThanOrEqual(AI_MAX_CONCURRENCY);
    expect(t.peak).toBeGreaterThan(1);
  });

  it("9. محاولات التجاوز بين المزودين تشغل الفتحة نفسها (لا تضاعف ضغطًا)", async () => {
    const t = makeTracker();
    const failing: AIProvider = {
      name: "failing",
      model: "m",
      isDemo: false,
      async complete<T>(): Promise<AIResult<T>> {
        t.enter();
        await sleep(10);
        t.exit();
        throw new Error("تجاوز الحدّ");
      },
    };
    const chain = createFallbackChainProvider(
      [failing, trackingProvider("gemini", t, 20)],
      trackingProvider("demo-net", t, 1),
    );
    const results = await Promise.all(
      Array.from({ length: 6 }, () => chain.complete(sampleRequest)),
    );
    /* التجاوز ما زال يعمل: المزود الثاني هو من أجاب */
    expect(results.every((r) => r.provider === "gemini")).toBe(true);
    /* والسقف محترم رغم أن كل مهمة نفّذت استدعاءين */
    expect(t.peak).toBeLessThanOrEqual(AI_MAX_CONCURRENCY);
  });

  it("10. شبكة الأمان تُستدعى داخل الفتحة عند فشل الجميع", async () => {
    const t = makeTracker();
    const failing: AIProvider = {
      name: "failing",
      model: "m",
      isDemo: false,
      async complete<T>(): Promise<AIResult<T>> {
        t.enter();
        t.exit();
        throw new Error("فشل");
      },
    };
    const chain = createFallbackChainProvider(
      [failing],
      trackingProvider("demo-net", t, 5),
    );
    const r = await chain.complete(sampleRequest);
    expect(r.provider).toBe("demo-net");
    expect(t.peak).toBeLessThanOrEqual(AI_MAX_CONCURRENCY);
  });
});
