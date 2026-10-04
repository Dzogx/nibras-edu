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
// اكتب مادة اجتماعيات وشاهد التحول
const subj = await page.$("#subject");
await subj.click({ clickCount: 3 });
await page.type("#subject", "التاريخ والجغرافيا");
await new Promise((r) => setTimeout(r, 1200));
await page.evaluate(() => {
  const unit = document.querySelector('label[for="unit"]');
  unit?.scrollIntoView({ block: "center" });
});
await new Promise((r) => setTimeout(r, 500));
await page.screenshot({ path: "/home/user/nibras-edu/docs/screenshots/20-social-studies-wizard.png" });
// تحقق من النصوص المتكيفة
const labels = await page.evaluate(() => ({
  unit: document.querySelector('label[for="unit"]')?.textContent,
  seq: document.querySelector('label[for="sequence"]')?.textContent,
  title: document.querySelector('label[for="title"]')?.textContent,
  situation: document.body.innerText.includes("نوع الوضعية"),
  segments: document.body.innerText.includes("المقطع الأول"),
}));
console.log("التسميات بعد اختيار الاجتماعيات:", JSON.stringify(labels, null, 1));
await browser.close();
