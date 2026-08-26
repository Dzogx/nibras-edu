import { aiConfig } from "@/config/ai";
import { logger } from "@/lib/logger";
import type { AIProvider } from "./provider";
import { demoProvider } from "./providers/demo";
import { createOpenAIProvider } from "./providers/openai";
import { createAnthropicProvider } from "./providers/anthropic";

/**
 * حل المزود الحالي حسب الإعدادات والمفاتيح المتوفرة.
 * auto: أول مزود لديه مفتاح، وإلا المحرك التجريبي المحلي.
 * يُقرأ في وقت الاستدعاء (وليس عند تهيئة الوحدة) ليناسب بيئات النشر.
 */
export function resolveAIProvider(): AIProvider {
  const kind = aiConfig.provider;
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY);
  const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY);

  if (kind === "demo") return demoProvider;

  if (kind === "openai") {
    if (hasOpenAI) return createOpenAIProvider();
    logger.warn("AI_PROVIDER=openai لكن OPENAI_API_KEY غير موجود — العودة إلى الوضع التجريبي.");
    return demoProvider;
  }
  if (kind === "anthropic") {
    if (hasAnthropic) return createAnthropicProvider();
    logger.warn("AI_PROVIDER=anthropic لكن ANTHROPIC_API_KEY غير موجود — العودة إلى الوضع التجريبي.");
    return demoProvider;
  }
  if (hasOpenAI) return createOpenAIProvider();
  if (hasAnthropic) return createAnthropicProvider();
  return demoProvider;
}

export function isDemoMode(): boolean {
  return resolveAIProvider().isDemo;
}

export type { AIProvider, AIRequest, AIResult } from "./provider";
export {
  AIError,
  AIValidationError,
  AIProviderError,
  AIAuthError,
  AITimeoutError,
} from "./provider";
