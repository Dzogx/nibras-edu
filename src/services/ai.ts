import { z, type ZodType, type ZodTypeDef } from "zod";
import { aiConfig } from "@/config/ai";
import { resolveAIProvider, AIError } from "@/lib/ai";
import { checkRateLimit } from "@/lib/rate-limit";
import { getRepository } from "@/lib/data";
import { logger } from "@/lib/logger";
import type { AITask, AIResult } from "@/lib/ai/provider";
import type { PromptSpec } from "@/prompts/base";

/* ============================================================
 * خدمة الذكاء الاصطناعي: تحديد المعدل + التوليد + التسجيل
 * كل الاستدعاءات تجري على الخادم فقط.
 * ============================================================ */

export interface GenerateOptions<T> {
  task: AITask;
  prompt: PromptSpec;
  schema: ZodType<T, ZodTypeDef, unknown>;
  input?: unknown;
  userId: string;
  temperature?: number;
  /** صور مرفقة (data URLs) — للمزودات متعددة الوسائط */
  images?: string[];
  maxOutputTokens?: number;
}

export class RateLimitExceededError extends Error {
  code = "RATE_LIMIT_EXCEEDED";
  constructor(message: string) {
    super(message);
    this.name = "RateLimitExceededError";
  }
}

export async function generateStructured<T>(
  options: GenerateOptions<T>,
): Promise<AIResult<T>> {
  const { task, prompt, schema, input, userId } = options;

  // 1) تحديد المعدل لكل مستخدم
  const limit = aiConfig.rateLimit.perHour;
  if (limit > 0) {
    const result = checkRateLimit(`ai:${userId}`, limit, 3600_000);
    if (!result.allowed) {
      const minutes = Math.ceil(result.resetInMs / 60000);
      throw new RateLimitExceededError(
        `تجاوزت الحد المسموح (${limit} عملية توليد في الساعة). أعد المحاولة بعد ${minutes} دقيقة.`,
      );
    }
  }

  const provider = resolveAIProvider();
  const started = Date.now();

  try {
    const result = await provider.complete({
      task,
      system: prompt.system,
      user: prompt.user,
      schema,
      input,
      temperature: options.temperature,
      images: options.images,
      maxOutputTokens: options.maxOutputTokens,
    });

    // 2) تسجيل الاستخدام
    await logGeneration(userId, {
      task,
      provider: result.provider,
      model: result.model,
      promptVersion: prompt.version,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      durationMs: result.durationMs,
      status: "success",
      errorCode: null,
      errorMessage: null,
    });

    return result;
  } catch (error) {
    const aiError =
      error instanceof AIError
        ? error
        : new AIError(error instanceof Error ? error.message : "خطأ غير متوقع في التوليد.");
    await logGeneration(userId, {
      task,
      provider: provider.name,
      model: provider.model,
      promptVersion: prompt.version,
      inputTokens: 0,
      outputTokens: 0,
      durationMs: Date.now() - started,
      status: "error",
      errorCode: aiError.code,
      errorMessage: aiError.message.slice(0, 500),
    }).catch((logError) => {
      logger.error("failed to log AI generation", { error: String(logError) });
    });
    throw aiError;
  }
}

interface GenerationLog {
  userId: string;
  task: string;
  provider: string;
  model: string;
  promptVersion: string;
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
  status: "success" | "error";
  errorCode: string | null;
  errorMessage: string | null;
}

async function logGeneration(userId: string, record: Omit<GenerationLog, "userId">) {
  try {
    const repo = await getRepository();
    await repo.logGeneration({ ...record, userId });
  } catch (error) {
    logger.error("failed to log AI generation", { error: String(error) });
  }
}

/** مخطط اختيار الاستراتيجية */
export const strategyChoiceSchema = z.object({
  strategy: z.string().min(1),
  rationale: z.string().default(""),
});
