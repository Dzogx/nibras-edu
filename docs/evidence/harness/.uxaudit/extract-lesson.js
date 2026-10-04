const { chromium } = require("playwright");
const BASE = "https://nibras-edu.vercel.app";
const LESSON_ID = "7e013398-5e14-4fc2-a2ce-feeefc9d69a9";

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const page = await ctx.newPage();

  /* دخول الويب (كوكيز) */
  await ctx.request.post(`${BASE}/api/auth/login`, {
    data: { email: "ux-audit@nibras-edu.local", password: "UxAudit-2026!" },
  });

  /* اذهب لصفحة الدرس */
  await page.goto(`${BASE}/lessons/${LESSON_ID}`, { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(3000);

  /* استخرج كل النصوص والأقسام */
  const content = await page.evaluate(() => {
    const text = document.body.innerText;
    const sections = [];
    /* كل عنوان h1,h2,h3 + النص بعده */
    for (const h of document.querySelectorAll("h1,h2,h3")) {
      const parent = h.closest("div,section,article");
      if (parent) {
        const label = h.textContent?.trim() ?? "";
        const body = parent.textContent?.trim() ?? "";
        sections.push({ heading: label, preview: body.slice(0, 200) });
      }
    }
    return { text, sections, title: document.title };
  });

  console.log("العنوان:", content.title);
  console.log("\n── الأقسام ──");
  for (const s of content.sections.slice(0, 20)) {
    console.log("▸ " + s.heading + (s.preview !== s.heading ? " | " + s.preview.slice(0, 100) : ""));
  }

  /* ابحث عن التقويم التحصيلي */
  const hasExam = content.text.includes("اختبار") || content.text.includes("تقويم تحصيلي");
  const hasIntegration = content.text.includes("إدماج");
  const hasDocuments = content.text.includes("السند") || content.text.includes("وثيقة");
  const hasPoints = /\d+\s*ن/.test(content.text) || /\d+\s*نقطة/.test(content.text);
  const hasAnswers = content.text.includes("الإجابة") || content.text.includes("النموذجية");

  console.log("\n── الفحص البيداغوجي ──");
  console.log((hasExam ? "✅" : "❌") + " تقويم تحصيلي موجود");
  console.log((hasIntegration ? "✅" : "❌") + " وضعية إدماجية");
  console.log((hasDocuments ? "✅" : "❌") + " سندات ووثائق");
  console.log((hasPoints ? "✅" : "❌") + " نقاط محددة");
  console.log((hasAnswers ? "✅" : "❌") + " إجابات نموذجية");
  console.log((!content.text.includes("وحدة") ? "✅" : "❌") + " لا «وحدة» (مصطلح: مقطع)");

  /* لقطة شاشة */
  await page.screenshot({ path: "shots/generated-lesson.png", fullPage: true });
  console.log("\n📸 لقطة: shots/generated-lesson.png");

  await browser.close();
})();
