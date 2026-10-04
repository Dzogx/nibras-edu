const { chromium } = require("playwright");
const BASE = "https://nibras-edu.vercel.app";

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const page = await context.newPage();
  await context.request.post(`${BASE}/api/auth/login`, { data: { email: "ux-audit@nibras-edu.local", password: "UxAudit-2026!" } });
  await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const skip = page.locator('button[aria-label="تخطي الجولة"]');
  if (await skip.count()) { await skip.click(); await page.waitForTimeout(300); }

  const drawer = page.locator("aside:visible"); /* درج الهاتف فقط */
  await page.click('button[aria-label="المزيد من الأقسام"]');
  await page.waitForTimeout(400);
  console.log("مبسط:", await drawer.locator("nav > a").count(), "روابط");

  await drawer.locator("text=إظهار كل الأقسام").click();
  await page.waitForTimeout(500);
  console.log("كامل:", await drawer.locator("nav a").count(), "رابط");
  console.log("الحفظ:", await page.evaluate(() => localStorage.getItem("nibras_nav_mode")));

  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  await page.click('button[aria-label="المزيد من الأقسام"]');
  await page.waitForTimeout(400);
  console.log("بعد التحميل (ثبات الكامل):", await page.locator("aside:visible nav a").count(), "رابط");

  await page.locator("aside:visible").getByRole("button", { name: "العودة إلى الوضع المبسّط" }).click();
  await page.waitForTimeout(400);
  console.log("العودة للمبسط:", await page.locator("aside:visible nav > a").count(), "روابط");
  console.log("الحفظ النهائي:", await page.evaluate(() => localStorage.getItem("nibras_nav_mode")));
  await browser.close();
})();
