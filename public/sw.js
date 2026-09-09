/* ============================================================
 * نبراس — عامل الخدمة (العمل دون اتصال)
 * الطبقة الرابعة من «صندوق الأمان التربوي»:
 *   1) قشرة التطبيق تُخزَّن لتفتح الموقع بدون أنترنت
 *   2) الدروس التي تصفحتها سابقًا تعمل من النسخة المحفوظة
 *   3) ملفات ZIP المحمّلة تعمل دائمًا (لا علاقة لها بالمتصفح)
 * سياسة حذرة: لا يُخزَّن أي طلب POST ولا صفحات الدخول.
 * ============================================================ */

const VERSION = "nibras-offline-v1";
const SHELL_CACHE = `${VERSION}-shell`;
const PAGES_CACHE = `${VERSION}-pages`;
const DATA_CACHE = `${VERSION}-data`;

/* صفحات وثوابت نخزنها مسبقًا عند التثبيت */
const PRECACHE = [
  "/offline",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/manifest.webmanifest",
];

/* واجهات GET التي تُخزَّن للعمل دون اتصال (بيانات الدروس واليوم) */
const CACHEABLE_APIS = ["/api/lessons", "/api/today/context"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await Promise.allSettled(PRECACHE.map((url) => cache.add(new Request(url, { cache: "reload" }))));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      /* تنظيف نسخ قديمة */
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

/* شبكة أولًا مع احتياطي من الذاكرة */
async function networkFirst(request, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === "basic") {
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await cache.match(request, { ignoreSearch: cacheName === DATA_CACHE });
    if (cached) return cached;
    if (fallbackUrl) {
      const fallback = await caches.match(fallbackUrl);
      if (fallback) return fallback;
    }
    throw error;
  }
}

/* ذاكرة أولًا للأصول الثابتة (مصغّرة وموقّعة — لا تتغير) */
async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok) {
    cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  /* 1) التنقل بين الصفحات: شبكة ← نسخة محفوظة ← صفحة دون اتصال */
  if (request.mode === "navigate") {
    event.respondWith(
      networkFirst(request, PAGES_CACHE, "/offline").catch(
        () =>
          new Response(
            "<!DOCTYPE html><html lang=\"ar\" dir=\"rtl\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>دون اتصال — نبراس</title><body style=\"font-family:system-ui;background:#fbfaf7;color:#134e4a;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0\"><div style=\"text-align:center;padding:2rem\"><div style=\"font-size:3rem\">🌿</div><h1 style=\"font-size:1.25rem;margin:.5rem 0\">لا يوجد اتصال بالأنترنت</h1><p style=\"color:#57534e;font-size:.95rem;max-width:26rem\">افتح التطبيق من جديد عند رجوع الاتصال، أو استعمل ملفات ZIP المحمّلة في هاتفك — فهي تعمل دائمًا.</p></div></body></html>",
            { headers: { "Content-Type": "text/html; charset=utf-8" } },
          ),
      ),
    );
    return;
  }

  /* 2) الأصول الثابتة الموقّعة: ذاكرة أولًا */
  const isStatic =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname.endsWith(".svg") ||
    url.pathname.endsWith(".png");
  if (isStatic) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
    return;
  }

  /* 3) بيانات الدروس واليوم: شبكة أولًا مع نسخة محفوظة */
  if (url.pathname.startsWith("/api/") && CACHEABLE_APIS.some((p) => url.pathname.startsWith(p))) {
    event.respondWith(
      networkFirst(request, DATA_CACHE).catch(
        () =>
          new Response(JSON.stringify({ error: "أنت دون اتصال — هذه البيانات غير محفوظة بعد." }), {
            status: 503,
            headers: { "Content-Type": "application/json; charset=utf-8" },
          }),
      ),
    );
    return;
  }

  /* الباقي: الشبكة فقط (لا نتدخل) */
});
