const { chromium } = require("playwright");
const BASE = "https://nibras-edu.vercel.app";

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const page = await context.newPage();
  await context.request.post(`${BASE}/api/auth/login`, { data: { email: "ux-audit@nibras-edu.local", password: "UxAudit-2026!" } });

  await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);

  /* تخطي الجولة إن ظهرت */
  const skip = page.locator('button[aria-label="تخطي الجولة"]');
  if (await skip.count()) { await skip.click(); await page.waitForTimeout(400); }

  /* 1) التاريخ الهجري في الصفحة */
  const body = await page.evaluate(() => document.body.innerText);
  const hijriLine = body.split("\n").find((l) => l.includes("ربيع")) ?? "(لم يظهر)";
  console.log("✓ سطر التاريخ:", hijriLine.trim());

  /* 2) الوضع المبسط: افتح «المزيد» وعدّ */
  await page.click('button[aria-label="المزيد من الأقسام"]');
  await page.waitForTimeout(500);
  const simpleLinks = await page.locator("aside nav > a").allTextContents();
  console.log("✓ روابط الوضع المبسط:", simpleLinks.length, "→", simpleLinks.map((t) => t.trim().split("\n")[0]).join(" · "));

  /* 3) التحويل للكامل */
  await page.click("text=إظهار كل الأقسام");
  await page.waitForTimeout(600);
  const fullCount = await page.locator("aside nav a").count();
  console.log("✓ روابط الوضع الكامل:", fullCount);
  console.log("✓ الحفظ:", await page.evaluate(() => localStorage.getItem("nibras_nav_mode")));

  /* 4) الثبات بعد إعادة التحميل ثم العودة للمبسط */
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  const skip2 = page.locator('button[aria-label="تخطي الجولة"]');
  if (await skip2.count()) await skip2.click().catch(() => {});
  await page.click('button[aria-label="المزيد من الأقسام"]');
  await page.waitForTimeout(500);
  console.log("✓ بعد إعادة التحميل (كامل محفوظ؟):", await page.locator("aside nav a").count(), "رابط");
  await page.click("text=العودة إلى الوضع المبسّط").catch(async () => {
    await page.getByRole("button", { name: "العودة إلى الوضع المبسّط" }).click();
  });
  await page.waitForTimeout(400);
  console.log("✓ بعد العودة للمبسط:", await page.locator("aside nav > a").count(), "روابط");

  await browser.close();
})();
