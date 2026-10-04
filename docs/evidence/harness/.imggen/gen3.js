const sharp = require("sharp");
const fs = require("fs");

/* ═══ هندسة المقام الرسمية — من MaqamPainter (لوحة 120×240) مكبّرة إلى مربع 240 ═══
   التحويل: x' = 70 + 0.8333x ، y' = 20 + 0.8333y */
const P = (x, y) => `${(70 + x * 0.8333).toFixed(1)},${(20 + y * 0.8333).toFixed(1)}`;
const path = (d) => d; // للمسارات الجاهزة أدناه

/* المسارات المحوّلة */
const flame = `M ${P(60,6)} C ${P(67.5,15)} ${P(71.5,25)} ${P(66.5,34.5)} C ${P(63.5,40.5)} ${P(56.5,40.5)} ${P(53.5,34.5)} C ${P(48.5,25)} ${P(52.5,15)} ${P(60,6)} Z`;
const core  = `M ${P(60,20)} C ${P(63.5,25.5)} ${P(64.5,30)} ${P(62,33.5)} C ${P(60,36)} ${P(57.5,35.5)} ${P(56.5,33)} C ${P(55,29.5)} ${P(57.5,24.5)} ${P(60,20)} Z`;
const collar = `M ${P(53,48)} L ${P(67,48)} L ${P(63,59)} L ${P(57,59)} Z`;
const bladeL = `M ${P(56,52)} C ${P(42,100)} ${P(22,165)} ${P(10,238)} L ${P(26,238)} C ${P(34,168)} ${P(46,112)} ${P(62,60)} Z`;
const bladeR = `M ${P(64,52)} C ${P(78,100)} ${P(98,165)} ${P(110,238)} L ${P(94,238)} C ${P(86,168)} ${P(74,112)} ${P(58,60)} Z`;
const bladeC = `M ${P(54,56)} C ${P(51,110)} ${P(52,170)} ${P(47,238)} L ${P(73,238)} C ${P(68,170)} ${P(69,110)} ${P(66,56)} Z`;
const halo = { cx: 70 + 60*0.8333, cy: 20 + 24*0.8333, r: 28*0.8333 };

/** الرمز — نسخة بألوان معطاة */
function markSvg({ side, center, collarFill, flameFill, coreFill, haloColor, haloStops }) {
  const glowStops = haloStops ?? [
    ["0%", "0.38"], ["55%", "0.14"], ["100%", "0"],
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240" role="img" aria-label="شعار نبراس — مقام الشهيد">
  <defs>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      ${glowStops.map(([o, a]) => `<stop offset="${o}" stop-color="${haloColor}" stop-opacity="${a}"/>`).join("")}
    </radialGradient>
  </defs>
  <circle cx="${halo.cx.toFixed(1)}" cy="${halo.cy.toFixed(1)}" r="${halo.r.toFixed(1)}" fill="url(#glow)"/>
  <path d="${flame}" fill="${flameFill}"/>
  <path d="${core}" fill="${coreFill}"/>
  <path d="${collar}" fill="${collarFill}"/>
  <path d="${bladeL}" fill="${side}"/>
  <path d="${bladeR}" fill="${side}"/>
  <path d="${bladeC}" fill="${center}"/>
</svg>`;
}

/* النسخة الفاتحة (الرسمية — ألوان التطبيق) */
const lightMark = markSvg({
  side: "#0d9488", center: "#14b8a6", collarFill: "#0f766e",
  flameFill: "#f59e0b", coreFill: "#fde68a", haloColor: "#f59e0b",
});
/* النسخة المعكوسة (خلفيات داكنة — زمردي/ذهبي) */
const reversedMark = markSvg({
  side: "#f5f2ea", center: "#e9d28a", collarFill: "#c9a227",
  flameFill: "#fbbf24", coreFill: "#fde68a", haloColor: "#fbbf24",
});

fs.writeFileSync("/home/user/brand/nibras-mark-maqam.svg", lightMark);
fs.writeFileSync("/home/user/brand/nibras-mark-maqam-reversed.svg", reversedMark);
console.log("ملفا الشعار الجديد محفوظان في brand/ ✓");

(async () => {
  /* ═══ شعارات الموقع (لوك-أب أفقي 600×332 شفاف) ═══ */
  const KUFI = "'Noto Kufi Arabic','Segoe UI',Tahoma,sans-serif";
  async function lockup({ word, tagline, wordColor, tagColor, markSvgStr, file }) {
    const markBuf = await sharp(Buffer.from(markSvgStr), { density: 300 }).resize({ height: 264 }).png().toBuffer();
    const m = await sharp(markBuf).metadata();
    const base = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 332" width="600" height="332">
  <text x="428" y="168" text-anchor="end" font-family="${KUFI}" font-weight="800" font-size="128" fill="${wordColor}">نبراس</text>
  <text x="428" y="238" text-anchor="end" font-family="${KUFI}" font-weight="500" font-size="31" fill="${tagColor}">منظومة ذكية لأساتذة الاجتماعيات — الجزائر</text>
</svg>`);
    await sharp(base).png().toFile("/tmp/lockup-base.png");
    await sharp("/tmp/lockup-base.png")
      .composite([{ input: markBuf, top: 34, left: 600 - 30 - m.width }])
      .png({ compressionLevel: 9 })
      .toFile(file);
    console.log("لوك-أب:", file, `${m.width}×${m.height} للرمز`);
  }

  await lockup({
    word: "نبراس", wordColor: "#f5f2ea", tagColor: "#a7c0b8",
    markSvgStr: reversedMark, file: "/home/user/nibras-edu/public/brand/logo-dark.png",
  });
  await lockup({
    word: "نبراس", wordColor: "#0f766e", tagColor: "#57534e",
    markSvgStr: lightMark, file: "/home/user/nibras-edu/public/brand/logo-light.png",
  });

  /* ═══ غلاف فيسبوك 1640×624 ═══ */
  const GOLD_SOFT = "#e9d28a", GOLD_DEEP = "#c9a227", GOLD = "#d9b64a";
  const IVORY = "#f5f2ea", MUTED = "#a7c0b8";
  const star8 = (cx, cy, r, o) => `<g fill="${GOLD}" opacity="${o}"><rect x="${cx-r/2}" y="${cy-r/2}" width="${r}" height="${r}"/><rect x="${cx-r/2}" y="${cy-r/2}" width="${r}" height="${r}" transform="rotate(45 ${cx} ${cy})"/></g>`;
  const coverSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1640" height="624" viewBox="0 0 1640 624" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0e352f"/><stop offset="0.55" stop-color="#15483e"/><stop offset="1" stop-color="#1d6455"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${GOLD_SOFT}"/><stop offset="1" stop-color="${GOLD_DEEP}"/>
    </linearGradient>
  </defs>
  <rect width="1640" height="624" fill="url(#bg)"/>
  <g opacity="0.10" stroke="${GOLD}" fill="none" stroke-width="2">
    <circle cx="180" cy="90" r="70"/><circle cx="180" cy="90" r="95" stroke-dasharray="3 7"/>
    <circle cx="120" cy="520" r="46"/><circle cx="1620" cy="600" r="80"/>
    <path d="M 0 560 Q 300 500, 620 555 T 1240 540"/>
  </g>
  ${star8(118, 88, 16, 0.35)}${star8(1090, 92, 13, 0.22)}${star8(240, 520, 12, 0.25)}
  <rect x="26" y="26" width="1588" height="572" rx="18" fill="none" stroke="${GOLD}" stroke-width="2.5" opacity="0.55"/>
  <rect x="38" y="38" width="1564" height="548" rx="12" fill="none" stroke="${GOLD}" stroke-width="1" opacity="0.25"/>
  <text x="1150" y="228" text-anchor="end" font-family="${KUFI}" font-weight="800" font-size="150" fill="url(#gold)">نبراس</text>
  <line x1="560" y1="272" x2="1150" y2="272" stroke="${GOLD}" stroke-width="2" opacity="0.7"/>
  ${star8(1188, 272, 13, 0.8)}
  <text x="1150" y="356" text-anchor="end" font-family="${KUFI}" font-weight="500" font-size="58" fill="${IVORY}">منظومة ذكية لأساتذة الاجتماعيات — الجزائر</text>
  <text x="1150" y="432" text-anchor="end" font-family="${KUFI}" font-weight="400" font-size="46" fill="${MUTED}">التعليم المتوسط · وفق المخططات السنوية الرسمية</text>
  <text x="1150" y="532" text-anchor="end" font-family="${KUFI}" font-weight="400" font-size="40" fill="${GOLD_SOFT}">nibras-edu.vercel.app</text>
</svg>`;
  const coverBase = await sharp(Buffer.from(coverSvg)).png().toBuffer();
  const markCover = await sharp(Buffer.from(reversedMark), { density: 300 }).resize({ height: 420 }).png().toBuffer();
  const mcMeta = await sharp(markCover).metadata();
  await sharp(coverBase)
    .composite([{ input: markCover, top: Math.round((624 - 420) / 2), left: 1554 - 46 - mcMeta.width }])
    .png({ compressionLevel: 9 })
    .toFile("/home/user/نبراس-غلاف-فيسبوك.png");

  /* ═══ صورة الملف 1080×1080 ═══ */
  const profSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0e352f"/><stop offset="1" stop-color="#1d6455"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="1080" fill="url(#bg)"/>
  <circle cx="540" cy="540" r="492" fill="none" stroke="${GOLD}" stroke-width="7" opacity="0.85"/>
  <circle cx="540" cy="540" r="470" fill="none" stroke="${GOLD}" stroke-width="2" opacity="0.4" stroke-dasharray="3 9"/>
  <text x="540" y="912" text-anchor="middle" font-family="${KUFI}" font-weight="800" font-size="118" fill="${GOLD_SOFT}">نبراس</text>
</svg>`;
  const profBase = await sharp(Buffer.from(profSvg)).png().toBuffer();
  const markProf = await sharp(Buffer.from(reversedMark), { density: 300 }).resize({ height: 620 }).png().toBuffer();
  const mpMeta = await sharp(markProf).metadata();
  await sharp(profBase)
    .composite([{ input: markProf, top: Math.round(440 - 620 / 2), left: Math.round(540 - mpMeta.width / 2) }])
    .png({ compressionLevel: 9 })
    .toFile("/home/user/نبراس-صورة-الصفحة.png");

  console.log("غلاف وصورة فيسبوك ✓");

  /* ═══ التحقق الفيزيائي ═══ */
  async function zone(file, x0, y0, x1, y1) {
    const { data, info } = await sharp(file).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).raw().toBuffer({ resolveWithObject: true });
    let bright = 0, white = 0, gold = 0, teal = 0, total = (x1 - x0) * (y1 - y0);
    for (let i = 0; i < data.length; i += info.channels) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (r + g + b > 330) bright++;
      if (r > 210 && g > 205 && b > 185) white++;
      if (r > 150 && g > 110 && b < 140 && r > b + 50) gold++;
      if (g > 100 && g > r + 30 && b > r && b < g) teal++;
    }
    return { bright: bright / total, white: white / total, gold: gold / total, teal: teal / total };
  }

  const cover = "/home/user/نبراس-غلاف-فيسبوك.png";
  const markX = 1554 - 46 - mcMeta.width;
  const markZone = await zone(cover, markX + 10, 100, markX + mcMeta.width - 10, 520);
  const titleZone = await zone(cover, 560, 100, 1150, 235);
  console.log("\n═══ الغلاف ═══");
  console.log("منطقة المقام: أبيض", (markZone.white * 100).toFixed(1) + "% | ذهبي", (markZone.gold * 100).toFixed(1) + "% (الشفرات البيضاء + الشعلة الذهبية)");
  console.log("حبر «نبراس»:", (titleZone.bright * 100).toFixed(1) + "%");

  const prof = "/home/user/نبراس-صورة-الصفحة.png";
  const pMark = await zone(prof, 540 - 170, 440 - 260, 540 + 170, 440 + 220);
  const pName = await zone(prof, 380, 810, 700, 930);
  console.log("═══ الصورة ═══");
  console.log("المقام: أبيض", (pMark.white * 100).toFixed(1) + "% | ذهبي", (pMark.gold * 100).toFixed(1) + "%");
  console.log("حبر «نبراس»:", (pName.bright * 100).toFixed(1) + "%");

  for (const f of ["/home/user/nibras-edu/public/brand/logo-dark.png", "/home/user/nibras-edu/public/brand/logo-light.png"]) {
    const meta = await sharp(f).metadata();
    const z = await zone(f, 0, 0, meta.width, meta.height);
    console.log(f.split("/").pop(), `→ ${meta.width}×${meta.height}`, "| مضيء:", (z.bright * 100).toFixed(1) + "% | أبيض:", (z.white * 100).toFixed(1) + "% | فيروزي:", (z.teal * 100).toFixed(1) + "%");
  }
})();
