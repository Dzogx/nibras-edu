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

  /* انقر على زر «الاختبار» في منطقة المحتوى (وليس الشريط الجانبي) */
  const examBtn = page.locator("main button, main [role='button']").filter({ hasText: "الاختبار" }).first();
  if (await examBtn.count()) {
    console.log("📱 نقر على «الاختبار»…");
    await examBtn.click();
    await page.waitForTimeout(3000);
  } else {
    console.log("❌ زر الاختبار غير موجود");
  }

  /* استخرج النص الكامل بعد النقر */
  const fullText = await page.evaluate(() => document.body.innerText);
  console.log("═══ محتوى الاختبار (النص الكامل) ═══");
  console.log(fullText.slice(0, 5000));

  /* فحص بيداغوجي */
  console.log("\n═══ الفحص البيداغوجي ═══");
  const checks = [
    ["وضعيات بسيطة (الجزء الأول)", /بسيط|جزء أول|الجزء الأول/i.test(fullText)],
    ["وضعية إدماجية (الجزء الثاني)", /إدماج|الجزء الثاني/i.test(fullText)],
    ["سندات/وثائق مرافقة", /السند|وثيقة|مصدر/i.test(fullText)],
    ["نقاط محددة", /\d+\s*ن(قطة)?/.test(fullText)],
    ["إجابات نموذجية", /الإجابة|النموذجية|التصحيح/i.test(fullText)],
    ["تدرج الصعوبة", /سهل|صعب|متوسط|تحليل|تذكر/i.test(fullText)],
    ["مصطلح «مقطع» (لا «وحدة»)", !fullText.includes("وحدة")],
    ["معايير التقويم", /الملاءمة|الانسجام|الإتقان|أدوات المادة/i.test(fullText)],
  ];
  let pass = 0;
  for (const [name, ok] of checks) {
    console.log((ok ? "✅" : "❌") + " " + name);
    if (ok) pass++;
  }
  console.log(`\n📊 النتيجة: ${pass}/${checks.length}`);

  await page.screenshot({ path: "shots/exam-opened.png", fullPage: true });
  console.log("📸 لقطة: shots/exam-opened.png");
  await browser.close();
})();
