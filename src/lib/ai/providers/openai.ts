import { aiConfig } from "@/config/ai";
import {
  AIAuthError,
  AIError,
  AIProviderError,
  fetchWithTimeout,
} from "../provider";
import { validatedComplete } from "./demo";
import type { AIProvider, AIRequest, AIResult } from "../provider";

/** مزود متوافق مع OpenAI (api.openai.com أو أي وسيط مثل AgentRouter) */
export function createOpenAIProvider(): AIProvider {
  const { baseUrl, model } = aiConfig.openai;
  const apiKey = () => process.env.OPENAI_API_KEY;

  return {
    name: "openai",
    model,
    isDemo: false,
    async complete<T>(req: AIRequest<T>): Promise<AIResult<T>> {
      return validatedComplete(
        { name: "openai", model, isDemo: false },
        req,
        async (userPrompt, temperature, maxTokens) => {
          const call = async (useJsonFormat: boolean): Promise<Response> => {
            const body: Record<string, unknown> = {
              model,
              temperature,
              max_tokens: maxTokens,
              messages: [
                { role: "system", content: req.system },
                { role: "user", content: userPrompt },
              ],
            };
            // بعض المزودات المتوافقة لا تدعم response_format — نفعّلها ثم نحتاط
            if (useJsonFormat) body.response_format = { type: "json_object" };
            return fetchWithTimeout(`${baseUrl}/chat/completions`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${apiKey()}`,
                // ترويسات تعريف التطبيق (تظهر في لوحة OpenRouter — اختيارية للبقية)
                "HTTP-Referer": process.env.OPENAI_HTTP_REFERER || "https://nibras-edu.app",
                "X-Title": "Nibras Edu",
              },
              body: JSON.stringify(body),
            });
          };

          let response = await call(true);
          if (response.status === 400) {
            // إعادة المحاولة بدون response_format (توافق الوسطاء) — النظام يتعامل مع JSON من نص خام
            response = await call(false);
          }
          if (!response.ok) {
            const body = await response.text().catch(() => "");
            if (response.status === 401 || response.status === 403) {
              throw new AIAuthError("مفتاح المزود غير صالح أو منتهي الصلاحية.");
            }
            if (response.status === 429) {
              throw new AIError("تم تجاوز حدّ الطلبات لدى المزود. أعد المحاولة بعد قليل.", "AI_RATE_LIMIT");
            }
            if (response.status === 404) {
              throw new AIProviderError(`النموذج «${model}» غير متوفر لدى هذا المزود (404).`);
            }
            throw new AIProviderError(`خطأ من المزود (${response.status}): ${body.slice(0, 300)}`);
          }
          const json = (await response.json()) as {
            choices?: { message?: { content?: string } }[];
            usage?: { prompt_tokens?: number; completion_tokens?: number };
          };
          const text = json.choices?.[0]?.message?.content ?? "";
          return {
            text,
            usage: {
              inputTokens: json.usage?.prompt_tokens ?? 0,
              outputTokens: json.usage?.completion_tokens ?? 0,
            },
          };
        },
        aiConfig.defaults.maxRepairAttempts,
      );
    },
  };
}
