import { logger } from "@/lib/logger";
import { AIError } from "../provider";
import type { AIProvider, AIRequest, AIResult } from "../provider";

/* ============================================================
 * سلسلة المزوددين مع التجاوز التلقائي
 * يجرب المزوددين بالترتيب؛ عند فشل أحدهم (مفتاح، حصة، شبكة،
 * توثيق…) ينتقل فورًا إلى التالي، والمحرك التجريبي شبكة
 * الأمان الأخيرة — فلا يفشل التوليد أمام الأستاذ أبدًا.
 * ============================================================ */

export function createFallbackChainProvider(
  providers: AIProvider[],
  safetyNet: AIProvider,
): AIProvider {
  const primary = providers[0];

  return {
    name: primary ? `chain:${primary.name}` : safetyNet.name,
    model: primary?.model ?? safetyNet.model,
    isDemo: !primary,
    async complete<T>(req: AIRequest<T>): Promise<AIResult<T>> {
      let lastError: unknown = null;

      for (const provider of providers) {
        try {
          return await provider.complete(req);
        } catch (error) {
          lastError = error;
          const message = error instanceof Error ? error.message : String(error);
          logger.warn("AI provider failed — falling back to next", {
            provider: provider.name,
            task: req.task,
            code: error instanceof AIError ? error.code : "UNKNOWN",
            error: message.slice(0, 200),
          });
        }
      }

      // كل المزوددين فشلوا — شبكة الأمان المحلية
      if (providers.length > 0) {
        logger.error("all AI providers failed — using local template engine", {
          tried: providers.map((p) => p.name).join(", "),
          lastError: lastError instanceof Error ? lastError.message.slice(0, 200) : String(lastError),
        });
      }
      try {
        return await safetyNet.complete(req);
      } catch (safetyNetError) {
        // شبكة الأمان نفسها تعذّرت (مدخلات ناقصة مثلًا) — نُظهر السبب الحقيقي
        // لفشل المزوددين لأنه الأهم للتشخيص.
        throw lastError instanceof Error
          ? lastError
          : (safetyNetError instanceof Error ? safetyNetError : new AIError("فشل غير معروف"));
      }
    },
  };
}
