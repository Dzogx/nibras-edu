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
await page.waitForSelector("#cycle", { timeout: 15000 });
await page.select("#cycle", "التعليم المتوسط");
await page.waitForFunction(() => !!document.querySelector('#level option[value="السنة الثانية متوسط"]'), { timeout: 10000 });
await page.select("#level", "السنة الثانية متوسط");
const subj = await page.$("#subject");
await subj.click({ clickCount: 3 });
await page.type("#subject", "التاريخ");
await new Promise((r) => setTimeout(r, 1500));
// افتح قائمة المقطع (الوحدة) واقرأ خياراتها
await page.evaluate(() => {
  const unit = document.querySelector('label[for="unit"]');
  unit?.scrollIntoView({ block: "center" });
});
await new Promise((r) => setTimeout(r, 500));
const options = await page.$$eval('#unit option', (els) => els.map((e) => e.textContent?.trim()));
console.log("خيارات المقطع لمادة التاريخ — السنة الثانية متوسط:");
options.forEach((o) => console.log("  •", o));
await page.screenshot({ path: "/home/user/nibras-edu/docs/screenshots/21-official-segments-in-wizard.png" });
console.log("✓ لقطة البرهان جاهزة");
await browser.close();
