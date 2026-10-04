const { chromium } = require("playwright");
const BASE = "https://nibras-edu.vercel.app";

(async () => {
  const browser = await chromium.launch();
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const mp = await m.newPage();
  await mp.goto(BASE, { waitUntil: "networkidle" });
  await mp.waitForTimeout(2800);
  await mp.screenshot({ path: "shots/final-landing.png" });

  /* دخول + لوحة */
  const d = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const dp = await d.newPage();
  await d.request.post(`${BASE}/api/auth/login`, { data: { email: "ux-audit@nibras-edu.local", password: "UxAudit-2026!" } });
  await dp.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
  await dp.waitForTimeout(2200);
  const skip = dp.locator('button[aria-label="تخطي الجولة"]');
  if (await skip.count()) { await skip.click(); await dp.waitForTimeout(600); }
  await dp.screenshot({ path: "shots/final-dashboard.png" });

  const checks = await dp.evaluate(() => ({
    maqamImg: !!document.querySelector('img[src*="maqam-art"]'),
    flameReal: !!document.querySelector('img[src*="maqam-flame-real"]'),
    flameAnim: !!document.querySelector(".flame-real"),
    hijri: document.body.innerText.includes("ربيع الآخر 1448"),
  }));
  const landing = await mp.evaluate(() => ({
    meteors: document.querySelectorAll(".meteor").length,
    stars: document.querySelectorAll(".star").length,
    maqam: !!document.querySelector('img[src*="maqam-art"]'),
    flame: !!document.querySelector(".flame-real"),
    cta: !!document.querySelector(".glow-cta"),
  }));
  console.log("اللوحة:", checks);
  console.log("الهبوط:", landing);
  await browser.close();
})();
