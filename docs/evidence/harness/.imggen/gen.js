const sharp = require("sharp");

/* ═══ الغلاف 1640×624 (2× لدقة فيسبوك) ═══ */
const GOLD = "#d9b64a", GOLD_SOFT = "#e9d28a", GOLD_DEEP = "#c9a227";
const IVORY = "#f5f2ea", MUTED = "#a7c0b8", EMER2 = "#1a5c4f";

function star8(cx, cy, r, fill, opacity = 1) {
  return `<g fill="${fill}" opacity="${opacity}"><rect x="${cx - r/2}" y="${cy - r/2}" width="${r}" height="${r}"/><rect x="${cx - r/2}" y="${cy - r/2}" width="${r}" height="${r}" transform="rotate(45 ${cx} ${cy})"/></g>`;
}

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

  <!-- زخرفة هادئة: نجيمات وشعيرات ذهبية شبه مرئية -->
  <g opacity="0.10" stroke="${GOLD}" fill="none" stroke-width="2">
    <circle cx="180" cy="90" r="70"/><circle cx="180" cy="90" r="95" stroke-dasharray="3 7"/>
    <circle cx="120" cy="520" r="46"/><circle cx="1640" cy="600" r="80"/>
    <path d="M 0 560 Q 300 500, 620 555 T 1240 540"/>
  </g>
  ${star8(118, 88, 16, GOLD, 0.35)}
  ${star8(1100, 96, 13, GOLD, 0.22)}
  ${star8(240, 520, 12, GOLD, 0.25)}

  <!-- إطار المخطوطة -->
  <rect x="26" y="26" width="1588" height="572" rx="18" fill="none" stroke="${GOLD}" stroke-width="2.5" opacity="0.55"/>
  <rect x="38" y="38" width="1564" height="548" rx="12" fill="none" stroke="${GOLD}" stroke-width="1" opacity="0.25"/>

  <!-- الدائرة المنيرة: خاتم ذهبي يحمل النون -->
  <g>
    <circle cx="1345" cy="296" r="150" fill="none" stroke="url(#gold)" stroke-width="6"/>
    <circle cx="1345" cy="296" r="127" fill="none" stroke="${GOLD}" stroke-width="2" opacity="0.5" stroke-dasharray="2 6"/>
    <circle cx="1345" cy="146" r="7" fill="${GOLD_SOFT}"/>
    <text x="1345" y="304" text-anchor="middle" dominant-baseline="central"
          font-family="Amiri" font-weight="700" font-size="150" fill="${GOLD_SOFT}">ن</text>
  </g>

  <!-- الكلمة والوصف -->
  <text x="1130" y="235" text-anchor="end" font-family="Amiri" font-weight="700" font-size="168" fill="url(#gold)">نبراس</text>
  <line x1="620" y1="286" x2="1130" y2="286" stroke="${GOLD}" stroke-width="2" opacity="0.7"/>
  ${star8(1168, 286, 13, GOLD, 0.8)}
  <text x="1130" y="368" text-anchor="end" font-family="Amiri" font-weight="700" font-size="64" fill="${IVORY}">منصة أساتذة الاجتماعيات</text>
  <text x="1130" y="446" text-anchor="end" font-family="Amiri" font-weight="400" font-size="48" fill="${MUTED}">التعليم المتوسط — الجزائر</text>
  <text x="1130" y="540" text-anchor="end" font-family="Amiri" font-weight="400" font-size="40" fill="${GOLD_SOFT}">nibras-edu.vercel.app</text>
</svg>`;

/* ═══ صورة الملف الشخصي 1080×1080 (آمنة للقص الدائري) ═══ */
const profileSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0e352f"/><stop offset="1" stop-color="#1d6455"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${GOLD_SOFT}"/><stop offset="1" stop-color="${GOLD_DEEP}"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="1080" fill="url(#bg)"/>
  <g opacity="0.08" stroke="${GOLD}" fill="none" stroke-width="3">
    <circle cx="540" cy="430" r="330"/><circle cx="540" cy="430" r="365" stroke-dasharray="4 10"/>
  </g>
  <circle cx="540" cy="430" r="228" fill="none" stroke="url(#gold)" stroke-width="9"/>
  <circle cx="540" cy="430" r="196" fill="none" stroke="${GOLD}" stroke-width="3" opacity="0.5" stroke-dasharray="3 8"/>
  <circle cx="540" cy="202" r="10" fill="${GOLD_SOFT}"/>
  <text x="540" y="442" text-anchor="middle" dominant-baseline="central" font-family="Amiri" font-weight="700" font-size="228" fill="${GOLD_SOFT}">ن</text>
  <text x="540" y="790" text-anchor="middle" font-family="Amiri" font-weight="700" font-size="160" fill="${IVORY}">نبراس</text>
  <text x="540" y="880" text-anchor="middle" font-family="Amiri" font-weight="400" font-size="47" fill="${MUTED}">منصة أساتذة الاجتماعيات — الجزائر</text>
</svg>`;

/* نسخة مرجعية بخط وهمي — للاختبار التفاضلي (توفو لو لم يعمل أميري) */
const tofuSvg = coverSvg.replace(/font-family="Amiri"/g, 'font-family="NoSuchFontXYZ"');

(async () => {
  const files = [
    ["/home/user/نبراس-غلاف-فيسبوك.png", coverSvg, 1640, 624],
    ["/home/user/نبراس-صورة-الصفحة.png", profileSvg, 1080, 1080],
    ["/tmp/tofu-cover.png", tofuSvg, 1640, 624],
  ];
  for (const [out, svg, w, h] of files) {
    await sharp(Buffer.from(svg), { density: 96 }).resize(w, h).png({ compressionLevel: 9 }).toFile(out);
    console.log("أُنشئ:", out);
  }

  /* ═══ التحقق البكسلي ═══ */
  async function ink(x0, y0, x1, y1, file) {
    const { data, info } = await sharp(file).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).raw().toBuffer({ resolveWithObject: true });
    let count = 0;
    for (let i = 0; i < data.length; i += info.channels) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const bright = r + g + b;
      if (bright > 330) count++; // حبر فاتح (ذهبي/عاجي) على خلفية داكنة
    }
    return count / ((x1 - x0) * (y1 - y0));
  }

  const cover = "/home/user/نبراس-غلاف-فيسبوك.png";
  const titleInk = await ink(620, 120, 1130, 240, cover);      // منطقة «نبراس»
  const noonInk = await ink(1275, 220, 1415, 380, cover);      // منطقة حرف النون
  const tofuTitle = await ink(620, 120, 1130, 240, "/tmp/tofu-cover.png");
  const tofuNoon = await ink(1275, 220, 1415, 380, "/tmp/tofu-cover.png");
  const corner = await sharp(cover).extract({ left: 0, top: 0, width: 10, height: 10 }).raw().toBuffer();
  const [cr, cg, cb] = [corner[0], corner[1], corner[2]];

  console.log("\n═══ التحقق ═══");
  console.log("الزاوية (زمردي داكن؟):", `rgb(${cr},${cg},${cb})`);
  console.log(`حبر العنوان: أميري ${(titleInk * 100).toFixed(1)}% | وهمي ${(tofuTitle * 100).toFixed(1)}% → أميري يعمل: ${titleInk > tofuTitle * 1.8}`);
  console.log(`حبر النون:   أميري ${(noonInk * 100).toFixed(1)}% | وهمي ${(tofuNoon * 100).toFixed(1)}% → رسم حقيقي: ${noonInk > tofuNoon * 1.8}`);

  const prof = "/home/user/نبراس-صورة-الصفحة.png";
  const profNoon = await ink(440, 320, 640, 540, prof);
  const profName = await ink(380, 690, 700, 810, prof);
  console.log(`صورة الصفحة — حبر النون ${(profNoon * 100).toFixed(1)}% | حبر الاسم ${(profName * 100).toFixed(1)}% (كلاهما > 8% = نص مرسوم)`);
})();
