/**
 * إعدادات محرك الذكاء الاصطناعي: النماذج، درجات الحرارة، حدود الاستخدام.
 * لا توضع أي مفاتيح هنا — المفاتيح تُقرأ من متغيرات البيئة على الخادم فقط.
 *
 * سلسلة المزوددين (الوضع auto): groq ← gemini ← github ← openai ← anthropic
 * كلها متوافقة مع واجهة OpenAI، وعند فشل أحدها يُتجاوز تلقائيًا إلى التالي،
 * والمحرك التجريبي المحلي شبكة الأمان الأخيرة دائمًا.
 */
export type AIProviderKind =
  | "auto"
  | "openai"
  | "anthropic"
  | "groq"
  | "gemini"
  | "github"
  | "vercel_gateway"
  | "demo";

export const aiConfig = {
  provider: (process.env.AI_PROVIDER as AIProviderKind) || "auto",
  openai: {
    baseUrl: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    maxOutputTokens: 8000,
    /**
     * طبقة احتياطية إضافية: عندما يكون الوسيط OpenRouter تُفعَّل تلقائيًا
     * طبقة ثانية بنموذج مجاني مختلف (تنويع فشل) بعد النموذج الأساسي.
     * لتعطيلها: اضبطها على نفس قيمة OPENAI_MODEL أو على "".
     */
    openrouterFallbackModel: process.env.OPENROUTER_FALLBACK_MODEL || "nex-agi/nex-n2.5-pro:free",
  },
  anthropic: {
    baseUrl: process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com",
    model: process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-latest",
    maxOutputTokens: 8000,
  },
  /** Groq — مجاني بلا بطاقة، سريع جدًا */
  groq: {
    baseUrl: process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1",
    /* compound-mini أُوقف في 2026-09-21 (رسالة Groq الرسمية) —
       البديل المعتمد في كتالوج الإنتاج: gpt-oss-120b (سياق 131k) */
    model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
    /** نموذج خفيف للمهام الصغيرة — حصة رموز منفصلة عن النموذج الأساسي */
    lightModel: process.env.GROQ_LIGHT_MODEL || "openai/gpt-oss-20b",
    /** المذكرة الغنية تصل إلى 5000+ رمز — يجب ألا يقطعها السقف */
    maxOutputTokens: 8000,
  },
  /** Google Gemini عبر AI Studio — واجهة متوافقة مع OpenAI */
  gemini: {
    baseUrl: process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/openai",
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash",
    maxOutputTokens: 8000,
  },
  /** بوابة Vercel للذكاء الاصطناعي — 5$ رصيد شهري مجاني، +200 نموذج */
  vercelGateway: {
    baseUrl: process.env.VERCEL_AI_GATEWAY_BASE_URL || "https://ai-gateway.vercel.sh/v1",
    model: process.env.VERCEL_AI_GATEWAY_MODEL || "google/gemini-2.5-flash",
    maxOutputTokens: 8000,
  },
  /** GitHub Models — مجاني بحساب GitHub */
  github: {
    baseUrl: process.env.GITHUB_MODELS_BASE_URL || "https://models.github.ai/inference",
    model: process.env.GITHUB_MODELS_MODEL || "openai/gpt-4.1-mini",
    maxOutputTokens: 8000,
  },
  defaults: {
    temperature: 0.4,
    maxRepairAttempts: 2,
  },
  rateLimit: {
    perHour: Number(process.env.AI_RATE_LIMIT_PER_HOUR || 30),
    /* PR-ai-concurrency-limit — الشق الثاني من العلاج: الصبر عند 429.
       كان maxRetries=1 للمهام الثقيلة و0 للخفيفة، ونوافذ حصة Groq المجانية
       تُسترد خلال ~30-60 ثانية — فمحاولة واحدة لا تكفي وتُهبط المهمة إلى
       محرك القوالب. الأدلة من السجل: waitMs=17000 ثم فشل فـ demo.
       يُقرأ من هذين القيمين افتراضيُّ **كل** المزودين لا Groq وحده. */
    providerMaxRetries: Number(process.env.AI_RATE_LIMIT_MAX_RETRIES || 3),
    providerMaxWaitMs: Number(process.env.AI_RATE_LIMIT_MAX_WAIT_MS || 35000),
  },
  /* PR-ai-concurrency-limit — الشق الأول: سقف الاستدعاءات المتزامنة.
     الحزم تُطلق ~7 مهام دفعة واحدة فتتجاوز حدّ المفتاح المجاني. */
  concurrency: {
    max: Number(process.env.AI_MAX_CONCURRENCY || 3),
  },
} as const;

export type AIConfig = typeof aiConfig;
