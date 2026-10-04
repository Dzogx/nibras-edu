const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch();
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const mp = await m.newPage();
  await mp.goto("https://nibras-edu.vercel.app", { waitUntil: "networkidle" });
  await mp.waitForTimeout(2000);
  await mp.screenshot({ path: "shots/light-landing-restored.png" });
  const checks = await mp.evaluate(() => ({
    headline: document.body.innerText.includes("وضعية تعليمية واحدة"),
    fullPackage: document.body.innerText.includes("حزمة اجتماعيات كاملة"),
    quickFilter: document.querySelector("input,select") !== null,
    nightGone: !document.querySelector(".meteor") && !document.querySelector('img[src*="maqam-art"]'),
    tryNow: document.body.innerText.includes("جرّب"),
  }));
  console.log("فحوص الاسترجاع:", checks);
  await browser.close();
})();
