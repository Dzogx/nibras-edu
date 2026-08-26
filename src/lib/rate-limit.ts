/**
 * Rate limiting — نافذة منزلقة في الذاكرة لكل مستخدم.
 * في النشر متعدد الخوادم تُستبدل بـ Redis أو حدّ Supabase — الواجهة نفسها.
 */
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
