/* ============================================================
 * نبراس — Service Worker لعدة الهاتف (صدفة Flutter)
 * ------------------------------------------------------------
 * لماذا يدويًا؟ بُنيت الصدفة بـ --no-service-worker فكان كل زيارة
 * تعيد دفع ≈1.24MB ولا عمل دون إنترنت رغم وعد الواجهة. هذا SW
 * يخزّن مسبقًا نواة التشغيل ويخدُم منها، مع تخزينruntime لكل ما
 * يمرّ (خطوط جوجل inclusa).
 *
 * قاعدة صارمة: عند أي تحديث لملفات /app (بناء Flutter جديد أو
 * تعديل الصدفة) تُرقَّم VERSION — وهي آلية الإبطال الوحيدة لأن
 * أسماء الأصول غير مبعثرة (unhashed).
 * ============================================================ */
const VERSION = "2026-10-10.2"; /* صدفة معاد بناؤها (Flutter 3.47.7) */
const CACHE = `nibras-app-${VERSION}`;

const CORE = [
  "/app/",
  "/app/index.html",
  "/app/flutter_bootstrap.js",
  "/app/main.dart.js",
  "/app/manifest.json",
  "/app/icons/Icon-192.png",
  "/app/icons/Icon-512.png",
  "/app/icons/Icon-maskable-192.png",
  "/app/icons/Icon-maskable-512.png",
  "/app/assets/AssetManifest.bin",
  "/app/assets/AssetManifest.bin.json",
  "/app/assets/FontManifest.json",
  "/app/assets/fonts/MaterialIcons-Regular.otf",
  "/app/assets/shaders/ink_sparkle.frag",
  "/app/assets/shaders/stretch_effect.frag",
  "/app/assets/packages/cupertino_icons/assets/CupertinoIcons.ttf",
  "/app/assets/assets/brand/emblem_circle.png",
  "/app/assets/assets/brand/maqam_flame.png",
  "/app/assets/assets/brand/nibras_logo.png",
  "/app/assets/assets/fonts/Cairo-400.ttf",
  "/app/assets/assets/fonts/Cairo-700.ttf",
  "/app/assets/assets/fonts/Cairo-900.ttf",
  "/app/assets/assets/fonts/Tajawal-400.ttf",
  "/app/assets/assets/fonts/Tajawal-500.ttf",
  "/app/assets/assets/fonts/Tajawal-700.ttf",
];

/* الطبقة الأولى تكفي للإقلاع دون إنترنت؛ النواة تُخزَّن تاليا */
const TIER1 = ["/app/", "/app/index.html", "/app/flutter_bootstrap.js", "/app/manifest.json"];

self.addEventListener("install", (event) => {
  /* التفعيل فوريًا: الإقلاع دون إنترنت لا ينتظر تخزين 3MB */
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      await Promise.allSettled(TIER1.map((u) => cache.add(new Request(u, { cache: "reload" }))));
      /* فشل مورد واحد لا يُسقط التثبيت */
      await Promise.allSettled(CORE.map((u) => cache.add(new Request(u, { cache: "reload" }))));
    }),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("nibras-app-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; /* pass-through: كل ما عدا GET للشبكة مباشرة */
  const url = new URL(req.url);

  /* تنقّلات داخل الصدفة: شبكة أولًا ثم المخزون (إقلاع دون إنترنت) */
  if (req.mode === "navigate" && url.pathname.startsWith("/app")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("/app/index.html", copy));
          return res;
        })
        .catch(() => caches.match("/app/index.html")),
    );
    return;
  }

  /* نفس النطاق تحت /app + خطوط خارجية: مخزون أولًا ثم شبكة وتخزين */
  const inScope = url.origin === location.origin && url.pathname.startsWith("/app/");
  const extFont = url.origin.endsWith("fonts.gstatic.com") || url.origin.endsWith("fonts.googleapis.com");
  if (inScope || extFont) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req)
            .then((res) => {
              if (res.ok || res.type === "opaque") {
                const copy = res.clone();
                caches.open(CACHE).then((c) => c.put(req, copy));
              }
              return res;
            })
            .catch(() => caches.match("/app/index.html")),
      ),
    );
  }
});
