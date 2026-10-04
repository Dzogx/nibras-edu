const { chromium } = require("playwright");

/* ═══ تدقيق DOM موضوعي — على قياس الهاتف ═══ */

const BASE = "https://nibras-edu.vercel.app";
const EMAIL = "ux-audit@nibras-edu.local";
const PASSWORD = "UxAudit-2026!";

const PAGES = [
  ["dashboard", "/dashboard"],
  ["today", "/today"],
  ["generate", "/generate"],
  ["tools", "/tools"],
  ["settings", "/settings"],
  ["lessons", "/lessons"],
  ["timetable", "/timetable"],
];

const AUDIT_JS = () => {
  const results = { smallTaps: [], tinyText: [], lowContrast: [], headings: [], longPages: null, stats: {} };

  /* 1) أهداف لمس صغيرة (أزرار وروابط) */
  const els = [...document.querySelectorAll("button, a[href], [role='button']")];
  let tapCount = 0;
  for (const el of els) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    tapCount++;
    const min = Math.min(r.width, r.height);
    if (min < 40 && !el.closest(".no-print")) {
      const label = (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 25);
      results.smallTaps.push({ label, w: Math.round(r.width), h: Math.round(r.height) });
    }
  }
  results.stats.tappable = tapCount;

  /* 2) نصوص دقيقة (أصغر من 11px) */
  const textEls = [...document.querySelectorAll("p, span, a, button, label, h1, h2, h3, td, th, li")];
  for (const el of textEls) {
    if (!el.textContent?.trim() || el.children.length > 0) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs < 11) {
      results.tinyText.push({ text: el.textContent.trim().slice(0, 22), size: fs });
    }
  }

  /* 3) تباين منخفض (نص خافت على خلفية فاتحة) */
  function lum(rgb) {
    const m = rgb.match(/\d+(\.\d+)?/g)?.map(Number) ?? [0, 0, 0];
    const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]);
  }
  for (const el of textEls) {
    if (!el.textContent?.trim() || el.children.length > 0) continue;
    const st = getComputedStyle(el);
    const l1 = lum(st.color);
    let node = el, bg = "rgb(255,255,255)";
    while (node && node !== document.documentElement) {
      const b = getComputedStyle(node).backgroundColor;
      if (b && !b.includes("rgba(0, 0, 0, 0)")) { bg = b; break; }
      node = node.parentElement;
    }
    const l2 = lum(bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    if (ratio < 3.2) {
      results.lowContrast.push({ text: el.textContent.trim().slice(0, 22), ratio: ratio.toFixed(2), color: st.color });
    }
  }

  /* 4) هرمية العناوين */
  results.headings = [...document.querySelectorAll("h1, h2, h3")]
    .slice(0, 8)
    .map((h) => h.tagName + ":" + h.textContent.trim().slice(0, 18));

  /* 5) إحصائيات الصفحة */
  results.longPages = document.body.scrollHeight;
  results.stats.interactiveAboveFold = els.filter((e) => e.getBoundingClientRect().top < 844 && e.getBoundingClientRect().height > 0).length;

  /* تقليم القوائم */
  results.smallTaps = results.smallTaps.slice(0, 8);
  results.tinyText = results.tinyText.slice(0, 8);
  results.lowContrast = results.lowContrast.slice(0, 8);
  return results;
};

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await context.request.post(`${BASE}/api/auth/login`, { data: { email: EMAIL, password: PASSWORD } });

  const report = {};
  for (const [name, path] of PAGES) {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForTimeout(1200);
    report[name] = await page.evaluate(AUDIT_JS);
  }
  await browser.close();

  /* التقرير */
  for (const [name, r] of Object.entries(report)) {
    console.log(`\n═══ ${name} ═══ (ارتفاع: ${r.longPages}px | ${r.stats.tappable} عنصر تفاعلي، ${r.stats.interactiveAboveFold} فوق الشاشة)`);
    if (r.smallTaps.length) console.log("  أهداف لمس صغيرة:", JSON.stringify(r.smallTaps));
    if (r.tinyText.length) console.log("  نصوص دقيقة:", JSON.stringify(r.tinyText));
    if (r.lowContrast.length) console.log("  تباين ضعيف:", JSON.stringify(r.lowContrast));
    console.log("  عناوين:", r.headings.join(" | ").slice(0, 130));
  }
})();
