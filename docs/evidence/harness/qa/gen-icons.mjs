import puppeteer from "puppeteer";
const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();
import fs from "fs";
const svg = fs.readFileSync("/home/user/nibras-edu/src/app/icon.svg", "utf-8");
for (const size of [192, 512]) {
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  await page.setContent(`<html><body style="margin:0">${svg.replace('viewBox="0 0 64 64"', `viewBox="0 0 64 64" width="${size}" height="${size}"`)}</body></html>`);
  await page.screenshot({ path: `/home/user/nibras-edu/public/icons/icon-${size}.png`, omitBackground: false });
  console.log(`✓ icon-${size}.png`);
}
// أيقونة Appletouch (180px) بخلفية صلبة
await page.setViewport({ width: 180, height: 180, deviceScaleFactor: 1 });
await page.setContent(`<html><body style="margin:0;background:#0d9488">${svg.replace('viewBox="0 0 64 64"', `viewBox="0 0 64 64" width="180" height="180"`)}</body></html>`);
await page.screenshot({ path: "/home/user/nibras-edu/public/icons/apple-touch-icon.png" });
console.log("✓ apple-touch-icon.png");
await browser.close();
