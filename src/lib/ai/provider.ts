import type { ZodType, ZodTypeDef } from "zod";
import { aiConfig } from "@/config/ai";

/* ============================================================
 * AI Provider Abstraction Layer
 * AIProvider
 *  ├── OpenAIProvider
 *  ├── AnthropicProvider
 *  └── DemoProvider (محرك قوالب محلي — يعمل بدون مفاتيح)
 * ============================================================ */

export type AITask =
  | "suggest"
  | "objectives"
  | "strategy"
  | "lesson_plan"
  | "active_card"
  | "mind_map"
  | "activities"
  | "assessment"
  | "rubric"
  | "correction"
  | "curriculum_extract"
  | "creative_situation";

export interface AIRequest<T> {
  task: AITask;
  system: string;
  user: string;
  schema: ZodType<T, ZodTypeDef, unknown>;
  /** المدخلات المهيكلة (يستخدمها المزود التجريبي مباشرة) */
  input?: unknown;
  temperature?: number;
  maxOutputTokens?: number;
  /** صور مرفقة (data URLs) — للمزودات متعددة الوسائط (الرؤية) */
  images?: string[];
  /**
   * سقف زمني يضعه مُنسّق السلسلة (deadline) لا المستدعي.
   * يمرّره المزوّد إلى fetchWithTimeout فيُلغى الطلب الفعلي عند انتهائه،
   * فلا تُستهلك الحصة في الخلفية بعد الانتقال إلى مزوّد آخر.
   */
  timeoutMs?: number;
}

export interface AIUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface AIResult<T> {
  data: T;
  provider: string;
  model: string;
  isDemo: boolean;
  usage: AIUsage;
  attempts: number;
  durationMs: number;
}

export interface AIProvider {
  readonly name: string;
  readonly model: string;
  readonly isDemo: boolean;
  complete<T>(req: AIRequest<T>): Promise<AIResult<T>>;
}

/* --- الأخطاء --- */

export class AIError extends Error {
  code: string;
  override cause?: unknown;
  /** مهلة الانتظار التي يوصي بها المزود قبل إعادة المحاولة (بالميلي ثانية) */
  retryAfterMs?: number;
  constructor(message: string, code = "AI_ERROR", cause?: unknown, retryAfterMs?: number) {
    super(message);
    this.name = "AIError";
    this.code = code;
    this.cause = cause;
    this.retryAfterMs = retryAfterMs;
  }
}

export class AIValidationError extends AIError {
  constructor(message: string, cause?: unknown) {
    super(message, "AI_VALIDATION_ERROR", cause);
    this.name = "AIValidationError";
  }
}

export class AIProviderError extends AIError {
  constructor(message: string, cause?: unknown) {
    super(message, "AI_PROVIDER_ERROR", cause);
    this.name = "AIProviderError";
  }
}

export class AIAuthError extends AIError {
  constructor(message: string, cause?: unknown) {
    super(message, "AI_AUTH_ERROR", cause);
    this.name = "AIAuthError";
  }
}

export class AITimeoutError extends AIError {
  constructor(message: string, cause?: unknown) {
    super(message, "AI_TIMEOUT", cause);
    this.name = "AITimeoutError";
  }
}

/* --- أدوات مشتركة --- */

/**
 * استخراج JSON من نص خام قد يحتوي أسوار كود أو نصًا زائدًا.
 */
export function extractJson(raw: string): unknown {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence?.[1]) text = fence[1].trim();

  try {
    return JSON.parse(text);
  } catch {
    // نبحث عن أول كتلة JSON متوازنة
    const start = text.search(/[[{]/);
    if (start === -1) {
      throw new AIValidationError("لم يعد النموذج بناتج JSON صالح.");
    }
    const open = text[start]!;
    const close = open === "{" ? "}" : "]";
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i]!;
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === open) depth++;
      else if (ch === close) {
        depth--;
        if (depth === 0) {
          const candidate = text.slice(start, i + 1);
          try {
            return JSON.parse(candidate);
          } catch {
            throw new AIValidationError(
              "تعذّر تحليل ناتج JSON المُعاد من النموذج.",
            );
          }
        }
      }
    }
    throw new AIValidationError("ناتج النموذج غير مكتمل (JSON غير متوازن).");
  }
}

/** صياغة أخطاء Zod كرسالة إصلاح تُعاد للنموذج */
export function formatZodIssues(error: { issues: { path: PropertyKey[]; message: string }[] }): string {
  return error.issues
    .slice(0, 12)
    .map((issue) => `- المسار: ${issue.path.join(".") || "(الجذر)"} — ${issue.message}`)
    .join("\n");
}

/** تحقق وإرجاع البيانات أو خطأ واضح */
export function safeValidateOrThrow<T>(schema: ZodType<T, ZodTypeDef, unknown>, data: unknown): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new AIValidationError(
      `فشل التحقق من بنية الناتج:\n${formatZodIssues(parsed.error)}`,
    );
  }
  return parsed.data;
}

/** بناء مطالبة إصلاح عند فشل التحقق */
export function buildRepairPrompt(userPrompt: string, issuesText: string): string {
  return [
    userPrompt,
    "",
    "⚠️ ناتجك السابق لم يجتز التحقق من البنية. الأخطاء:",
    issuesText,
    "",
    "أعد إنتاج JSON كاملًا وصحيحًا هذه المرة، وفق البنية المطلوبة حرفيًا. أعد JSON فقط دون أي شرح أو أسوار كود.",
  ].join("\n");
}

export const maxRepairAttempts = aiConfig.defaults.maxRepairAttempts;

/** مهلة قابلة للإلغاء لطلبات المزودين */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 120_000,
  /** سقف إضافي من منسّق السلسلة — الأقصر يفوز دائمًا */
  ceilingMs?: number,
): Promise<Response> {
  const effective =
    ceilingMs !== undefined && ceilingMs > 0 ? Math.min(timeoutMs, ceilingMs) : timeoutMs;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), effective);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new AITimeoutError("انتهت مهلة طلب الذكاء الاصطناعي.");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
