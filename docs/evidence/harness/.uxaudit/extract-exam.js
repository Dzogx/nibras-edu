const { chromium } = require("playwright");
const BASE = "https://nibras-edu.vercel.app";
const LESSON_ID = "7e013398-5e14-4fc2-a2ce-feeefc9d69a9";

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const page = await ctx.newPage();
  await ctx.request.post(`${BASE}/api/auth/login`, {
    data: { email: "ux-audit@nibras-edu.local", password: "UxAudit-2026!" },
  });

  await page.goto(`${BASE}/lessons/${LESSON_ID}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);

  /* ابحث عن كل الروابط والأزرار في الصفحة */
  const items = await page.evaluate(() => {
    const links = [...document.querySelectorAll("a")].map(a => ({
      href: a.getAttribute("href"),
      text: a.textContent?.trim().slice(0, 60),
    })).filter(l => l.href);
    const buttons = [...document.querySelectorAll("button")].map(b => b.textContent?.trim().slice(0, 60)).filter(Boolean);
    return { links, buttons };
  });
  console.log("الروابط:", JSON.stringify(items.links.filter(l => !l.href.includes("_next")), null, 2));
  console.log("الأزرار:", items.buttons.join(" | "));

  /* انقر على أي عنصر يشير للتقويم */
  const examLink = items.links.find(l => /تقويم|اختبار|exam|assessment/i.test(l.text ?? ""));
  if (examLink) {
    console.log("\n🔗 فتح التقويم:", examLink.href);
    await page.goto(`${BASE}${examLink.href}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(2000);
  }

  /* انقر على أي زر يوسّع المحتوى */
  for (const btn of ["إظهار", "عرض", "فتح", "تفاصيل"]) {
    const el = page.locator(`button:has-text("${btn}")`).first();
    if (await el.count()) {
      await el.click();
      await page.waitForTimeout(500);
      console.log("📱 نقر على:", btn);
    }
  }

  /* استخرج النص الكامل */
  const fullText = await page.evaluate(() => document.body.innerText);
  console.log("\n═══ النص الكامل (أول 3000 حرف) ═══");
  console.log(fullText.slice(0, 3000));

  await page.screenshot({ path: "shots/exam-detail.png", fullPage: true });
  await browser.close();
})();
