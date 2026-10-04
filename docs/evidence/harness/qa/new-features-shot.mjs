import puppeteer from "puppeteer";
const BASE = "http://localhost:3000";
const loginRes = await fetch(`${BASE}/api/auth/login`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "demo@nibras-edu.local", password: "Demo1234!" }),
});
const TOKEN = (await loginRes.json()).sessionToken;
const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox"] });
const context = await browser.createBrowserContext();
const page = await context.newPage();
await page.setViewport({ width: 1280, height: 850 });
await page.setCookie({ name: "nibras_session", value: TOKEN, domain: "localhost", path: "/" });
await page.setRequestInterception(true);
page.on("request", (r) => r.continue({ headers: { ...r.headers(), Authorization: `Bearer ${TOKEN}` } }));

// 1) المعالج مع بطاقة الوثيقة المرجعية
await page.goto(`${BASE}/generate`, { waitUntil: "networkidle0", timeout: 60000 });
await page.waitForSelector("#cycle", { timeout: 15000 });
await new Promise((r) => setTimeout(r, 1200));
await page.evaluate(() => {
  const headings = [...document.querySelectorAll("button, p, div")];
  const target = headings.find((h) => h.textContent?.includes("وثيقة مرجعية"));
  target?.scrollIntoView({ block: "center" });
});
await new Promise((r) => setTimeout(r, 600));
await page.screenshot({ path: "/home/user/nibras-edu/docs/screenshots/17-reference-doc-upload.png" });
console.log("✓ لقطة رفع الوثيقة المرجعية");

// 2) صفحة الدليل
await page.goto(`${BASE}/help`, { waitUntil: "networkidle0", timeout: 60000 });
await new Promise((r) => setTimeout(r, 1500));
await page.screenshot({ path: "/home/user/nibras-edu/docs/screenshots/18-help-page.png" });
console.log("✓ لقطة دليل المعلم");

// 3) الهاتف: بيان PWA (فتح كتطبيق — محاكاة mobile viewport)
const mobile = await browser.newPage();
await mobile.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await mobile.goto(`${BASE}/help`, { waitUntil: "networkidle0", timeout: 60000 });
await new Promise((r) => setTimeout(r, 1500));
await mobile.screenshot({ path: "/home/user/nibras-edu/docs/screenshots/19-help-mobile.png" });
console.log("✓ لقطة الدليل على الهاتف");

await context.close();
await browser.close();
