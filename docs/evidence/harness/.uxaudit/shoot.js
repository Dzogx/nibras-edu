const { chromium } = require("playwright");

/* ═══ تدقيق تجربة المستخدم بالعين الصناعية ═══
   متصفح حقيقي بقياس هاتف الأستاذ (390×844) — لقطات كاملة لكل الصفحات المهمة */

const BASE = "https://nibras-edu.vercel.app";
const EMAIL = "ux-audit@nibras-edu.local";
const PASSWORD = "UxAudit-2026!";

const PAGES = [
  { name: "01-landing", path: "/", auth: false },
  { name: "02-register", path: "/register", auth: false },
  { name: "03-login", path: "/login", auth: false },
  { name: "04-dashboard", path: "/dashboard", auth: true },
  { name: "05-today", path: "/today", auth: true },
  { name: "06-generate", path: "/generate", auth: true },
  { name: "07-lessons", path: "/lessons", auth: true },
  { name: "08-library", path: "/library", auth: true },
  { name: "09-tools", path: "/tools", auth: true },
  { name: "10-analytics", path: "/analytics", auth: true },
  { name: "11-timetable", path: "/timetable", auth: true },
  { name: "12-settings", path: "/settings", auth: true },
  { name: "13-reserve", path: "/reserve", auth: true },
  { name: "14-gradebook", path: "/gradebook", auth: true },
];

(async () => {
  /* 1) جلب رمز الجلسة عبر دخول التطبيق */
  const loginRes = await fetch(`${BASE}/api/app/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const { token } = await loginRes.json();
  if (!token) throw new Error("لا رمز جلسة");
  console.log("رمز الجلسة ✓");

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  });
  const page = await context.newPage();

  /* 2) دخول الويب — يزرع كوكيز الجلسة في سياق المتصفح (تخدم مكونات الخادم)
        + الرمز في sessionStorage (تخدم نداءات الواجهة) */
  const webLogin = await context.request.post(`${BASE}/api/auth/login`, {
    data: { email: EMAIL, password: PASSWORD },
  });
  console.log("دخول الويب:", webLogin.status());
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.evaluate((t) => sessionStorage.setItem("nibras_token", t), token);
  console.log("الرمز في الجلسة ✓");

  /* 3) التصوير */
  for (const p of PAGES) {
    try {
      await page.goto(`${BASE}${p.path}`, { waitUntil: "networkidle", timeout: 30000 });
      await page.waitForTimeout(1400); /* الحركات والبيانات */
      /* إخفاء الشريط السفلي الثابت كي تظهر اللقطة الكاملة للمحتوى نفسه */
      await page.screenshot({ path: `shots/${p.name}.png`, fullPage: true });
      const h = await page.evaluate(() => document.body.scrollHeight);
      console.log(`✓ ${p.name} (ارتفاع الصفحة: ${h}px)`);
    } catch (e) {
      console.log(`✗ ${p.name}: ${e.message.slice(0, 60)}`);
    }
  }

  await browser.close();
  console.log("اكتمل التصوير");
})();
