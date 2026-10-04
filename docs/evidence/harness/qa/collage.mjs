import puppeteer from "puppeteer";
const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox", "--allow-file-access-from-files"] });
const page = await browser.newPage();
await page.setViewport({ width: 2036, height: 1200 });
await page.goto("file:///home/user/nibras-edu/docs/screenshots/teacher-journey/collage.html", { waitUntil: "networkidle0", timeout: 60000 });
await page.evaluate(async () => {
  await Promise.all([...document.images].map((img) => img.complete ? Promise.resolve() : new Promise((res) => { img.onload = img.onerror = res; })));
  await document.fonts.ready;
});
await new Promise((r) => setTimeout(r, 1200));
await page.screenshot({ path: "/home/user/nibras-edu/docs/screenshots/teacher-journey/00-journey-overview.png", fullPage: true });
await browser.close();
console.log("✓ لوحة رحلة المعلم جاهزة");
