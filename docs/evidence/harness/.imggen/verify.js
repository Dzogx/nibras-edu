const sharp = require("sharp");
const fs = require("fs");

/* نسختان معزولتان لحرف النون فقط: أميري مقابل خط وهمي */
const one = (font) => `<svg width="300" height="300" xmlns="http://www.w3.org/2000/svg">
  <rect width="300" height="300" fill="#0e352f"/>
  <text x="150" y="170" text-anchor="middle" font-family="${font}" font-weight="700" font-size="190" fill="#e9d28a">ن</text>
</svg>`;

async function profile(file) {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  const rows = [];
  for (let y = 0; y < info.height; y++) {
    let c = 0;
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * info.channels;
      if (data[i] + data[i + 1] + data[i + 2] > 330) c++;
    }
    rows.push(c);
  }
  const total = rows.reduce((a, b) => a + b, 0);
  const centroid = rows.reduce((a, c, y) => a + c * y, 0) / Math.max(1, total);
  const topThird = rows.slice(0, 100).reduce((a, b) => a + b, 0) / total;
  const midThird = rows.slice(100, 200).reduce((a, b) => a + b, 0) / total;
  const botThird = rows.slice(200).reduce((a, b) => a + b, 0) / total;
  return { total, centroid, topThird, midThird, botThird };
}

(async () => {
  fs.writeFileSync("/tmp/noon-amiri.svg", one("Amiri"));
  fs.writeFileSync("/tmp/noon-fake.svg", one("NoSuchFontXYZ"));
  await sharp("/tmp/noon-amiri.svg").png().toFile("/tmp/noon-amiri.png");
  await sharp("/tmp/noon-fake.svg").png().toFile("/tmp/noon-fake.png");

  const a = await profile("/tmp/noon-amiri.png");
  const f = await profile("/tmp/noon-fake.png");
  console.log("أميري:  حبر", a.total, "| مركز الكتلة y=", a.centroid.toFixed(0), "| أثلاث:", a.topThird.toFixed(2), a.midThird.toFixed(2), a.botThird.toFixed(2));
  console.log("وهمي:   حبر", f.total, "| مركز الكتلة y=", f.centroid.toFixed(0), "| أثلاث:", f.topThird.toFixed(2), f.midThird.toFixed(2), f.botThird.toFixed(2));
  const verdict =
    a.total > f.total * 1.3 &&                       // حبر الحرف الحقيقي أثقل من مربع مفرغ
    Math.abs(a.centroid - f.centroid) > 12;           // وشكله موزع مختلفًا
  console.log("\nالحكم: أميري يرسم نونًا حقيقية؟", verdict ? "نعم ✓" : "تحقق يدويًا ✗");

  /* مركز النون داخل الخاتم في الغلاف (يجب أن يكون قرب y=296) */
  const { data, info } = await sharp("/home/user/نبراس-غلاف-فيسبوك.png").extract({ left: 1250, top: 150, width: 190, height: 290 }).raw().toBuffer({ resolveWithObject: true });
  let sum = 0, wsum = 0;
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * info.channels;
      if (data[i] + data[i + 1] + data[i + 2] > 330) { sum++; wsum += (150 + y); }
    }
  console.log("مركز حبر النون في الغلاف: y =", (wsum / Math.max(1, sum)).toFixed(0), "(المستهدف ≈ 296±45)");
})();
