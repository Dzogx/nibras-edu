const { chromium } = require("playwright");
const BASE = "https://nibras-edu.vercel.app";

(async () => {
  const browser = await chromium.launch();
  /* الهاتف */
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const mp = await m.newPage();
  await mp.goto(BASE, { waitUntil: "networkidle" });
  await mp.waitForTimeout(2500); /* الشهاب قد يعبر، النجوم تتلألأ */
  await mp.screenshot({ path: "shots/night-mobile.png" });

  /* سطح المكتب */
  const d = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const dp = await d.newPage();
  await dp.goto(BASE, { waitUntil: "networkidle" });
  await dp.waitForTimeout(2500);
  await dp.screenshot({ path: "shots/night-desktop.png" });

  /* فحص DOM */
  const checks = await mp.evaluate(() => ({
    stars: document.querySelectorAll(".star").length,
    shooting: !!document.querySelector(".shooting-star"),
    moon: !!document.querySelector('g[transform*="translate(146"]'),
    flame: !!document.querySelector(".flame-live"),
    dawnGlow: document.querySelectorAll(".dawn-glow").length,
    cta: !!document.querySelector(".glow-cta"),
    amiriName: !!document.querySelector(".title-illumined"),
    quickFilter: !!document.querySelector("input, select, button") ,
  }));
  console.log("فحوص المشهد:", checks);
  await browser.close();
})();
