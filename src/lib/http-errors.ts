/**
 * أخطاء HTTP خفيفة بلا اعتماد على الجلسة أو المساعدات —
 * لكسر الدورة: api-helpers ↔ session ↔ supabase-auth.
 */

export class UnauthorizedError extends Error {
  constructor() {
    super("الجلسة منتهية — سجّل الدخول من جديد.");
    this.name = "UnauthorizedError";
  }
}

export class BadRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BadRequestError";
  }
}

export class RateLimitExceededError extends Error {
  code = "RATE_LIMIT_EXCEEDED";
  constructor(message: string) {
    super(message);
    this.name = "RateLimitExceededError";
  }
}

export function errorCode(error: unknown): string | undefined {
  if (error && typeof error === "object" && "code" in error && typeof (error as { code: unknown }).code === "string") {
    return (error as { code: string }).code;
  }
  return undefined;
}

export function isAIRouteError(error: unknown): error is Error & { code: string } {
  const code = errorCode(error);
  return Boolean(code?.startsWith("AI_")) || (error instanceof Error && /^AI/.test(error.name));
}
