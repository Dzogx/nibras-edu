/**
 * PR-ai-concurrency-limit — سقف الاستدعاءات المتزامنة لمزودي الذكاء الاصطناعي.
 *
 * ════════════════════════════════════════════════════════════════════════
 * المشكلة (بأدلة من السجل لا بالتخمين):
 *   الحزمة تُطلق ~7 مهام دفعة واحدة (objectives, lesson_plan, mind_map,
 *   activities, active_card, assessment×2, rubric). المفتاح المجاني يتجاوز
 *   حدّه فتهبط المهام إلى محرك القوالب:
 *     groq=4 / demo=3   ثم على الإنتاج   gemini=2 / demo=6
 *   السجل: "rate limit — waiting then retrying" (waitMs 17000/13000/6000)
 *          ثم "all AI providers failed — using local template engine"
 *
 *   القياس الأول أثبت أن **السقف وحده لا يكفي**: مع concurrency=3 بقيت
 *   groq=4/demo=3. السبب الحقيقي أن صبر إعادة المحاولة كان محاولة واحدة
 *   للمهام الثقيلة و**صفرًا** للخفيفة، بينما نوافذ حصة Groq تُسترد خلال
 *   ~30-60 ثانية. فالحدّ المتجاوز TPM/RPM معًا، والعلاج شقّان:
 *     1) سقف التزامن (هذا الملف) — يقلل الضغط اللحظي
 *     2) صبر إعادة المحاولة (config: providerMaxRetries) — يعبر النافذة
 *
 * لماذا p-limit اعتمادًا صريحًا؟
 *   كان موجودًا في node_modules كتابعية لـ eslint (devDependency) فقط،
 *   والاعتماد على تابعية أداة تطوير في كود تشغيل هشّ — قد يختفي عند أي
 *   تحديث. فثُبّت في dependencies (CommonJS، ~2KB).
 * ════════════════════════════════════════════════════════════════════════
 */
import pLimit from "p-limit";
import { aiConfig } from "@/config/ai";

export type Limiter = ReturnType<typeof pLimit>;

/** يطهّر أي قيمة إلى سقف صالح (≥ 1) — لا استثناء من إعداد بيئي خاطئ */
export function sanitizeConcurrency(value: number, fallback = 3): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 1) return Math.max(1, fallback);
  return n;
}

/** السقف الفعلي المطبَّق في هذه العملية */
export const AI_MAX_CONCURRENCY: number = sanitizeConcurrency(
  aiConfig.concurrency.max,
  3,
);

/**
 * المحدِّد الوحيد لكل مهام الذكاء الاصطناعي.
 * يُستعمل في سلسلة المزودين (providers/chain.ts) — الممر الإجباري لكل مهمة.
 */
export const aiLimit: Limiter = pLimit(AI_MAX_CONCURRENCY);

export interface AIConcurrencyStats {
  concurrency: number;
  /** مهام قيد التنفيذ الآن */
  active: number;
  /** مهام منتظرة في الطابور */
  pending: number;
}

/** لقطة للتشخيص (للاختبارات ولأي واجهة مراقبة لاحقة) */
export function aiConcurrencyStats(): AIConcurrencyStats {
  return {
    concurrency: AI_MAX_CONCURRENCY,
    active: aiLimit.activeCount,
    pending: aiLimit.pendingCount,
  };
}

/**
 * محدِّد مستقل بسقف معلوم — للاختبارات ولأي مسار يحتاج سقفًا خاصًا.
 * لا يشارك `aiLimit` طابوره، فيبقى الاختبار معزولًا عن بقية المجموعة.
 */
export function createLimiter(concurrency: number): Limiter {
  return pLimit(sanitizeConcurrency(concurrency, 1));
}
