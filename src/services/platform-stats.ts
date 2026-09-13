import { currentAuthMode } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/data/supabase/client";
import { getStore } from "@/lib/data/store";

/* ============================================================
 * إحصائيات المنصة الكاملة — قمرة قيادة المؤسس
 * تقرأ عبر عميل الإدارة (service role) فتتجاوز RLS:
 * لا تُعرض إلا للأدمن (ADMIN_EMAILS) — صفحة /admin.
 * ============================================================ */

export interface ProviderHealth {
  success: number;
  error: number;
  tokens: number;
}

export interface PlatformStats {
  /** أساتذة أنشئوا دروسًا على الأقل */
  activeMakers: number;
  /** مستخدم نشط: أنشأ درسًا في آخر 30 يومًا */
  activeUsers30d: number;
  lessonsTotal: number;
  lessons7d: number;
  lessons30d: number;
  /** اتجاه يومي: آخر 14 يومًا (YYYY-MM-DD → عدد دروس) */
  dailyLessons14d: { date: string; count: number }[];
  generations30d: number;
  errors30d: number;
  byProvider30d: Record<string, ProviderHealth>;
}

const DAY = 24 * 3600 * 1000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);

function emptyStats(): PlatformStats {
  return {
    activeMakers: 0, activeUsers30d: 0, lessonsTotal: 0, lessons7d: 0, lessons30d: 0,
    dailyLessons14d: [], generations30d: 0, errors30d: 0, byProvider30d: {},
  };
}

function aggregateLessons(lessons: { userId: string; createdAt: string }[]): Pick<PlatformStats, "activeMakers" | "activeUsers30d" | "lessonsTotal" | "lessons7d" | "lessons30d" | "dailyLessons14d"> {
  const makers = new Set<string>();
  const active30 = new Set<string>();
  const cutoff7 = daysAgo(7).getTime();
  const cutoff30 = daysAgo(30).getTime();
  const daily = new Map<string, number>();
  for (let i = 13; i >= 0; i--) {
    const d = daysAgo(i);
    daily.set(d.toISOString().slice(0, 10), 0);
  }
  let l7 = 0, l30 = 0;
  for (const l of lessons) {
    makers.add(l.userId);
    const t = new Date(l.createdAt).getTime();
    if (t >= cutoff30) {
      l30++;
      active30.add(l.userId);
      if (t >= cutoff7) l7++;
      const key = l.createdAt.slice(0, 10);
      if (daily.has(key)) daily.set(key, (daily.get(key) ?? 0) + 1);
    }
  }
  return {
    activeMakers: makers.size,
    activeUsers30d: active30.size,
    lessonsTotal: lessons.length,
    lessons7d: l7,
    lessons30d: l30,
    dailyLessons14d: [...daily.entries()].map(([date, count]) => ({ date, count })),
  };
}

function aggregateGenerations(gens: { provider: string; status: string; inputTokens?: number; outputTokens?: number }[]): Pick<PlatformStats, "generations30d" | "errors30d" | "byProvider30d"> {
  const byProvider: Record<string, ProviderHealth> = {};
  let errors = 0;
  for (const g of gens) {
    const p = (g.provider ?? "غير معروف") as string;
    const h = (byProvider[p] ??= { success: 0, error: 0, tokens: 0 });
    if (g.status === "error") { h.error++; errors++; } else h.success++;
    h.tokens += (g.inputTokens ?? 0) + (g.outputTokens ?? 0);
  }
  return { generations30d: gens.length, errors30d: errors, byProvider30d: byProvider };
}

export async function getPlatformStats(): Promise<PlatformStats | null> {
  try {
    if (currentAuthMode() === "supabase") {
      const client = createAdminClient();
      if (!client) return null;
      const [lessonsRes, gensRes] = await Promise.all([
        client.from("lessons").select("user_id,created_at"),
        client
          .from("ai_generations")
          .select("provider,status,input_tokens,output_tokens")
          .gte("created_at", daysAgo(30).toISOString()),
      ]);
      if (lessonsRes.error) return null;
      const lessons = (lessonsRes.data ?? []).map((r: { user_id: string; created_at: string }) => ({
        userId: r.user_id, createdAt: r.created_at,
      }));
      const gens = (gensRes.data ?? []).map(
        (r: { provider: string; status: string; input_tokens?: number; output_tokens?: number }) => ({
          provider: r.provider, status: r.status, inputTokens: r.input_tokens, outputTokens: r.output_tokens,
        }),
      );
      return { ...emptyStats(), ...aggregateLessons(lessons), ...aggregateGenerations(gens) };
    }

    /* الوضع المحلي (تطوير) — المخزن لا قيود RLS عليه */
    const store = getStore();
    return store.read((data) => {
      const lessons = data.lessons.map((l) => ({ userId: l.userId, createdAt: l.createdAt }));
      const cutoff = daysAgo(30).toISOString();
      const gens = data.aiGenerations
        .filter((g) => g.createdAt >= cutoff)
        .map((g) => ({ provider: g.provider, status: g.status, inputTokens: g.inputTokens, outputTokens: g.outputTokens }));
      return { ...emptyStats(), ...aggregateLessons(lessons), ...aggregateGenerations(gens) };
    });
  } catch {
    return null;
  }
}

/** هل البريد في قائمة الإدارة؟ (ADMIN_EMAILS مفصولة بفواصل) */
export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const list = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}
