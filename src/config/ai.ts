/**
 * إعدادات محرك الذكاء الاصطناعي: النماذج، درجات الحرارة، حدود الاستخدام.
 * لا توضع أي مفاتيح هنا — المفاتيح تُقرأ من متغيرات البيئة على الخادم فقط.
 */
export type AIProviderKind = "auto" | "openai" | "anthropic" | "demo";

export const aiConfig = {
  provider: (process.env.AI_PROVIDER as AIProviderKind) || "auto",
  openai: {
    baseUrl: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    maxOutputTokens: 8000,
  },
  anthropic: {
    baseUrl: process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com",
    model: process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-latest",
    maxOutputTokens: 8000,
  },
  defaults: {
    temperature: 0.4,
    maxRepairAttempts: 2,
  },
  rateLimit: {
    perHour: Number(process.env.AI_RATE_LIMIT_PER_HOUR || 30),
  },
} as const;

export type AIConfig = typeof aiConfig;
