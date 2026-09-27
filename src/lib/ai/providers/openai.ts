import { aiConfig } from "@/config/ai";
import { logger } from "@/lib/logger";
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
  /** سقف رموز الإخراج الافتراضي لهذا المزود (بعض الخطط المجانية أضيق) */
  maxOutputTokens?: number;
  /** إعادة محاولة عند حدود المعدل إذا كانت مهلة الانتظار معقولة */
  rateLimitMaxRetries?: number;
  /** أطول انتظار مقبول لإعادة المحاولة (ملّي ثانية) */
  rateLimitMaxWaitMs?: number;
  /** إعادة محاولة عند انشغال الخدمة مؤقتًا (5xx) — ضغط الطلب عابر عادة */
  serverErrorMaxRetries?: number;
  serverErrorRetryDelayMs?: number;
}

export function createOpenAICompatibleProvider(options: OpenAICompatibleOptions): AIProvider {
  const { baseUrl, model, id } = options;

  return {
    name: id,
    model,
    isDemo: false,
    async complete<T>(req: AIRequest<T>): Promise<AIResult<T>> {
      const maxTokens = req.maxOutputTokens ?? options.maxOutputTokens ?? 8000;

      const run = (): Promise<AIResult<T>> =>
        validatedComplete(
          { name: id, model, isDemo: false },
          { ...req, maxOutputTokens: maxTokens },
          async (userPrompt, temperature, maxTok) => {
            const call = async (useJsonFormat: boolean): Promise<Response> => {
              const body: Record<string, unknown> = {
                model,
                temperature,
                max_tokens: maxTok,
                messages: [
                  { role: "system", content: req.system },
                  { role: "user", content: userPrompt },
                ],
              };
              // بعض المزودات المتوافقة لا تدعم response_format — نفعّلها ثم نحتاط
              if (useJsonFormat) body.response_format = { type: "json_object" };
              return fetchWithTimeout(
                `${baseUrl}/chat/completions`,
                {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${options.apiKey() ?? ""}`,
                    // ترويسات تعريف التطبيق (تظهر في لوحة OpenRouter — اختيارية للبقية)
                    "HTTP-Referer": process.env.OPENAI_HTTP_REFERER || "https://nibras-edu.app",
                    "X-Title": "Nibras Edu",
                  },
                  body: JSON.stringify(body),
                },
                // المذكرة الكاملة والاختبار المشترك قد يتجاوزان دقيقتين لدى Gemini
                240_000,
              );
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
              // حدود المعدل (429) أو تجاوز حصة الرموز (413 rate_limit_exceeded)
              if (
                response.status === 429 ||
                (response.status === 413 && body.includes("rate_limit_exceeded"))
              ) {
                const retryAfterSec = Number(response.headers.get("retry-after") ?? "0");
                throw new AIError(
                  "تم تجاوز حدّ الطلبات لدى المزود. أعد المحاولة بعد قليل.",
                  "AI_RATE_LIMIT",
                  undefined,
                  // عند غياب الترويسة ننتظر 20 ثانية (نافذة الدقيقة تتجدد غالبًا)
                  retryAfterSec > 0 ? retryAfterSec * 1000 : 20_000,
                );
              }
              if (response.status === 404) {
                throw new AIProviderError(`النموذج «${model}» غير متوفر لدى هذا المزود (404).`);
              }
              if (response.status >= 500) {
                // انشغال مؤقت (ضغط طلب) — قابل لإعادة المحاولة بعد قليل
                throw new AIError(
                  `الخدمة مشغولة مؤقتًا (${response.status}). أعد المحاولة بعد قليل.`,
                  "AI_SERVER_BUSY",
                );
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

      /* إعادة محاولة ذكية:
         1) حدود المعدل: ننتظر المدة التي يحددها المزود (retry-after) إن كانت قصيرة
         2) انشغال الخدمة (5xx): ضغط الطلب عابر — نعيد بعد مهلة قصيرة */
      const maxRateRetries =
        options.rateLimitMaxRetries ?? aiConfig.rateLimit.providerMaxRetries;
      const maxWaitMs =
        options.rateLimitMaxWaitMs ?? aiConfig.rateLimit.providerMaxWaitMs;
      const maxBusyRetries = options.serverErrorMaxRetries ?? 2;
      const busyDelayMs = options.serverErrorRetryDelayMs ?? 4_000;
      let rateAttempts = 0;
      let busyAttempts = 0;
      for (;;) {
        try {
          return await run();
        } catch (error) {
          if (error instanceof AIError && error.code === "AI_RATE_LIMIT") {
            const waitMs = error.retryAfterMs;
            if (
              waitMs !== undefined &&
              waitMs > 0 &&
              waitMs <= maxWaitMs &&
              rateAttempts < maxRateRetries
            ) {
              rateAttempts += 1;
              logger.warn("rate limit — waiting then retrying", {
                provider: id,
                task: req.task,
                waitMs,
                attempt: rateAttempts,
              });
              await new Promise((resolve) => setTimeout(resolve, waitMs + 500));
              continue;
            }
            throw error;
          }
          if (error instanceof AIError && error.code === "AI_SERVER_BUSY" && busyAttempts < maxBusyRetries) {
            busyAttempts += 1;
            logger.warn("server busy — retrying shortly", {
              provider: id,
              task: req.task,
              attempt: busyAttempts,
            });
            await new Promise((resolve) => setTimeout(resolve, busyDelayMs));
            continue;
          }
          throw error;
        }
      }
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

/**
 * مهام صغيرة الخرج (بنى قصيرة) تُوجَّه إلى نموذج خفيف:
 * Groq تحدّد حصة الرموز (8000/دقيقة) لكل نموذج على حدة، فتوزيع
 * المهام على نموذجين يضاعف الإنتاجية المجانية قبل أي تجاوز.
 */
const GROQ_LIGHT_TASKS = new Set<string>(["objectives", "strategy", "suggest"]);

/** Groq — مجاني، سريع جدًا، بلا بطاقة (console.groq.com) */
export function createGroqProvider(): AIProvider {
  const { baseUrl, model, lightModel } = aiConfig.groq;

  const heavy = createOpenAICompatibleProvider({
    id: "groq",
    label: "Groq",
    baseUrl,
    model,
    apiKey: () => process.env.GROQ_API_KEY,
    // المذكرة الغنية تصل إلى 5000+ رمز إخراج — يجب ألا يقطعها السقف
    // (gpt-oss-120b: سياق 131k — الافتراضي منذ إيقاف compound في 2026-09-21)
    maxOutputTokens: 8000,
// إعادة محاولة ذكية عند حدود المعدل الداخلية وفق retry-after
    // (نافذة الحصة تسترد خلال ~30-60 ثانية)
    rateLimitMaxRetries: aiConfig.rateLimit.providerMaxRetries,
    rateLimitMaxWaitMs: aiConfig.rateLimit.providerMaxWaitMs,
  });

  const light = createOpenAICompatibleProvider({
    id: "groq",
    label: "Groq",
    baseUrl,
    model: lightModel,
    apiKey: () => process.env.GROQ_API_KEY,
    maxOutputTokens: 2500,
    /* كانت 0 — المهام الخفيفة تُحرم من إعادة المحاولة فتسقط إلى القوالب */
    rateLimitMaxRetries: aiConfig.rateLimit.providerMaxRetries,
  });

  return {
    name: "groq",
    model,
    isDemo: false,
    complete<T>(req: AIRequest<T>): Promise<AIResult<T>> {
      const provider = GROQ_LIGHT_TASKS.has(req.task) ? light : heavy;
      return provider.complete(req);
    },
  };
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

/** بوابة Vercel AI Gateway — 5$ رصيد شهري مجاني و200+ نموذج (vercel.com/ai-gateway) */
export function createVercelGatewayProvider(): AIProvider {
  const { baseUrl, model } = aiConfig.vercelGateway;
  return createOpenAICompatibleProvider({
    id: "vercel_gateway",
    label: "Vercel AI Gateway",
    baseUrl,
    model,
    apiKey: () => process.env.VERCEL_AI_GATEWAY_KEY,
    maxOutputTokens: 8000,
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
