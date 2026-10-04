const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const page = await ctx.newPage();
  for (const [code, url] of [["a","/preview/a"],["b","/preview/b"],["c","/preview/c"],["idx","/preview"]]) {
    await page.goto(`https://nibras-edu.vercel.app${url}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `shots/preview-${code}.png` });
    console.log("✓", code);
  }
  await browser.close();
})();
