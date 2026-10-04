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

// التاريخ + 4AM + المقطع 1
await page.evaluate(() => {
  [...document.querySelectorAll('[role="radio"]')].find((b) => b.textContent?.includes("التاريخ"))?.click();
});
await new Promise((r) => setTimeout(r, 800));
await page.select("#level", "السنة الرابعة متوسط");
await new Promise((r) => setTimeout(r, 1000));
await page.select("#unit", "المقطع الأول: الوثائق التاريخية (10 سا)");
await new Promise((r) => setTimeout(r, 1500));

// اختار وضعية
await page.select("#sequence", "دراسة نقدية لرسالة بولينياك");
await new Promise((r) => setTimeout(r, 1500));

const result = await page.evaluate(() => ({
  competency: document.querySelector('.bg-amber-50')?.textContent?.trim(),
  title: document.querySelector('.bg-brand-50.text-base')?.textContent?.trim(),
  situationType: document.querySelector('button[aria-pressed="true"]')?.textContent?.trim(),
}));
console.log("=== المعالج بعد اختيار الوضعية ===");
console.log("الكفاءة الختامية (تلقائي):", result.competency?.slice(0, 100) + "...");
console.log("العنوان (تلقائي):", result.title);
console.log("نوع الوضعية:", result.situationType);

await page.evaluate(() => window.scrollTo(0, 300));
await new Promise((r) => setTimeout(r, 500));
await page.screenshot({ path: "/home/user/nibras-edu/docs/screenshots/26-competency-auto.png" });
console.log("\n✓ لقطة الكفاءة التلقائية");
await browser.close();
