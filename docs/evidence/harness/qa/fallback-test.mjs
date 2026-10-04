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
await new Promise((r) => setTimeout(r, 1500));

// اختر التاريخ + 4AM
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('[role="radio"]')].find((b) => b.textContent?.includes("التاريخ"));
  btn?.click();
});
await new Promise((r) => setTimeout(r, 800));
await page.select("#level", "السنة الرابعة متوسط");
await new Promise((r) => setTimeout(r, 1500));

const unitOpts = await page.$$eval('#unit option', (els) => els.map((e) => e.textContent?.trim()).filter(Boolean));
console.log("مقاطع التاريخ 4AM:");
unitOpts.forEach((o) => console.log("  •", o));

// اختار المقطع الأول
await page.select("#unit", unitOpts.find((o) => o.includes("الوثائق")) ?? "");
await new Promise((r) => setTimeout(r, 1500));

const seqOpts = await page.$$eval('#sequence option', (els) => els.map((e) => e.textContent?.trim()).filter(Boolean));
console.log("\nالوضعيات:");
seqOpts.forEach((o) => console.log("  •", o));

await page.evaluate(() => document.querySelector('label[for="sequence"]')?.scrollIntoView({ block: "center" }));
await new Promise((r) => setTimeout(r, 500));
await page.screenshot({ path: "/home/user/nibras-edu/docs/screenshots/24-fallback-working.png" });
console.log("\n✓ لقطة الإثبات");
await browser.close();
