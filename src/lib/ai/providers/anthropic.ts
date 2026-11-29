import { aiConfig } from "@/config/ai";
import {
  AIAuthError,
  AIError,
  AIProviderError,
  fetchWithTimeout,
} from "../provider";
import { validatedComplete } from "./demo";
import type { AIProvider, AIRequest, AIResult } from "../provider";

/** مزود Anthropic — استدعاء من الخادم فقط، المفتاح من متغيرات البيئة */
export function createAnthropicProvider(): AIProvider {
  const { baseUrl, model } = aiConfig.anthropic;
  const apiKey = () => process.env.ANTHROPIC_API_KEY;

  return {
    name: "anthropic",
    model,
    isDemo: false,
    async complete<T>(req: AIRequest<T>): Promise<AIResult<T>> {
      return validatedComplete(
        { name: "anthropic", model, isDemo: false },
        req,
        async (userPrompt, temperature, maxTokens) => {
          const response = await fetchWithTimeout(
            `${baseUrl}/v1/messages`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-api-key": apiKey() ?? "",
                "anthropic-version": "2023-06-01",
              },
              body: JSON.stringify({
                model,
                max_tokens: maxTokens,
                temperature,
                system: `${req.system}\nأعد JSON خامًا فقط دون أي نص إضافي أو أسوار كود.`,
                messages: [{ role: "user", content: userPrompt }],
              }),
            },
            undefined,
            req.timeoutMs,
          );
          if (!response.ok) {
            const body = await response.text().catch(() => "");
            if (response.status === 401 || response.status === 403) {
              throw new AIAuthError("مفتاح Anthropic غير صالح أو منتهي الصلاحية.");
            }
            if (response.status === 429) {
              throw new AIError("تم تجاوز حدّ الطلبات لدى Anthropic. أعد المحاولة بعد قليل.", "AI_RATE_LIMIT");
            }
            throw new AIProviderError(`خطأ من Anthropic (${response.status}): ${body.slice(0, 300)}`);
          }
          const json = (await response.json()) as {
            content?: { type: string; text?: string }[];
            usage?: { input_tokens?: number; output_tokens?: number };
          };
          const text = (json.content ?? [])
            .filter((block) => block.type === "text")
            .map((block) => block.text ?? "")
            .join("");
          return {
            text,
            usage: {
              inputTokens: json.usage?.input_tokens ?? 0,
              outputTokens: json.usage?.output_tokens ?? 0,
            },
          };
        },
        aiConfig.defaults.maxRepairAttempts,
      );
    },
  };
}
