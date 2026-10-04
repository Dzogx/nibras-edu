import puppeteer from "puppeteer";
const BASE = "http://localhost:3000";
const loginRes = await fetch(`${BASE}/api/auth/login`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "demo@nibras-edu.local", password: "Demo1234!" }),
});
const TOKEN = (await loginRes.json()).sessionToken;
const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
await page.setCookie({ name: "nibras_session", value: TOKEN, domain: "localhost", path: "/" });
await page.setRequestInterception(true);
page.on("request", (r) => r.continue({ headers: { ...r.headers(), Authorization: `Bearer ${TOKEN}` } }));

await page.goto(`${BASE}/generate`, { waitUntil: "networkidle0", timeout: 60000 });
await page.waitForSelector("#level", { timeout: 15000 });
await new Promise((r) => setTimeout(r, 1500));

// التاريخ + 4AM + المقطع الأول
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('[role="radio"]')].find((b) => b.textContent?.includes("التاريخ"));
  btn?.click();
});
await new Promise((r) => setTimeout(r, 800));
await page.select("#level", "السنة الرابعة متوسط");
await new Promise((r) => setTimeout(r, 1000));
await page.select("#unit", "المقطع الأول: الوثائق التاريخية (10 سا)");
await new Promise((r) => setTimeout(r, 1500));

// اختار وضعية
const situations = await page.$$eval('#sequence option', (els) => els.map((e) => e.textContent?.trim()).filter(Boolean));
console.log("الوضعيات:", situations.join(" | "));

// اختار «دراسة نقدية لرسالة بولينياك»
await page.select("#sequence", "دراسة نقدية لرسالة بولينياك");
await new Promise((r) => setTimeout(r, 1000));

// تحقق من الملء التلقائي
const state = await page.evaluate(() => ({
  titleDisplay: document.querySelector('.bg-brand-50.text-base.font-bold')?.textContent?.trim(),
  situationType: document.querySelector('button[aria-pressed="true"]')?.textContent?.trim(),
  hasDomainField: !!document.querySelector('#domain'),
  hasManualTitle: !!document.querySelector('#title:not([type="hidden"])'),
}));
console.log("\n=== حالة المعالج المبسط ===");
console.log("العنوان التلقائي:", state.titleDisplay ?? "(غير ظاهر)");
console.log("نوع الوضعية:", state.situationType ?? "(غير محدد)");
console.log("حقل المجال موجود؟", state.hasDomainField ? "⚠ ما زال موجودًا!" : "✓ أزيل");
console.log("حقل عنوان يدوي؟", state.hasManualTitle ? "⚠ ما زال موجودًا!" : "✓ أزيل");

await page.evaluate(() => window.scrollTo(0, 0));
await new Promise((r) => setTimeout(r, 500));
await page.screenshot({ path: "/home/user/nibras-edu/docs/screenshots/25-simplified-wizard.png" });
console.log("\n✓ لقطة المعالج المبسط");

// اذهب للتالي وتحقق من المرور
await page.evaluate(() => {
  const btns = [...document.querySelectorAll('button')];
  const next = btns.find((b) => b.textContent?.includes("التالي"));
  next?.click();
});
await new Promise((r) => setTimeout(r, 1000));
const step2 = await page.evaluate(() => document.body.innerText.includes("أهداف"));
console.log("الانتقال للمرحلة التالية:", step2 ? "✓ نجح" : "✗ فشل");

await browser.close();
