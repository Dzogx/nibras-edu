const { chromium } = require("playwright");
const BASE = "https://nibras-edu.vercel.app";

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const page = await context.newPage();
  await context.request.post(`${BASE}/api/auth/login`, { data: { email: "ux-audit@nibras-edu.local", password: "UxAudit-2026!" } });

  /* 1) الوضع المبسط افتراضيًا — افتح قائمة المزيد وعدّ الروابط */
  await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  const dateText = await page.locator("text=/ربيع/").first().textContent().catch(() => null);
  console.log("سطر التاريخ في اللوحة:", dateText?.trim());

  await page.click('button[aria-label="المزيد من الأقسام"]');
  await page.waitForTimeout(400);
  const simpleLinks = await page.locator("aside nav > a").allTextContents();
  const hasSimpleBox = await page.locator("text=هذا هو").count();
  console.log("روابط الوضع المبسط:", simpleLinks.length, simpleLinks.map((t) => t.trim().split("\n")[0]).join(" · "));
  console.log("صندوق التوضيح حاضر:", hasSimpleBox > 0);

  /* 2) التحويل للوضع الكامل — القسمآت الـ19 تظهر والحفظ يعمل */
  await page.click("text=إظهار كل الأقسام");
  await page.waitForTimeout(500);
  const fullLinks = await page.locator("aside nav a").count();
  console.log("روابط الوضع الكامل:", fullLinks);
  const saved = await page.evaluate(() => localStorage.getItem("nibras_nav_mode"));
  console.log("الحفظ:", saved);

  /* 3) إعادة التحميل — التفضيل يبقى (الوضع الكامل) ثم العودة للمبسط */
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await page.click('button[aria-label="المزيد من الأقسام"]');
  await page.waitForTimeout(400);
  const persisted = await page.locator("aside nav a").count();
  console.log("بعد إعادة التحميل (يفترض كامل محفوظ):", persisted, "رابط");

  await browser.close();
})();
