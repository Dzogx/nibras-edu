import { aiConfig } from "@/config/ai";
import {
  AIAuthError,
  AIError,
  AIProviderError,
  fetchWithTimeout,
} from "../provider";
import { validatedComplete } from "./demo";
import type { AIProvider, AIRequest, AIResult } from "../provider";

/* ============================================================
 * مزود متوافق مع OpenAI — قلب كل المزوددين:
 * api.openai.com، Groq، Gemini (AI Studio)، GitHub Models،
 * وأي وسيط متوافق آخر.
 * ============================================================ */

export interface OpenAICompatibleOptions {
  /** معرّف المزود (يظهر في السجلات والواجهة) */
  id: string;
  /** نقطة النهاية — يجب أن تنتهي بـ ‎/v1 أو ما يكافئها */
  baseUrl: string;
  model: string;
  /** دالة قراءة المفتاح (تُقرأ لحظة الاستدعاء ليناسب Vercel) */
  apiKey: () => string | undefined;
  /** وصف عربي للمزود (يظهر في صفحة الحالة) */
  label: string;
}

export function createOpenAICompatibleProvider(options: OpenAICompatibleOptions): AIProvider {
  const { baseUrl, model, id } = options;

  return {
    name: id,
    model,
    isDemo: false,
    async complete<T>(req: AIRequest<T>): Promise<AIResult<T>> {
      return validatedComplete(
        { name: id, model, isDemo: false },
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
                Authorization: `Bearer ${options.apiKey() ?? ""}`,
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

/** مزود OpenAI الرسمي أو أي وسيط متوافق عبر OPENAI_BASE_URL */
export function createOpenAIProvider(): AIProvider {
  const { baseUrl, model } = aiConfig.openai;
  return createOpenAICompatibleProvider({
    id: "openai",
    label: "OpenAI / وسيط متوافق",
    baseUrl,
    model,
    apiKey: () => process.env.OPENAI_API_KEY,
  });
}

/** Groq — مجاني، سريع جدًا، بلا بطاقة (console.groq.com) */
export function createGroqProvider(): AIProvider {
  const { baseUrl, model } = aiConfig.groq;
  return createOpenAICompatibleProvider({
    id: "groq",
    label: "Groq",
    baseUrl,
    model,
    apiKey: () => process.env.GROQ_API_KEY,
  });
}

/** Google Gemini عبر AI Studio — واجهة متوافقة مع OpenAI (aistudio.google.com) */
export function createGeminiProvider(): AIProvider {
  const { baseUrl, model } = aiConfig.gemini;
  return createOpenAICompatibleProvider({
    id: "gemini",
    label: "Google Gemini",
    baseUrl,
    model,
    apiKey: () => process.env.GEMINI_API_KEY,
  });
}

/** GitHub Models — مجاني بحساب GitHub (github.com/marketplace/models) */
export function createGitHubModelsProvider(): AIProvider {
  const { baseUrl, model } = aiConfig.github;
  return createOpenAICompatibleProvider({
    id: "github",
    label: "GitHub Models",
    baseUrl,
    model,
    apiKey: () => process.env.GITHUB_MODELS_TOKEN,
  });
}
