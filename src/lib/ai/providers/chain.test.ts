import { afterEach, describe, expect, it } from "vitest";
import { createFallbackChainProvider } from "./chain";
import { demoProvider } from "./demo";
import { AIError, type AIProvider, type AIRequest, type AIResult } from "../provider";
import { getAIStatus, resolveAIProvider } from "../index";
import { z } from "zod";

/* ============================================================
 * اختبارات سلسلة المزوددين مع التجاوز التلقائي
 * ============================================================ */

function fakeProvider(
  name: string,
  behavior: "ok" | "fail",
  failCode = "AI_RATE_LIMIT",
): AIProvider {
  return {
    name,
    model: `model-${name}`,
    isDemo: false,
    async complete<T>(req: AIRequest<T>): Promise<AIResult<T>> {
      if (behavior === "fail") {
        throw new AIError(`${name} فشل`, failCode);
      }
        // نعيد بيانات وفق مخطط مهمة strategy — يكفي إثبات من أجاب
        const data = { strategy: name, rationale: "اختبار" } as unknown as T;
      return {
        data,
        provider: name,
        model: `model-${name}`,
        isDemo: false,
        usage: { inputTokens: 1, outputTokens: 1 },
        attempts: 1,
        durationMs: 5,
        _req: req,
      } as AIResult<T>;
    },
  };
}

const sampleRequest: AIRequest<{ strategy: string; rationale?: string }> = {
  task: "strategy",
  system: "اختبار",
  user: "اختبار",
  schema: z.object({ strategy: z.string(), rationale: z.string().default("") }),
};

describe("سلسلة التجاوز التلقائي", () => {
  it("المزود الأول السليم يجيب مباشرة", async () => {
    const chain = createFallbackChainProvider(
      [fakeProvider("groq", "ok"), fakeProvider("gemini", "ok")],
      demoProvider,
    );
    const result = await chain.complete(sampleRequest);
    expect(result.provider).toBe("groq");
    expect(result.isDemo).toBe(false);
  });

  it("فشل الأول ينتقل إلى الثاني تلقائيًا", async () => {
    const chain = createFallbackChainProvider(
      [fakeProvider("groq", "fail", "AI_RATE_LIMIT"), fakeProvider("gemini", "ok")],
      demoProvider,
    );
    const result = await chain.complete(sampleRequest);
    expect(result.provider).toBe("gemini");
  });

  it("فشل الجميع يسقط على المحرك التجريبي (شبكة الأمان)", async () => {
    const chain = createFallbackChainProvider(
      [fakeProvider("groq", "fail"), fakeProvider("gemini", "fail", "AI_AUTH_ERROR")],
      demoProvider,
    );
    // المحرك التجريبي يحتاج مدخلات مهيكلة — نمرر مدخلات صالحة لمهمة strategy
    const result = await chain.complete({
      ...sampleRequest,
      input: {
        meta: {
          country: "الجزائر",
          cycle: "التعليم المتوسط",
          level: "السنة الأولى متوسط",
          subject: "التاريخ",
          unit: "الوثائق التاريخية",
          title: "دراسة الآثار",
          durationMin: 55,
        },
      },
    });
    expect(result.provider).toBe("demo");
    expect(result.isDemo).toBe(true);
  });

  it("سلسلة فارغة = المحرك التجريبي مباشرة", () => {
    const chain = createFallbackChainProvider([], demoProvider);
    expect(chain.isDemo).toBe(true);
    expect(chain.name).toBe("demo");
  });
});

describe("حالة المزوددين", () => {
  const ORIGINAL = { ...process.env };

  afterEach(() => {
    // إرجاع البيئة كما كانت
    for (const key of [
      "GROQ_API_KEY",
      "GEMINI_API_KEY",
      "GITHUB_MODELS_TOKEN",
      "OPENAI_API_KEY",
      "ANTHROPIC_API_KEY",
    ]) {
      if (ORIGINAL[key] === undefined) delete process.env[key];
      else process.env[key] = ORIGINAL[key];
    }
  });

  it("بلا مفاتيح: وضع تجريبي وسلسلة فارغة", () => {
    delete process.env.GROQ_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GITHUB_MODELS_TOKEN;
    delete process.env.OPENAI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;

    const status = getAIStatus();
    expect(status.mode).toBe("demo");
    expect(status.chain.length).toBe(0);
    expect(status.primary).toBeNull();
    expect(resolveAIProvider().isDemo).toBe(true);
  });

  it("Groq + Gemini: سلسلة مرتبة والأساسي groq", () => {
    process.env.GROQ_API_KEY = "gsk_test";
    process.env.GEMINI_API_KEY = "AIza_test";
    delete process.env.GITHUB_MODELS_TOKEN;
    delete process.env.OPENAI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;

    const status = getAIStatus();
    expect(status.mode).toBe("live");
    expect(status.primary).toBe("groq");
    expect(status.chain.map((p) => p.id)).toEqual(["groq", "gemini"]);
    expect(resolveAIProvider().isDemo).toBe(false);
  });

  it("حل السلسلة يرتجع مزودًا اسمه chain:الأول", () => {
    process.env.GROQ_API_KEY = "gsk_test";
    const provider = resolveAIProvider();
    expect(provider.name).toBe("chain:groq");
    delete process.env.GROQ_API_KEY;
  });
});
