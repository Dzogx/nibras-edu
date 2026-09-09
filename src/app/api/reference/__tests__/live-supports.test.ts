import { describe, expect, it, vi, beforeEach } from "vitest";
import type { NextRequest } from "next/server";

/* ============================================================
 * السندات الحية — ويكيبيديا + Open-Meteo (بمحاكاة الشبكة)
 * ============================================================ */

const mocks = vi.hoisted(() => ({ fetch: vi.fn() }));

vi.mock("@/lib/data", () => ({ getRepository: async () => ({}) }));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "u1", fullName: "تجريبي" }),
}));

beforeEach(() => {
  mocks.fetch.mockReset();
  vi.stubGlobal("fetch", mocks.fetch);
});
import { GET as wikiGet } from "../wikipedia/route";

/* وحدة الطقس تخزن مؤقتًا على مستوى الوحدة — نعيد تحميلها لكل حالة */
async function loadWeatherModule() {
  vi.resetModules();
  const mod = await import("../weather/route");
  const { wmoDescription } = await import("@/lib/weather");
  return { weatherGet: mod.GET, wmoDescription };
}

function makeRequest(url: string): NextRequest {
  return { url, headers: new Headers() } as unknown as NextRequest;
}

describe("السند الموسوعي — ويكيبيديا", () => {
  it("يجلب الملخص مباشرة عند تطابق العنوان", async () => {
    mocks.fetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          title: "ثورة التحرير الجزائرية",
          extract: "حرب تحرير وطنية اندلعت في 1 نوفمبر 1954 واستمرت حتى 1962.",
          content_urls: { desktop: { page: "https://ar.wikipedia.org/wiki/x" } },
        }),
        { status: 200 },
      ),
    );
    const res = await wikiGet(makeRequest("https://app/api/reference/wikipedia?q=ثورة التحرير"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.title).toBe("ثورة التحرير الجزائرية");
    expect(body.extract).toContain("1954");
    expect(body.url).toContain("wikipedia");
  });

  it("يعود إلى OpenSearch ثم يجلب أفضل نتيجة", async () => {
    // 1) الملخص المباشر يفشل (404)
    mocks.fetch.mockResolvedValueOnce(new Response("{}", { status: 404 }));
    // 2) بحث OpenSearch يرجع مرشحين
    mocks.fetch.mockResolvedValueOnce(
      new Response(JSON.stringify(["ب", ["بيان أول نوفمبر", "بيان 1 نوفمبر 1954"], [], []]), {
        status: 200,
      }),
    );
    // 3) ملخص المرشح الأول
    mocks.fetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          title: "بيان أول نوفمبر",
          extract: "نص تاريخي أعلن اندلاع الثورة.",
          content_urls: { desktop: { page: "https://ar.wikipedia.org/wiki/y" } },
        }),
        { status: 200 },
      ),
    );
    const res = await wikiGet(makeRequest("https://app/api/reference/wikipedia?q=بيان نوفمبر"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.title).toBe("بيان أول نوفمبر");
    expect(mocks.fetch).toHaveBeenCalledTimes(3);
  });

  it("يرد بلطف عند لا نتائج", async () => {
    mocks.fetch.mockResolvedValue(new Response("{}", { status: 404 }));
    const res = await wikiGet(makeRequest("https://app/api/reference/wikipedia?q=زرار لا وجود له"));
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toContain("لا نتائج");
  });

  it("يرفض استعلامًا أقصر من حرفين", async () => {
    const res = await wikiGet(makeRequest("https://app/api/reference/wikipedia?q=ب"));
    expect(res.status).toBe(400);
  });
});

describe("السند المناخي — Open-Meteo", () => {
  it("يعرض ست مدن بدرجاتها وأوصافها العربية", async () => {
    const { weatherGet } = await loadWeatherModule();
    const cities = [36.75, 35.7, 36.37, 31.62, 31.95, 22.79].map((_, i) => ({
      current: { temperature_2m: 20 + i, weather_code: i === 5 ? 0 : 2 },
    }));
    mocks.fetch.mockResolvedValueOnce(
      new Response(JSON.stringify(cities), { status: 200 }),
    );
    const res = await weatherGet(makeRequest("https://app/api/reference/weather"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.cities).toHaveLength(6);
    expect(body.cities[0].name).toBe("الجزائر العاصمة");
    expect(body.cities[0].temp).toBe(20);
    expect(body.cities[5].description).toBe("صافٍ");
    expect(body.cities[0].description).toBe("غائم جزئيًا");
  });

  it("يستعمل الخزن المؤقت: نداء شبكة واحد لطلبين متتاليين", async () => {
    const { weatherGet } = await loadWeatherModule();
    const cities = Array.from({ length: 6 }, () => ({
      current: { temperature_2m: 25, weather_code: 0 },
    }));
    mocks.fetch.mockResolvedValueOnce(new Response(JSON.stringify(cities), { status: 200 }));
    await weatherGet(makeRequest("https://app/api/reference/weather"));
    await weatherGet(makeRequest("https://app/api/reference/weather"));
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  });

  it("يرد 502 عند تعطل المصدر", async () => {
    const { weatherGet } = await loadWeatherModule();
    mocks.fetch.mockResolvedValueOnce(new Response("{}", { status: 500 }));
    const res = await weatherGet(makeRequest("https://app/api/reference/weather"));
    expect(res.status).toBe(502);
  });
});

describe("أوصاف أكواد WMO", () => {
  it("تغطي الحالات الشائعة", async () => {
    const { wmoDescription } = await loadWeatherModule();
    expect(wmoDescription(0)).toBe("صافٍ");
    expect(wmoDescription(3)).toBe("ملبد بالغيوم");
    expect(wmoDescription(63)).toBe("أمطار متوسطة");
    expect(wmoDescription(75)).toBe("ثلوج");
    expect(wmoDescription(95)).toBe("عاصفة رعدية");
    expect(wmoDescription(9999)).toBe("متقلب");
  });
});
