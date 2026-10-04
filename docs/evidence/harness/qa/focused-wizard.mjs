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
// تحقق من الحقول الجديدة
const ui = await page.evaluate(() => ({
  context: document.body.innerText.includes("التعليم المتوسط") && document.body.innerText.includes("اجتماعيات"),
  subjects: [...document.querySelectorAll('[role="radio"]')].map((b) => b.textContent?.trim()),
  levels: [...document.querySelectorAll('#level option')].map((o) => o.textContent?.trim()).filter(Boolean),
  situation: document.body.innerText.includes("نوع الوضعية"),
}));
console.log("السياق الثابت (الجزائر | متوسط | اجتماعيات):", ui.context);
console.log("أزرار المواد الثلاث:", ui.subjects.join(" / "));
console.log("المستويات (متوسط فقط):", ui.levels.join(" / "));
console.log("محدد نوع الوضعية ظاهر:", ui.situation);

// اختر التاريخ ثم تحقق من قائمة المقطع
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('[role="radio"]')].find((b) => b.textContent?.includes("التاريخ"));
  btn?.click();
});
await new Promise((r) => setTimeout(r, 800));
await page.select("#level", "السنة الثانية متوسط");
await new Promise((r) => setTimeout(r, 1500));
const unitOptions = await page.$$eval('#unit option', (els) => els.map((e) => e.textContent?.trim()));
console.log("\nمقاطع التاريخ — السنة الثانية متوسط:");
unitOptions.forEach((o) => console.log("  •", o));
await page.evaluate(() => document.querySelector('label[for="unit"]')?.scrollIntoView({ block: "center" }));
await new Promise((r) => setTimeout(r, 500));
await page.screenshot({ path: "/home/user/nibras-edu/docs/screenshots/22-focused-wizard.png" });
console.log("\n✓ لقطة المعالج المركز");
await browser.close();
