import { aiConfig } from "@/config/ai";
import { logger } from "@/lib/logger";
import type { AIProvider } from "./provider";
import { demoProvider } from "./providers/demo";
import {
  createOpenAICompatibleProvider,
  createOpenAIProvider,
  createGroqProvider,
  createGeminiProvider,
  createGitHubModelsProvider,
  createVercelGatewayProvider,
} from "./providers/openai";
import { createAnthropicProvider } from "./providers/anthropic";
import { createFallbackChainProvider } from "./providers/chain";

/**
 * حل المزود الحالي حسب الإعدادات والمفاتيح المتوفرة.
 *
 * auto (الافتراضي): سلسلة تجاوز تلقائي بترتيب الأولوية
 *   groq ← gemini ← vercel_gateway ← github ← openai ← anthropic ← المحرك التجريبي
 * أي مزود صريح (openai/groq/…) يعمل منفردًا إن وُجد مفتاحه.
 * تُقرأ المفاتيح في وقت الاستدعاء (لا عند تهيئة الوحدة) ليناسب بيئات النشر.
 */
/** هل الوسيط المتوافق الحالي هو OpenRouter؟ (تُقرأ عند الاستدعاء) */
function isOpenRouterProxy(): boolean {
  return /openrouter\.ai/i.test(aiConfig.openai.baseUrl);
}

/** طبقة OpenRouter الاحتياطية: نموذج مجاني ثانٍ يشتغل بعد الأساسي مباشرة */
function isOpenRouterFallbackActive(): boolean {
  return (
    Boolean(process.env.OPENAI_API_KEY) &&
    isOpenRouterProxy() &&
    aiConfig.openai.openrouterFallbackModel !== "" &&
    aiConfig.openai.openrouterFallbackModel !== aiConfig.openai.model
  );
}

export function resolveAIProvider(): AIProvider {
  const kind = aiConfig.provider;

  if (kind === "demo") return demoProvider;

  const groq = process.env.GROQ_API_KEY ? createGroqProvider() : null;
  const gemini = process.env.GEMINI_API_KEY ? createGeminiProvider() : null;
  const vercelGateway = process.env.VERCEL_AI_GATEWAY_KEY ? createVercelGatewayProvider() : null;
  const github = process.env.GITHUB_MODELS_TOKEN ? createGitHubModelsProvider() : null;
  const openai = process.env.OPENAI_API_KEY ? createOpenAIProvider() : null;
  const anthropic = process.env.ANTHROPIC_API_KEY ? createAnthropicProvider() : null;

  /* تنويع فشل مجاني: عند انقطاع نموذج OpenRouter الأساسي يُجرَّب نموذجه الثاني */
  const openrouterFallback = isOpenRouterFallbackActive()
    ? createOpenAICompatibleProvider({
        id: "openai_fallback",
        label: "OpenRouter — طبقة احتياط",
        baseUrl: aiConfig.openai.baseUrl,
        model: aiConfig.openai.openrouterFallbackModel,
        apiKey: () => process.env.OPENAI_API_KEY,
      })
    : null;

  const byKind = () => {
    switch (kind) {
      case "groq":
        return groq;
      case "gemini":
        return gemini;
      case "vercel_gateway":
        return vercelGateway;
      case "github":
        return github;
      case "openai":
        return openai;
      case "anthropic":
        return anthropic;
      default:
        return null;
    }
  };

  const explicit = byKind();
  if (explicit) return explicit;
  if (kind !== "auto") {
    logger.warn(`AI_PROVIDER=${kind} لكن مفتاحه غير موجود — العودة إلى السلسلة/الوضع التجريبي.`);
  }

  const chain = [
    groq,
    gemini,
    vercelGateway,
    github,
    openai,
    openrouterFallback,
    anthropic,
  ].filter((p): p is AIProvider => p !== null);
  if (chain.length === 0) return demoProvider;
  return createFallbackChainProvider(chain, demoProvider);
}

export function isDemoMode(): boolean {
  return resolveAIProvider().isDemo;
}

/* ============================================================
 * حالة مزوددي الذكاء الاصطناعي — للصفحة التشخيصية
 * ============================================================ */

export interface AIProviderStatus {
  id: string;
  label: string;
  model: string;
  configured: boolean;
  envVar: string;
  setupUrl: string;
  order: number;
}

export interface AIStatus {
  /** وضع التوليد الفعلي: مزود حقيقي أو تجريبي */
  mode: "live" | "demo";
  /** معرّف المزود الأول في السلسلة (الأساسي) */
  primary: string | null;
  /** السلسلة الفعلية بالترتيب (المفعّلون فقط) */
  chain: AIProviderStatus[];
  /** كل المزوددين المدعومين مع حالة التهيئة */
  supported: AIProviderStatus[];
  /** إعداد AI_PROVIDER الحالي */
  providerSetting: string;
}

const PROVIDER_CATALOG: Omit<AIProviderStatus, "configured" | "order">[] = [
  {
    id: "groq",
    label: "Groq",
    model: aiConfig.groq.model,
    envVar: "GROQ_API_KEY",
    setupUrl: "https://console.groq.com/keys",
  },
  {
    id: "gemini",
    label: "Google Gemini",
    model: aiConfig.gemini.model,
    envVar: "GEMINI_API_KEY",
    setupUrl: "https://aistudio.google.com/apikey",
  },
  {
    id: "vercel_gateway",
    label: "Vercel AI Gateway",
    model: aiConfig.vercelGateway.model,
    envVar: "VERCEL_AI_GATEWAY_KEY",
    setupUrl: "https://vercel.com/ai-gateway",
  },
  {
    id: "github",
    label: "GitHub Models",
    model: aiConfig.github.model,
    envVar: "GITHUB_MODELS_TOKEN",
    setupUrl: "https://github.com/marketplace/models",
  },
  {
    id: "openai",
    label: "OpenAI / وسيط متوافق",
    model: aiConfig.openai.model,
    envVar: "OPENAI_API_KEY",
    setupUrl: "https://platform.openai.com/api-keys",
  },
  {
    id: "openai_fallback",
    label: "OpenRouter — طبقة احتياط",
    model: aiConfig.openai.openrouterFallbackModel,
    envVar: "OPENAI_API_KEY",
    setupUrl: "https://openrouter.ai/models",
  },
  {
    id: "anthropic",
    label: "Anthropic",
    model: aiConfig.anthropic.model,
    envVar: "ANTHROPIC_API_KEY",
    setupUrl: "https://console.anthropic.com/settings/keys",
  },
];

function hasKey(id: string): boolean {
  switch (id) {
    case "groq":
      return Boolean(process.env.GROQ_API_KEY);
    case "gemini":
      return Boolean(process.env.GEMINI_API_KEY);
    case "vercel_gateway":
      return Boolean(process.env.VERCEL_AI_GATEWAY_KEY);
    case "github":
      return Boolean(process.env.GITHUB_MODELS_TOKEN);
    case "openai":
      return Boolean(process.env.OPENAI_API_KEY);
    case "openai_fallback":
      return isOpenRouterFallbackActive();
    case "anthropic":
      return Boolean(process.env.ANTHROPIC_API_KEY);
    default:
      return false;
  }
}

export function getAIStatus(): AIStatus {
  const chain: AIProviderStatus[] = [];
  const supported: AIProviderStatus[] = [];
  let order = 0;

  for (const entry of PROVIDER_CATALOG) {
    const configured = hasKey(entry.id);
    const status: AIProviderStatus = { ...entry, configured, order: order + 1 };
    if (configured) {
      order += 1;
      status.order = order;
      chain.push(status);
    }
    supported.push(status);
  }

  const providerSetting = aiConfig.provider;
  let mode: "live" | "demo" = chain.length > 0 ? "live" : "demo";
  let primary = chain[0]?.id ?? null;

  // مزود صريح واحد يعمل منفردًا
  if (providerSetting !== "auto") {
    const explicit = chain.find((p) => p.id === providerSetting) ?? null;
    mode = explicit ? "live" : "demo";
    primary = explicit?.id ?? null;
  }

  return { mode, primary, chain, supported, providerSetting };
}

export type { AIProvider, AIRequest, AIResult } from "./provider";
export {
  AIError,
  AIValidationError,
  AIProviderError,
  AIAuthError,
  AITimeoutError,
} from "./provider";
