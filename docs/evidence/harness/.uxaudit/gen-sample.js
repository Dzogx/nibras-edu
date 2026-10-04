const { chromium } = require("playwright");
const BASE = "https://nibras-edu.vercel.app";

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 794, height: 1123 } }); /* A4 بكسل */
  const page = await ctx.newPage();
  await ctx.request.post(`${BASE}/api/auth/login`, {
    data: { email: "ux-audit@nibras-edu.local", password: "UxAudit-2026!" },
  });

  /* 1) توليد حزمة عبر المعالج — الوضعية التجريبية العامة (فورية، لا AI) */
  console.log("🔄 توليد عبر المعالج…");
  await page.goto(`${BASE}/generate`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);

  /* تخطي الجولة إن ظهرت */
  const skip = page.locator('button[aria-label="تخطي الجولة"]');
  if (await skip.count()) { await skip.click(); await page.waitForTimeout(500); }

  /* املأ الخطوة 1: المستوى + المادة + المقطع + الوضعية */
  await page.selectOption("#level", "السنة الأولى متوسط");
  await page.waitForTimeout(500);
  /* المادة: اختر التاريخ */
  await page.locator('button:has-text("التاريخ")').first().click();
  await page.waitForTimeout(500);
  /* المقطع */
  const unitSelect = page.locator("#unit");
  const options = await unitSelect.locator("option").allTextContents();
  console.log("المقاطع المتاحة:", options.slice(0, 5).join("، "));
  /* اختر المقطع الأول */
  const firstOpt = options.find(o => o.includes("الوثائق"));
  if (firstOpt) {
    await unitSelect.selectOption({ label: firstOpt });
    await page.waitForTimeout(500);
  }
  /* الوضعية */
  const seqSelect = page.locator("#sequence");
  const seqOptions = await seqSelect.locator("option").allTextContents();
  console.log("الوضعيات:", seqOptions.slice(1, 5).join("، "));
  const firstSeq = seqOptions.find(o => o.includes("الآثار") || o.includes("دراسة"));
  if (firstSeq) {
    await seqSelect.selectOption({ label: firstSeq });
    await page.waitForTimeout(500);
  }

  /* اضغط متابعة حتى الخطوة الأخيرة ثم ولّد */
  for (let i = 0; i < 3; i++) {
    const next = page.locator("button:has-text('متابعة')").first();
    if (await next.count()) { await next.click(); await page.waitForTimeout(800); }
  }
  /* زر التوليد */
  const genBtn = page.locator("button:has-text('ولّد'), button:has-text('توليد'), button:has-text('أنشئ')").first();
  if (await genBtn.count()) {
    console.log("📱 بدء التوليد…");
    await genBtn.click();
    /* انتظر الإكمال (المحرك المحلي فوري) */
    await page.waitForTimeout(5000);
    console.log("✓ انتهى التوليد");
  }

  /* 2) اذهب لأحدث درس */
  await page.goto(`${BASE}/lessons`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);
  const lessonLinks = await page.locator("main a[href*='/lessons/']").all();
  if (lessonLinks.length > 0) {
    const latest = lessonLinks[0];
    const href = await latest.getAttribute("href");
    console.log("📄 الدرس:", href);

    /* 3) افتح صفحة الطباعة (معاينة PDF حقيقية) */
    const lessonId = href.split("/").pop();
    await page.goto(`${BASE}/print/lesson_plan/${lessonId}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(3000);

    /* لقطة A4 — هذا ما سيراه الأستاذ عند الطباعة */
    await page.screenshot({ path: "shots/sample-lesson-A4.png", fullPage: true });
    console.log("📸 لقطة A4: shots/sample-lesson-A4.png");

    /* استخرج النص للفحص */
    const text = await page.evaluate(() => document.body.innerText);
    console.log("\n═══ عينة من المذكرة المطبوعة ═══");
    /* أول 40 سطرًا */
    const lines = text.split("\n").filter(l => l.trim().length > 3).slice(0, 40);
    for (const l of lines) console.log("  " + l.slice(0, 90));

    /* فحص المحتوى البيداغوجي */
    console.log("\n═══ الفحص ═══");
    const checks = [
      ["الكفاءة موجودة", /كفاءة|الكفاءة/i.test(text)],
      ["وضعية انطلاقية", /انطلاق|وضعية.*مشكلة/i.test(text)],
      ["مراحل الحصة", /انطلاق.*بناء|بناء.*تركيب|تركيب.*تقويم/i.test(text)],
      ["تقويم", /تقويم/i.test(text)],
      ["سندات", /سند|وثيقة|مصدر/i.test(text)],
      ["لا «وحدة»", !text.includes("وحدة")],
      ["مصطلح «مقطع»", text.includes("مقطع")],
      ["وضعية إدماج", /إدماج/i.test(text)],
    ];
    for (const [n, ok] of checks) console.log((ok ? "✅" : "❌") + " " + n);
    const pass = checks.filter(c => c[1]).length;
    console.log(`📊 ${pass}/${checks.length}`);
  } else {
    console.log("❌ لا دروس");
  }

  await browser.close();
})();
