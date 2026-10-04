import puppeteer from "puppeteer";
const BASE = "http://localhost:3000";
const loginRes = await fetch(`${BASE}/api/auth/login`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "demo@nibras-edu.local", password: "Demo1234!" }),
});
const TOKEN = (await loginRes.json()).sessionToken;
const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 850 });
await page.setCookie({ name: "nibras_session", value: TOKEN, domain: "localhost", path: "/" });
await page.setRequestInterception(true);
page.on("request", (r) => r.continue({ headers: { ...r.headers(), Authorization: `Bearer ${TOKEN}` } }));

await page.goto(`${BASE}/generate`, { waitUntil: "networkidle0", timeout: 60000 });
await page.waitForSelector("#level", { timeout: 15000 });

// اختبار: التاريخ + 4AM + المقطع الأول
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('[role="radio"]')].find((b) => b.textContent?.includes("التاريخ"));
  btn?.click();
});
await new Promise((r) => setTimeout(r, 800));
await page.select("#level", "السنة الرابعة متوسط");
await new Promise((r) => setTimeout(r, 1200));
const unitOpts = await page.$$eval('#unit option', (els) => els.map((e) => e.textContent?.trim()));
console.log("مقاطع التاريخ 4AM:", unitOpts.filter(o => o && !o.includes("اختر") && !o.includes("يدوي")).join(" / "));

await page.select("#unit", "المقطع الأول: الوثائق التاريخية (10 سا)");
await new Promise((r) => setTimeout(r, 1500));
const seqOpts = await page.$$eval('#sequence option', (els) => els.map((e) => e.textContent?.trim()).filter(Boolean));
console.log("\n=== الوضعيات الرسمية للتاريخ 4AM — الوثائق التاريخية ===");
seqOpts.forEach((o) => console.log("  •", o));

// اختيار وضعية إدماج كلي
await page.evaluate(() => {
  const sel = document.querySelector('#sequence');
  const opt = [...sel.options].find((o) => o.textContent?.includes("★"));
  if (opt) {
    sel.value = opt.value;
    sel.dispatchEvent(new Event("change", { bubbles: true }));
  }
});
await new Promise((r) => setTimeout(r, 800));
const situationType = await page.evaluate(() => {
  const btns = [...document.querySelectorAll('button[aria-pressed]')];
  const integration = btns.find((b) => b.textContent?.includes("إدماج"));
  return integration ? integration.getAttribute("aria-pressed") : "غير محدد";
});
console.log(`\nنوع الوضعية تُبِع تلقائيًا لـ «إدماج كلي»؟ ${situationType === "true" ? "✓ نعم" : "✗ لا (" + situationType + ")"}`);

await page.evaluate(() => document.querySelector('label[for="sequence"]')?.scrollIntoView({ block: "center" }));
await new Promise((r) => setTimeout(r, 500));
await page.screenshot({ path: "/home/user/nibras-edu/docs/screenshots/23-situations-in-wizard.png" });
console.log("\n✓ لقطة الوضعيات");
await browser.close();
