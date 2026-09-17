/**
 * Rate limiting — طبقتان:
 *  1) checkRateLimitShared: عدّاد موزَّع في Supabase (دالة rate_limit_hit الذرية)
 *     — يعمل عبر نسخ Serverless المتعددة، ويستعمله مسار المصادقة.
 *  2) checkRateLimit: نافذة منزلقة في الذاكرة — سقوط آمن بلا Supabase
 *     (بيئة التطوير) وللمسارات غير الحرجة.
 */
import { createAdminClient } from "@/lib/data/supabase/client";
import { logger } from "@/lib/logger";
interface Window {
  timestamps: number[];
}

const windows = new Map<string, Window>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetInMs: number;
}

export function checkRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const entry = windows.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((t) => now - t < windowMs);

  if (entry.timestamps.length >= limit) {
    const oldest = entry.timestamps[0]!;
    windows.set(key, entry);
    return {
      allowed: false,
      remaining: 0,
      resetInMs: windowMs - (now - oldest),
    };
  }

  entry.timestamps.push(now);
  windows.set(key, entry);

  // تنظيف دوري خفيف لتفادي تسرّب الذاكرة
  if (windows.size > 10_000) {
    for (const [k, v] of windows) {
      if (v.timestamps.every((t) => now - t >= windowMs)) windows.delete(k);
    }
  }

  return {
    allowed: true,
    remaining: limit - entry.timestamps.length,
    resetInMs: windowMs,
  };
}

/**
 * العدّاد الموزَّع — ذري عبر دالة rate_limit_hit في Postgres:
 * insert ... on conflict do update (قفل صف واحد، لا سباق).
 * إن لم يكن Supabase مهيأ أو تعذر النداء: سقوط آمن إلى الذاكرة المحلية
 * (لا نمنع الدخول أبدًا بسبب تعطل العدّاد نفسه).
 */
export async function checkRateLimitShared(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const admin = createAdminClient();
  if (admin) {
    try {
      const { data, error } = await admin.rpc("rate_limit_hit", {
        p_key: key,
        p_window_ms: windowMs,
        p_limit: limit,
      });
      if (!error && data && typeof data === "object") {
        const r = data as { allowed?: boolean; count?: number; reset_ms?: number };
        return {
          allowed: r.allowed !== false,
          remaining: Math.max(0, limit - Number(r.count ?? limit)),
          resetInMs: Number(r.reset_ms ?? windowMs),
        };
      }
      logger.warn("shared rate limit unavailable — falling back to memory", {
        message: String(error ?? "no data").slice(0, 120),
      });
    } catch (err) {
      logger.warn("shared rate limit error — falling back to memory", {
        message: String(err).slice(0, 120),
      });
    }
  }
  return checkRateLimit(key, limit, windowMs);
}
