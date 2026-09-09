import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";

/* ============================================================
 * طبقة OpenRouter الاحتياطية — تنويع فشل مجاني داخل السلسلة
 * الإعدادات تُقرأ عند تحميل الوحدة: نعيد التحميل لكل سيناريو.
 * ============================================================ */

const ENV_KEYS = [
  "OPENAI_API_KEY",
  "OPENAI_BASE_URL",
  "OPENAI_MODEL",
  "OPENROUTER_FALLBACK_MODEL",
  "GROQ_API_KEY",
  "GEMINI_API_KEY",
  "VERCEL_AI_GATEWAY_KEY",
  "GITHUB_MODELS_TOKEN",
  "ANTHROPIC_API_KEY",
] as const;

async function loadAI() {
  vi.resetModules();
  return import("@/lib/ai/index");
}

beforeEach(() => {
  for (const k of ENV_KEYS) delete process.env[k];
});

afterEach(() => {
  for (const k of ENV_KEYS) delete process.env[k];
});

describe("طبقة OpenRouter الاحتياطية", () => {
  it("مع وسيط OpenRouter: تُدرَج طبقة ثانية بنموذج مختلف بعد الأساسي مباشرة", async () => {
    process.env.OPENAI_API_KEY = "or-test-key";
    process.env.OPENAI_BASE_URL = "https://openrouter.ai/api/v1";
    process.env.OPENAI_MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free";

    const { getAIStatus } = await loadAI();
    const ids = getAIStatus().chain.map((p) => p.id);

    expect(ids).toContain("openai");
    expect(ids).toContain("openai_fallback");
    expect(ids.indexOf("openai_fallback")).toBe(ids.indexOf("openai") + 1);
  });

  it("مع OpenAI الحقيقي (ليس وسيطًا): لا طبقة احتياطية", async () => {
    process.env.OPENAI_API_KEY = "sk-test";

    const { getAIStatus } = await loadAI();
    const ids = getAIStatus().chain.map((p) => p.id);

    expect(ids).toContain("openai");
    expect(ids).not.toContain("openai_fallback");
  });

  it("قابلة للتعطيل: مطابقة النموذجين تلغيها", async () => {
    process.env.OPENAI_API_KEY = "or-test-key";
    process.env.OPENAI_BASE_URL = "https://openrouter.ai/api/v1";
    process.env.OPENAI_MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free";
    process.env.OPENROUTER_FALLBACK_MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free";

    const { getAIStatus } = await loadAI();
    expect(getAIStatus().chain.map((p) => p.id)).not.toContain("openai_fallback");
  });

  it("نموذج الطبقة قابل للتخصيص بمتغير البيئة", async () => {
    process.env.OPENAI_API_KEY = "or-test-key";
    process.env.OPENAI_BASE_URL = "https://openrouter.ai/api/v1";
    process.env.OPENROUTER_FALLBACK_MODEL = "nousresearch/hermes-4-70b";

    const { getAIStatus } = await loadAI();
    const fallback = getAIStatus().chain.find((p) => p.id === "openai_fallback");
    expect(fallback?.model).toBe("nousresearch/hermes-4-70b");
  });

  it("بلا أي مفاتيح: الوضع التجريبي", async () => {
    const { getAIStatus } = await loadAI();
    expect(getAIStatus().mode).toBe("demo");
    expect(getAIStatus().chain).toHaveLength(0);
  });
});
