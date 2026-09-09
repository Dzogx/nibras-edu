import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/* ============================================================
 * السند الموسوعي — ملخص موثوق من ويكيبيديا العربية (بلا مفتاح)
 * للدروس التاريخية والمدنية: يقرأه الأستاذ قبل الحصة، أو يُدرجه
 * في «خصوصيات المحيط» فيتصدر التوليد بوقائع حقيقية.
 * خزن مؤقت في الذاكرة 24 ساعة + حد معدل لطيف لكل مستخدم.
 * ============================================================ */

interface WikiSummary {
  title: string;
  extract: string;
  url: string;
  fetchedAt: number;
}

const CACHE_TTL = 24 * 3600_000;
const cache = new Map<string, WikiSummary>();

const UA = "NibrasEdu/1.0 (educational platform; contact via nibras-edu.vercel.app)";

async function fetchJson(url: string, timeoutMs = 8000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchSummary(title: string): Promise<WikiSummary | null> {
  const data = (await fetchJson(
    `https://ar.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
  )) as { title?: string; extract?: string; content_urls?: { desktop?: { page?: string } } } | null;
  if (!data?.extract || !data.title) return null;
  return {
    title: data.title,
    extract: data.extract.slice(0, 1000),
    url: data.content_urls?.desktop?.page ?? `https://ar.wikipedia.org/wiki/${encodeURIComponent(title)}`,
    fetchedAt: Date.now(),
  };
}

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);

    const q = (new URL(request.url).searchParams.get("q") ?? "").trim();
    if (q.length < 2) return fail("اكتب كلمتين على الأقل للبحث.", "BAD_REQUEST", 400);
    if (q.length > 100) return fail("استعلام طويل جدًا.", "BAD_REQUEST", 400);

    const limited = checkRateLimit(`wiki:${user.id}`, 30, 3600_000);
    if (!limited.allowed) {
      return fail("وصلت حد البحث الموسوعي (30 في الساعة) — أعد المحاولة لاحقًا.", "RATE_LIMIT_EXCEEDED", 429);
    }

    /* الخزن المؤقت */
    const key = q.toLowerCase();
    const cached = cache.get(key);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL) {
      return ok({ ...cached, cached: true });
    }

    try {
      /* 1) محاولة مباشرة بالعنوان */
      let summary = await fetchSummary(q);

      /* 2) بحث OpenSearch ثم أفضل نتيجة */
      if (!summary) {
        const search = (await fetchJson(
          `https://ar.wikipedia.org/w/api.php?action=opensearch&format=json&limit=3&search=${encodeURIComponent(q)}`,
        )) as [string, string[]] | null;
        const first = search?.[1]?.[0];
        if (first) summary = await fetchSummary(first);
      }

      if (!summary) {
        return fail("لا نتائج موسوعية عن هذا الموضوع — جرّب صياغة أخرى.", "NOT_FOUND", 404);
      }

      cache.set(key, summary);
      return ok({ ...summary, cached: false });
    } catch (error) {
      logger.error("wikipedia reference failed", {
        message: error instanceof Error ? error.message : String(error),
      });
      return fail("تعذّر الوصول إلى ويكيبيديا الآن — أعد المحاولة.", "UPSTREAM_ERROR", 502);
    }
  });
}
