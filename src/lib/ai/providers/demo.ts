import {
  AIValidationError,
  buildRepairPrompt,
  extractJson,
  formatZodIssues,
  safeValidateOrThrow,
  type AIProvider,
  type AIRequest,
  type AIResult,
} from "../provider";
import { generateDemoData } from "../demo-engine";

/**
 * المزود التجريبي — يولّد بنى سليمة محليًا بدون أي استدعاء خارجي.
 * يُستخدم تلقائيًا عندما لا تتوفر مفاتيح مزودين، ويُوسَم ناتجه في الواجهة.
 */
export const demoProvider: AIProvider = {
  name: "demo",
  model: "template-engine-v1",
  isDemo: true,
  async complete<T>(req: AIRequest<T>): Promise<AIResult<T>> {
    const started = Date.now();
    if (req.input === undefined) {
      throw new AIValidationError("الوضع التجريبي يتطلب مدخلات مهيكلة.");
    }
    const raw = generateDemoData(req.task, req.input);
    const data = safeValidateOrThrow(req.schema, raw);
    return {
      data,
      provider: "demo",
      model: "template-engine-v1",
      isDemo: true,
      usage: { inputTokens: 0, outputTokens: 0 },
      attempts: 1,
      durationMs: Date.now() - started,
    };
  },
};

/** أداة مشتركة لحلقة «توليد ← تحقق ← إصلاح» المستخدمة من المزودين الحقيقيين */
export async function validatedComplete<T>(
  provider: Omit<AIProvider, "complete">,
  req: AIRequest<T>,
  callApi: (userPrompt: string, temperature: number, maxTokens: number) => Promise<{ text: string; usage: { inputTokens: number; outputTokens: number } }>,
  maxRepairAttempts: number,
): Promise<AIResult<T>> {
  const started = Date.now();
  let userPrompt = req.user;
  let attempts = 0;
  let lastError: AIValidationError | null = null;

  while (attempts <= maxRepairAttempts) {
    attempts++;
    const { text, usage } = await callApi(
      userPrompt,
      req.temperature ?? 0.4,
      req.maxOutputTokens ?? 8000,
    );
    try {
      const json = extractJson(text);
      const data = safeValidateOrThrow(req.schema, json);
      return {
        data,
        provider: provider.name,
        model: provider.model,
        isDemo: false,
        usage,
        attempts,
        durationMs: Date.now() - started,
      };
    } catch (error) {
      if (error instanceof AIValidationError) {
        lastError = error;
        userPrompt = buildRepairPrompt(req.user, formatZodIssues({ issues: [{ path: [], message: error.message }] }));
      } else {
        throw error;
      }
    }
  }
  throw lastError ?? new AIValidationError("فشل توليد ناتج صالح بعد محاولات الإصلاح.");
}
