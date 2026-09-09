import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { logger } from "@/lib/logger";
import { wmoDescription } from "@/lib/weather";

export const dynamic = "force-dynamic";

/* ============================================================
 * السند المناخي الحي — معطيات Open-Meteo الفعلية لمدن جزائرية
 * (بلا مفتاح، مجاني للتعليم). لدروس الجغرافيا: تباين الشمال
 * والجنوب بأرقام اليوم الحقيقي — يُدرج في «خصوصيات المحيط».
 * خزن مؤقت 30 دقيقة: طلب واحد يخدم الجميع.
 * ============================================================ */

interface CityWeather {
  name: string;
  temp: number;
  description: string;
}

const CITIES: { name: string; lat: number; lon: number }[] = [
  { name: "الجزائر العاصمة", lat: 36.75, lon: 3.06 },
  { name: "وهران", lat: 35.7, lon: -0.63 },
  { name: "قسنطينة", lat: 36.37, lon: 6.61 },
  { name: "بشار", lat: 31.62, lon: -2.23 },
  { name: "ورقلة", lat: 31.95, lon: 5.33 },
  { name: "تمنراست", lat: 22.79, lon: 5.53 },
];

const CACHE_TTL = 30 * 60_000;
let cache: { cities: CityWeather[]; fetchedAt: number } | null = null;

export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireUser(request);

    if (cache && Date.now() - cache.fetchedAt < CACHE_TTL) {
      return ok({ ...cache, cached: true });
    }

    const lats = CITIES.map((c) => c.lat).join(",");
    const lons = CITIES.map((c) => c.lon).join(",");
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,weather_code&timezone=Africa/Algiers`;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`open-meteo ${res.status}`);

      const data = (await res.json()) as {
        current?: { temperature_2m?: number; weather_code?: number };
      }[];
      if (!Array.isArray(data) || data.length !== CITIES.length) {
        throw new Error("استجابة غير متوقعة من Open-Meteo");
      }

      const cities: CityWeather[] = CITIES.map((c, i) => ({
        name: c.name,
        temp: Math.round(((data[i]?.current?.temperature_2m) ?? 0) * 10) / 10,
        description: wmoDescription(data[i]?.current?.weather_code ?? -1),
      }));

      cache = { cities, fetchedAt: Date.now() };
      return ok({ cities, fetchedAt: cache.fetchedAt, cached: false });
    } catch (error) {
      logger.error("weather reference failed", {
        message: error instanceof Error ? error.message : String(error),
      });
      return fail("تعذّر جلب معطيات المناخ الآن — أعد المحاولة.", "UPSTREAM_ERROR", 502);
    }
  });
}
