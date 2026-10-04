const { chromium } = require("playwright");
const BASE = "https://nibras-edu.vercel.app";

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const page = await context.newPage();
  await context.request.post(`${BASE}/api/auth/login`, { data: { email: "ux-audit@nibras-edu.local", password: "UxAudit-2026!" } });
  await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2000); /* حركات + صعود الأقسام */
  const skip = page.locator('button[aria-label="تخطي الجولة"]');
  if (await skip.count()) { await skip.click(); await page.waitForTimeout(600); }
  await page.screenshot({ path: "shots/hero-dashboard.png" });

  /* تحقق DOM: العناصر الحية موجودة */
  const checks = await page.evaluate(() => ({
    flame: !!document.querySelector(".flame-live"),
    core: !!document.querySelector(".flame-core"),
    glow: !!document.querySelector(".flame-glow"),
    mark: !!document.querySelector('svg[aria-label="شعار نبراس — مقام الشهيد"]'),
    amiri: !!document.querySelector(".title-illumined"),
    hairline: !!document.querySelector(".hairline-gold"),
    dateHijri: document.body.innerText.includes("ربيع الآخر 1448"),
  }));
  console.log("فحوص المشهد:", checks);
  await browser.close();
})();
