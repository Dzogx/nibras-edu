import puppeteer from "puppeteer";
const BASE = "http://localhost:3000";
const loginRes = await fetch(`${BASE}/api/auth/login`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "demo@nibras-edu.local", password: "Demo1234!" }),
});
const TOKEN = (await loginRes.json()).sessionToken;
const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.setCookie({ name: "nibras_session", value: TOKEN, domain: "localhost", path: "/" });

// لقطات "بعد الإصلاح" للعرض
await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle0", timeout: 45000 });
await new Promise((r) => setTimeout(r, 2000));
await page.screenshot({ path: "/home/user/nibras-edu/docs/screenshots/mobile-audit/fixed-dashboard-mobile.png" });

// درس المعلم الجديد من رحلة الاختبار (ابحث عنه)
const lessonsRes = await fetch(`${BASE}/api/lessons`, { headers: { Authorization: `Bearer ${TOKEN}` } });
const lessons = (await lessonsRes.json()).lessons;
const mine = lessons.find((l) => l.title.includes("التمثيل الغذائي"));
if (mine) {
  await page.goto(`${BASE}/lessons/${mine.id}`, { waitUntil: "networkidle0", timeout: 45000 });
  await new Promise((r) => setTimeout(r, 2500));
  await page.screenshot({ path: "/home/user/nibras-edu/docs/screenshots/mobile-audit/lesson-mobile.png" });
  console.log("✓ لقطة درس الرحلة على الهاتف");
}
console.log("✓ لقطات ما بعد الإصلاح جاهزة");
await browser.close();
