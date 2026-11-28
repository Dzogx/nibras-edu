import { logger } from "@/lib/logger";
import { AIError, AITimeoutError } from "../provider";
import type { AIProvider, AIRequest, AIResult } from "../provider";

/* ============================================================
 * سلسلة المزودين مع التجاوز التلقائي وميزانية زمنية
 * ------------------------------------------------------------
 * القاعدة الحاكمة: المهلة الإجمالية للسلسلة يجب أن تبقى أصغر من
 * maxDuration للدالة على Vercel بهامش أمان، وإلا قُتل الطلب قبل
 * أن تنال المزودات الأخرى فرصتها (وهو ما حدث فعلًا: 192 ث في
 * طلب الفصلين، مقابل سقف 300 ث).
 *
 * لكل مزوّد سقف مستقل، لكن السقف الفعلي هو الأقصر بين:
 *   (سقفه المستقل) و (ما بقي من الميزانية الإجمالية).
 * فيبقى دائمًا فسحة للمزوّد التالي وشبكة الأمان المحلية.
 * ============================================================ */

/** أنواع الانتقال — تُسجَّل مع كل محاولة ليكون التشخيص مبنيًا على دليل */
export type FallbackReason =
  | "timeout" // استُنفد سقفه الزمني
  | "budget_exhausted" // لم يبقَ من الميزانية ما يكفي
  | "validation" // استجابة غير صالحة / فشل مخطط
  | "auth" // مفتاح غير صالح
  | "rate_limit" // تجاوز حد المعدل
  | "server" // خطأ من المزوّد أو الشبكة
  | "unknown";

export type AttemptOutcome = "success" | FallbackReason;

export interface ProviderAttempt {
  provider: string;
  model: string;
  startedAt: number;
  durationMs: number;
  outcome: AttemptOutcome;
  /** سبب الانتقال للتالي — null عند النجاح */
  transitionReason: FallbackReason | null;
  /** الحدّ الزمني الذي مُنح لهذا المزوّد (بالملي ثانية) */
  grantedMs: number;
  errorCode: string | null;
}

export interface ChainTrace {
  attempts: ProviderAttempt[];
  totalDurationMs: number;
  budgetMs: number;
  /** المزوّد الذي أنتج المخرج في النهاية */
  producedBy: string;
  usedSafetyNet: boolean;
  /** هل بقي وقت في الميزانية عند النهاية */
  budgetLeftMs: number;
}

/** مهلة مستقلة لكل مزوّد — مُبرَّرة لا مُختارة عشوائيًا */
export const PROVIDER_TIMEOUT_MS = 60_000;
/** المهلة الإجمالية للسلسلة — أقل من maxDuration=300 ث بهامش 70 ث */
export const CHAIN_BUDGET_MS = 230_000;
/** لا يُجرَّب مزوّد إن لم يبقَ له هذا القدر على الأقل (بلا فائدة) */
export const MIN_PROVIDER_MS = 8_000;

/** يُستدعى مرة بعد نهاية السلسلة — للتسجيل، لا للتوليد */
export type ChainObserver = (trace: ChainTrace) => void;

function classify(error: unknown): FallbackReason {
  if (!(error instanceof AIError)) return "unknown";
  switch (error.code) {
    case "AI_TIMEOUT":
      return "timeout";
    case "AI_AUTH_ERROR":
      return "auth";
    case "AI_RATE_LIMIT":
      return "rate_limit";
    case "AI_VALIDATION_ERROR":
      return "validation";
    case "AI_PROVIDER_ERROR":
    case "AI_SERVER_BUSY":
      return "server";
    default:
      return "unknown";
  }
}

export function createFallbackChainProvider(
  providers: AIProvider[],
  safetyNet: AIProvider,
  options: {
    /** المهلة الإجمالية — الافتراضي CHAIN_BUDGET_MS */
    budgetMs?: number;
    /** مهلة المزوّد الواحد — الافتراضي PROVIDER_TIMEOUT_MS */
    providerTimeoutMs?: number;
    observer?: ChainObserver;
  } = {},
): AIProvider {
  const primary = providers[0];
  const budgetMs = options.budgetMs ?? CHAIN_BUDGET_MS;
  const providerTimeoutMs = options.providerTimeoutMs ?? PROVIDER_TIMEOUT_MS;

  const chainProvider: AIProvider & {
    withObserver: (o: ChainObserver) => AIProvider;
  } = {
    name: primary ? `chain:${primary.name}` : safetyNet.name,
    model: primary?.model ?? safetyNet.model,
    isDemo: !primary,
    /* يسمح للخدمة بربط المراقب بعد إنشاء السلسلة، فيصل التتبع للسجل
       دون أن تعرف طبقة المزوّدات شيئًا عن قاعدة البيانات. */
    withObserver(next: ChainObserver) {
      return createFallbackChainProvider(providers, safetyNet, { ...options, observer: next });
    },
    async complete<T>(req: AIRequest<T>): Promise<AIResult<T>> {
      const chainStarted = Date.now();
      const deadline = chainStarted + budgetMs;
      const attempts: ProviderAttempt[] = [];
      let lastError: unknown = null;

      const report = (producedBy: string, usedSafetyNet: boolean) => {
        if (!options.observer) return;
        try {
          options.observer({
            attempts,
            totalDurationMs: Date.now() - chainStarted,
            budgetMs,
            producedBy,
            usedSafetyNet,
            budgetLeftMs: Math.max(0, deadline - Date.now()),
          });
        } catch (observerError) {
          // المراقب لا يُسقط التوليد أبدًا
          logger.warn("chain observer failed", { error: String(observerError).slice(0, 200) });
        }
      };

      for (const provider of providers) {
        const remaining = deadline - Date.now();

        /* الميزانية نفدت: لا نجرّب مزوّدًا لن يكمل. نسجّل السبب صراحةً
           بدل أن يبدو الأمر كأنه لم يُجرَّب أصلًا. */
        if (remaining < MIN_PROVIDER_MS) {
          attempts.push({
            provider: provider.name,
            model: provider.model,
            startedAt: Date.now(),
            durationMs: 0,
            outcome: "budget_exhausted",
            transitionReason: "budget_exhausted",
            grantedMs: 0,
            errorCode: null,
          });
          logger.warn("chain budget exhausted — skipping provider", {
            provider: provider.name,
            task: req.task,
            remainingMs: remaining,
          });
          continue;
        }

        const grantedMs = Math.min(providerTimeoutMs, remaining);
        const startedAt = Date.now();
        try {
          // السقف يُمرَّر للمزوّد ليلغي طلبه الفعلي، لا مجرد سباق وعود
          const result = await provider.complete({ ...req, timeoutMs: grantedMs });
          attempts.push({
            provider: provider.name,
            model: provider.model,
            startedAt,
            durationMs: Date.now() - startedAt,
            outcome: "success",
            transitionReason: null,
            grantedMs,
            errorCode: null,
          });
          report(provider.name, false);
          return result;
        } catch (error) {
          lastError = error;
          const reason = classify(error);
          attempts.push({
            provider: provider.name,
            model: provider.model,
            startedAt,
            durationMs: Date.now() - startedAt,
            outcome: reason,
            transitionReason: reason,
            grantedMs,
            errorCode: error instanceof AIError ? error.code : "UNKNOWN",
          });
          logger.warn("AI provider failed — falling back to next", {
            provider: provider.name,
            task: req.task,
            code: error instanceof AIError ? error.code : "UNKNOWN",
            grantedMs,
            durationMs: Date.now() - startedAt,
            error: (error instanceof Error ? error.message : String(error)).slice(0, 200),
          });
        }
      }

      // كل المزودين فشلوا أو نُفدت الميزانية — شبكة الأمان المحلية
      if (providers.length > 0) {
        logger.error("all AI providers failed — using local template engine", {
          tried: providers.map((p) => p.name).join(", "),
          reasons: attempts.map((a) => `${a.provider}:${a.outcome}`).join(", "),
          lastError: lastError instanceof Error ? lastError.message.slice(0, 200) : String(lastError),
        });
      }
      try {
        /* شبكة الأمان محلية (قوالب) فزمنها ضئيل، ونجعلها محكومة بسقف
           المزوّد الواحد حتى لو نفدت الميزانية — لا نتركها بلا حدّ. */
        const safety = await safetyNet.complete({
          ...req,
          timeoutMs: Math.max(MIN_PROVIDER_MS, Math.min(providerTimeoutMs, deadline - Date.now() + MIN_PROVIDER_MS)),
        });
        report(safetyNet.name, true);
        return safety;
      } catch (safetyNetError) {
        // شبكة الأمان نفسها تعذّرت (مدخلات ناقصة مثلًا) — نُظهر السبب الحقيقي
        // لفشل المزودين لأنه الأهم للتشخيص.
        report("none", true);
        throw lastError instanceof Error
          ? lastError
          : safetyNetError instanceof Error
            ? safetyNetError
            : new AITimeoutError("فشل غير معروف");
      }
    },
  };
  return chainProvider;
}
