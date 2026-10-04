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

// فحص شامل: كل مستوى × كل مادة
const subjects = ["التاريخ", "الجغرافيا", "التربية المدنية"];
const levels = ["السنة الأولى متوسط", "السنة الثانية متوسط", "السنة الثالثة متوسط", "السنة الرابعة متوسط"];

for (const subject of subjects) {
  await page.evaluate((subj) => {
    const btn = [...document.querySelectorAll('[role="radio"]')].find((b) => b.textContent?.includes(subj));
    btn?.click();
  }, subject);
  await new Promise((r) => setTimeout(r, 600));

  for (const level of levels) {
    await page.select("#level", level);
    await new Promise((r) => setTimeout(r, 1000));
    const units = await page.$$eval('#unit option', (els) => els.map((e) => e.textContent?.trim()).filter((o) => o && !o.includes("اختر") && !o.includes("يدوي")));
    
    // اختار المقطع الأول
    if (units.length > 0) {
      const firstUnit = units[0];
      await page.select("#unit", firstUnit);
      await new Promise((r) => setTimeout(r, 1200));
      const situations = await page.$$eval('#sequence option', (els) => els.map((e) => e.textContent?.trim()).filter((o) => o && !o.includes("اختر") && !o.includes("يدوي")));
      console.log(`\n${subject} — ${level}`);
      console.log(`  المقطع: ${firstUnit}`);
      console.log(`  الوضعيات (${situations.length}):`);
      situations.forEach((s) => console.log(`    ${s.startsWith("★") ? "★" : "•"} ${s.replace("★ ", "")}`));
    }
  }
}

await browser.close();
console.log("\n✓ اكتمل الفحص الشامل");
