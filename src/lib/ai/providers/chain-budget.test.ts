import { describe, expect, it } from "vitest";
import { createFallbackChainProvider, type ChainTrace } from "./chain";
import { AIError, type AIProvider, type AIRequest, type AIResult } from "../provider";
import { z } from "zod";

/* ============================================================
 * ميزانية السلسلة الزمنية — الأدلة التي تنقص التشخيص القديم:
 * من استهلك الوقت، ولماذا انتقلنا، وهل بقي وقت للمزوّد التالي.
 * (لا تعدّل الاختبارات القائمة — إضافات فقط)
 * ============================================================ */

const req: AIRequest<{ ok: string }> = {
  task: "strategy",
  system: "s",
  user: "u",
  schema: z.object({ ok: z.string() }),
};

function okProvider(name: string, delayMs = 0): AIProvider {
  return {
    name,
    model: `m-${name}`,
    isDemo: false,
    async complete<T>(r: AIRequest<T>): Promise<AIResult<T>> {
      if (delayMs) await new Promise((res) => setTimeout(res, delayMs));
      return {
        data: { ok: name } as unknown as T,
        provider: name,
        model: `m-${name}`,
        isDemo: false,
        usage: { inputTokens: 1, outputTokens: 1 },
        attempts: 1,
        durationMs: delayMs,
        _timeout: r.timeoutMs,
      } as AIResult<T>;
    },
  };
}

/** يحاكي مزوّدًا حقيقيًا: يلتزم بالسقف الممرَّر ويُطلق AI_TIMEOUT */
function slowProvider(name: string, actualMs: number): AIProvider {
  return {
    name,
    model: `m-${name}`,
    isDemo: false,
    async complete<T>(r: AIRequest<T>): Promise<AIResult<T>> {
      const cap = r.timeoutMs ?? actualMs;
      const wait = Math.min(actualMs, cap);
      await new Promise((res) => setTimeout(res, wait));
      if (wait < actualMs) throw new AIError("انتهت المهلة", "AI_TIMEOUT");
      return {
        data: { ok: name } as unknown as T,
        provider: name,
        model: `m-${name}`,
        isDemo: false,
        usage: { inputTokens: 1, outputTokens: 1 },
        attempts: 1,
        durationMs: wait,
      } as AIResult<T>;
    },
  };
}

const demoLike: AIProvider = {
  name: "demo",
  model: "template-engine-v1",
  isDemo: true,
  async complete<T>(): Promise<AIResult<T>> {
    return {
      data: { ok: "demo" } as unknown as T,
      provider: "demo",
      model: "template-engine-v1",
      isDemo: true,
      usage: { inputTokens: 0, outputTokens: 0 },
      attempts: 1,
      durationMs: 1,
    };
  },
};

describe("ميزانية السلسلة — مهلة إجمالية ومهلة لكل مزوّد", () => {
  it("السقف يُمرَّر إلى المزوّد فعليًا (إلغاء الرحلة لا سباق وعود)", async () => {
    const chain = createFallbackChainProvider([okProvider("groq")], demoLike, {
      budgetMs: 50_000,
      providerTimeoutMs: 12_000,
    });
    const r = (await chain.complete(req)) as unknown as { _timeout: number };
    expect(r._timeout).toBe(12_000);
  });

  it("مزوّد بطيء يستهلك سقفه ثم ينتقل للتالي بسبب timeout", async () => {
    const traces: ChainTrace[] = [];
    const chain = createFallbackChainProvider(
      [slowProvider("slow", 10_000), okProvider("gemini")],
      demoLike,
      {
        budgetMs: 50_000,
        providerTimeoutMs: 200,
        observer: (t) => traces.push(t),
      },
    );
    const result = await chain.complete(req);
    expect(result.provider).toBe("gemini");
    const [first, second] = traces[0]!.attempts;
    expect(first!.provider).toBe("slow");
    expect(first!.outcome).toBe("timeout");
    expect(second!.outcome).toBe("success");
    expect(traces[0]!.producedBy).toBe("gemini");
    expect(traces[0]!.usedSafetyNet).toBe(false);
  });

  it("الميزانية الإجمالية تحكم: لا يُمنح مزوّد أكثر مما بقي منها", async () => {
    const traces: ChainTrace[] = [];
    const chain = createFallbackChainProvider([okProvider("groq")], demoLike, {
      budgetMs: 9_000,
      providerTimeoutMs: 60_000,
      observer: (t) => traces.push(t),
    });
    await chain.complete(req);
    // السقف الممنوح = الباقي من الميزانية، لا مهلة المزوّد الكاملة
    expect(traces[0]!.attempts[0]!.grantedMs).toBeLessThanOrEqual(9_000);
    expect(traces[0]!.attempts[0]!.grantedMs).toBeGreaterThan(8_000);
  });

  it("نفاد الميزانية يُسجَّل صراحةً بدل تجاهل المزوّد بصمت", async () => {
    const traces: ChainTrace[] = [];
    const chain = createFallbackChainProvider(
      [slowProvider("slow", 10_000), okProvider("gemini")],
      demoLike,
      {
        budgetMs: 8_200, // فوق الحد الأدنى بقليل: مزوّد واحد ثم ينفد
        providerTimeoutMs: 300,
        observer: (t) => traces.push(t),
      },
    );
    await chain.complete(req);
    const outcomes = traces[0]!.attempts.map((a) => `${a.provider}:${a.outcome}`);
    // الأول أخذ ميزانية السلسلة كلها، والثاني لم يبقَ له ما يكفي
    expect(outcomes[0]).toBe("slow:timeout");
    expect(outcomes).toContain("gemini:budget_exhausted");
    expect(traces[0]!.usedSafetyNet).toBe(true);
  });

  it("تصنيف أسباب الانتقال: مصادقة / حد معدل / مخطط", async () => {
    for (const [code, expected] of [
      ["AI_AUTH_ERROR", "auth"],
      ["AI_RATE_LIMIT", "rate_limit"],
      ["AI_VALIDATION_ERROR", "validation"],
      ["AI_PROVIDER_ERROR", "server"],
    ] as const) {
      const traces: ChainTrace[] = [];
      const failing: AIProvider = {
        name: "p",
        model: "m",
        isDemo: false,
        async complete<T>(): Promise<AIResult<T>> {
          throw new AIError("فشل", code);
        },
      };
      const chain = createFallbackChainProvider([failing, okProvider("next")], demoLike, {
        budgetMs: 20_000,
        providerTimeoutMs: 5_000,
        observer: (t) => traces.push(t),
      });
      await chain.complete(req);
      expect(traces[0]!.attempts[0]!.transitionReason).toBe(expected);
      expect(traces[0]!.attempts[0]!.errorCode).toBe(code);
    }
  });

  it("المراقب لا يُسقط التوليد لو أخطأ", async () => {
    const chain = createFallbackChainProvider([okProvider("groq")], demoLike, {
      observer: () => {
        throw new Error("مراقب معطوب");
      },
    });
    const result = await chain.complete(req);
    expect(result.provider).toBe("groq");
  });

  it("المهلة الإجمالية أقل من maxDuration بهامش أمان", async () => {
    // القاعدة التي كُسرت في الإنتاج: 240 ث × 3 استدعاءات مقابل سقف 300 ث
    const { CHAIN_BUDGET_MS, PROVIDER_TIMEOUT_MS, MIN_PROVIDER_MS } = await import("./chain");
    expect(CHAIN_BUDGET_MS).toBeLessThan(300_000);
    expect(300_000 - CHAIN_BUDGET_MS).toBeGreaterThanOrEqual(60_000); // هامش ≥ 60 ث
    expect(PROVIDER_TIMEOUT_MS).toBeLessThan(CHAIN_BUDGET_MS);
    expect(MIN_PROVIDER_MS).toBeLessThan(PROVIDER_TIMEOUT_MS);
  });

  it("كل مزوّد شبكي يمرّر السقف إلى fetchWithTimeout (لا مهلة ميتة)", async () => {
    const { readFileSync } = await import("node:fs");
    for (const f of ["src/lib/ai/providers/openai.ts", "src/lib/ai/providers/anthropic.ts"]) {
      const src = readFileSync(f, "utf8");
      expect(src, `${f}: req.timeoutMs غير ممرَّر`).toContain("req.timeoutMs");
    }
  });

  it("وصف التتبع لا يحمل ما يشبه مفتاحًا", async () => {
    const { describeTraceForTest } = await import("@/services/ai-trace");
    const trace = {
      attempts: [
        {
          provider: "groq",
          model: "openai/gpt-oss-120b",
          startedAt: 0,
          durationMs: 60_001,
          outcome: "timeout" as const,
          transitionReason: "timeout" as const,
          grantedMs: 60_000,
          errorCode: "AI_TIMEOUT",
        },
        {
          provider: "gemini",
          model: "gemini-3.5-flash",
          startedAt: 60_001,
          durationMs: 41_000,
          outcome: "success" as const,
          transitionReason: null,
          grantedMs: 60_000,
          errorCode: null,
        },
      ],
      totalDurationMs: 101_001,
      budgetMs: 230_000,
      producedBy: "gemini",
      usedSafetyNet: false,
      budgetLeftMs: 128_999,
    };
    const line = describeTraceForTest(trace, true);
    expect(line).toContain("groq/timeout");
    expect(line).toContain("gemini/success");
    expect(line).not.toMatch(/sk-|gsk_|ghp_|AIza|Bearer/i);
    expect(line.length).toBeLessThanOrEqual(480);
  });
});
