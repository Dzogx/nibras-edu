const sharp = require("sharp");
const fs = require("fs");

const GOLD_SOFT = "#e9d28a", GOLD_DEEP = "#c9a227", GOLD = "#d9b64a";
const IVORY = "#f5f2ea", MUTED = "#a7c0b8";
const KUFI = "'Noto Kufi Arabic','Segoe UI',Tahoma,sans-serif";

function star8(cx, cy, r, fill, opacity = 1) {
  return `<g fill="${fill}" opacity="${opacity}"><rect x="${cx - r/2}" y="${cy - r/2}" width="${r}" height="${r}"/><rect x="${cx - r/2}" y="${cy - r/2}" width="${r}" height="${r}" transform="rotate(45 ${cx} ${cy})"/></g>`;
}

(async () => {
  /* 1) الشعار الرسمي المعكوس: تحويل إلى PNG عالي الدقة ثم قصّ الهوامش */
  const markPng = await sharp("/home/user/brand/nibras-mark-reversed.svg", { density: 400 })
    .resize({ width: 640, height: 640 })
    .png().toBuffer();
  const trimmed = await sharp(markPng).trim({ threshold: 12 }).toBuffer({ resolveWithObject: true });
  const markW = trimmed.info.width, markH = trimmed.info.height;
  console.log("أبعاد الشعار بعد القص:", markW + "×" + markH, `(نسبة ${(markW/markH).toFixed(2)})`);

  /* 2) الغلاف 1640×624 */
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
  ${star8(118, 88, 16, GOLD, 0.35)}
  ${star8(1090, 92, 13, GOLD, 0.22)}
  ${star8(240, 520, 12, GOLD, 0.25)}
  <rect x="26" y="26" width="1588" height="572" rx="18" fill="none" stroke="${GOLD}" stroke-width="2.5" opacity="0.55"/>
  <rect x="38" y="38" width="1564" height="548" rx="12" fill="none" stroke="${GOLD}" stroke-width="1" opacity="0.25"/>

  <!-- الكلمة الرسمية بخط الشعار (Noto Kufi 800) + الشعار النصي الرسمي -->
  <text x="1150" y="228" text-anchor="end" font-family="${KUFI}" font-weight="800" font-size="150" fill="url(#gold)">نبراس</text>
  <line x1="560" y1="272" x2="1150" y2="272" stroke="${GOLD}" stroke-width="2" opacity="0.7"/>
  ${star8(1188, 272, 13, GOLD, 0.8)}
  <text x="1150" y="356" text-anchor="end" font-family="${KUFI}" font-weight="500" font-size="58" fill="${IVORY}">منظومة ذكية لأساتذة الاجتماعيات — الجزائر</text>
  <text x="1150" y="432" text-anchor="end" font-family="${KUFI}" font-weight="400" font-size="46" fill="${MUTED}">التعليم المتوسط · وفق المخططات السنوية الرسمية</text>
  <text x="1150" y="532" text-anchor="end" font-family="${KUFI}" font-weight="400" font-size="40" fill="${GOLD_SOFT}">nibras-edu.vercel.app</text>
</svg>`;

  const coverBase = await sharp(Buffer.from(coverSvg)).png().toBuffer();
  /* الشعار الرسمي يمينًا: ارتفاع 350px (نسبة عرضه) متمركز عموديًا */
  const markCoverH = 350;
  const markCoverW = Math.round(markW * (markCoverH / markH));
  const markCover = await sharp(trimmed.data).resize({ width: markCoverW, height: markCoverH }).png().toBuffer();
  const markX = 1590 - 46 - markCoverW; /* هامش الإطار */
  const markY = Math.round((624 - markCoverH) / 2);
  await sharp(coverBase)
    .composite([{ input: markCover, top: markY, left: markX }])
    .png({ compressionLevel: 9 })
    .toFile("/home/user/نبراس-غلاف-فيسبوك.png");

  /* 3) صورة الملف 1080×1080 — نمط الأيقونة الرسمية باللوحة الزمردية */
  const profileSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0e352f"/><stop offset="1" stop-color="#1d6455"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="1080" fill="url(#bg)"/>
  <circle cx="540" cy="540" r="492" fill="none" stroke="${GOLD}" stroke-width="7" opacity="0.85"/>
  <circle cx="540" cy="540" r="470" fill="none" stroke="${GOLD}" stroke-width="2" opacity="0.4" stroke-dasharray="3 9"/>
  <text x="540" y="905" text-anchor="middle" font-family="${KUFI}" font-weight="800" font-size="120" fill="${GOLD_SOFT}">نبراس</text>
</svg>`;
  const profBase = await sharp(Buffer.from(profileSvg)).png().toBuffer();
  const markProfH = 480;
  const markProfW = Math.round(markW * (markProfH / markH));
  const markProf = await sharp(trimmed.data).resize({ width: markProfW, height: markProfH }).png().toBuffer();
  await sharp(profBase)
    .composite([{ input: markProf, top: Math.round(430 - markProfH / 2), left: Math.round(540 - markProfW / 2) }])
    .png({ compressionLevel: 9 })
    .toFile("/home/user/نبراس-صورة-الصفحة.png");

  console.log("أُنشئ الملفان ✓");

  /* ═══ 4) التحقق الفيزيائي ═══ */
  async function zone(file, x0, y0, x1, y1) {
    const { data, info } = await sharp(file).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).raw().toBuffer({ resolveWithObject: true });
    let bright = 0, white = 0, goldish = 0, total = (x1 - x0) * (y1 - y0);
    for (let i = 0; i < data.length; i += info.channels) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (r + g + b > 330) bright++;
      if (r > 215 && g > 215 && b > 195) white++;
      if (r > 150 && g > 110 && b < 140 && r > b + 60) goldish++;
    }
    return { bright: bright / total, white: white / total, gold: goldish / total };
  }

  const cover = "/home/user/نبراس-غلاف-فيسبوك.png";
  const titleZ = await zone(cover, 560, 100, 1150, 235);      // «نبراس»
  const tagZ = await zone(cover, 560, 300, 1150, 370);        // الشعار النصي
  const markZ = await zone(cover, markX + 20, markY + 20, markX + markCoverW - 20, markY + markCoverH - 20); // المقام
  const corner = await sharp(cover).extract({ left: 0, top: 0, width: 8, height: 8 }).raw().toBuffer();
  console.log("\n═══ الغلاف ═══");
  console.log("الخلفية (زاوية):", `rgb(${corner[0]},${corner[1]},${corner[2]}) ← زمردي؟`, corner[1] > corner[0] && corner[0] < 40);
  console.log("حبر «نبراس»:", (titleZ.bright * 100).toFixed(1) + "%", "(>12% = مرسومة)");
  console.log("حبر الشعار النصي:", (tagZ.bright * 100).toFixed(1) + "%", "(>8% = مرسوم)");
  console.log("منطقة المقام: أبيض", (markZ.white * 100).toFixed(1) + "% + ذهبي", (markZ.gold * 100).toFixed(1) + "%", "(الأبيض = جسم المقام الرسمي ✓)");

  const prof = "/home/user/نبراس-صورة-الصفحة.png";
  const pMark = await zone(prof, 540 - 180, 430 - 180, 540 + 180, 430 + 160);
  const pName = await zone(prof, 380, 800, 700, 920);
  console.log("\n═══ صورة الملف ═══");
  console.log("المقام: أبيض", (pMark.white * 100).toFixed(1) + "% + ذهبي", (pMark.gold * 100).toFixed(1) + "%");
  console.log("حبر «نبراس»:", (pName.bright * 100).toFixed(1) + "%");

  /* 5) اختبار تفاضلي: Kufi مقابل خط وهمي — إثبات احترام الخط */
  const t = (f) => `<svg width="400" height="160" xmlns="http://www.w3.org/2000/svg"><rect width="400" height="160" fill="#0e352f"/><text x="200" y="105" text-anchor="middle" font-family="${f}" font-weight="800" font-size="95" fill="#e9d28a">نبراس</text></svg>`;
  for (const [name, fam] of [["Kufi", `'Noto Kufi Arabic',sans-serif`], ["وهمي", "NoSuchFontXYZ"]]) {
    await sharp(Buffer.from(t(fam))).png().toFile(`/tmp/t-${name}.png`);
  }
  const zk = await zone("/tmp/t-Kufi.png", 60, 20, 340, 140);
  const zf = await zone("/tmp/t-وهمي.png", 60, 20, 340, 140);
  console.log("\nتفاضلي — حبر Kufi:", (zk.bright * 100).toFixed(1) + "% | حبر الوهمي:", (zf.bright * 100).toFixed(1) + "% | مختلفان:", Math.abs(zk.bright - zf.bright) > 0.02 ? "نعم ✓ (الخط الرسمي يعمل)" : "لا ✗");

  for (const f of [cover, prof]) {
    const m = await sharp(f).metadata();
    console.log(f.split("/").pop(), "→", m.width + "×" + m.height, "|", (fs.statSync(f).size / 1024).toFixed(0) + "KB");
  }
})();
