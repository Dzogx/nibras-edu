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
