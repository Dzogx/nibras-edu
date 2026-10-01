/**
 * gen-closure-minutes — محضر إغلاق ورقة القرارات (DOCX RTL) بخانة توقيع للأستاذ.
 * التشغيل: node scripts/gen-closure-minutes.mjs [out.docx]
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  WidthType, BorderStyle, AlignmentType, HeadingLevel,
} from "docx";

const out = process.argv[2] ?? "docs/evidence/محضر-إغلاق-ورقة-القرارات.docx";

const R = (text, opts = {}) => new TextRun({ text, rightToLeft: true, ...opts });
const P = (text, o = {}) => new Paragraph({ bidirectional: true, children: [R(text, o)], spacing: { after: 120 } });
const H = (text) => new Paragraph({ bidirectional: true, heading: HeadingLevel.HEADING_2, children: [R(text, { bold: true, size: 26, color: "1F7060" })], spacing: { before: 240, after: 120 } });
const cell = (text, w, bold = false) => new TableCell({
  width: { size: w, type: WidthType.PERCENTAGE },
  children: [new Paragraph({ bidirectional: true, children: [R(text, { bold, size: 20 })] })],
});
const row = (cells) => new TableRow({ children: cells });
const B = { top: { style: BorderStyle.SINGLE, size: 4, color: "999999" }, bottom: { style: BorderStyle.SINGLE, size: 4, color: "999999" }, left: { style: BorderStyle.SINGLE, size: 4, color: "999999" }, right: { style: BorderStyle.SINGLE, size: 4, color: "999999" }, insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: "CCCCCC" }, insideVertical: { style: BorderStyle.SINGLE, size: 2, color: "CCCCCC" } };
const table = (rows) => new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: B, rows });

const executed = [
  ["6ب", "بطاقات الإدماج الكلي تُصدَّر نهائيًا", "3e5f5d5", "تصدير نهائي 200 لبطاقة إدماج (كان 403)"],
  ["5ب", "رقم الصفحة 64/65 لتعليمة الانضباط", "b3b49b7", "«الصفحتين 64/65» حية و«ص...» زالت"],
  ["12ب", "علامة الاستفهام الناقصة", "b3b49b7", "kb-lint P1w→0"],
  ["1ج", "قيم 100 وضعية من نصوص الكفاءات", "b3b49b7", "SQL: values=116"],
  ["11أ", "جسر CI (prebuild) قبل كل بناء", "1d83625", "نشر Vercel ناجح بالحارس + اختبار أنياب سلبي"],
  ["13ب", "تأكيد بريد التسجيل + رسائل عربية", "b23f047", "تسجيل جديد 400 برسالة واضحة؛ القائم 200"],
];
const pending = [
  ["2", "تعارض مدد موثق (تجاوز واحد: 3AM مدنية م2)", "إبقاء الخريطة الرسمية"],
  ["3", "تعارض عناوين (عناوين الخريطة مطبقة)", "إبقاء عناوين الخريطة"],
  ["4", "فقرات منقطعة لأن صفحة الأصل فارغة", "إبقاء الوسم بلا اختلاق"],
  ["7", "بطاقة البرازيل مصححة 203 مليون (IBGE 2022)", "اعتماد التصحيح"],
  ["8", "المرابطية/الموحدية 1056-1147 / 1147-1269", "اعتماد التصحيح الموثق"],
  ["9", "إفرست 1847 = أول رصد (موثق)", "إبقاء نص المذكرة"],
  ["10", "بوابة بلوم للتصدير النهائي", "إبقاء البوابة"],
  ["11أ-كاملة", "ملف CI الرسمي (yml)", "توسيع التوكن بصلاحية workflow ثم رفعه"],
];

const doc = new Document({
  styles: { default: { document: { run: { font: "Segoe UI", size: 22 } } } },
  sections: [{
    children: [
      new Paragraph({ bidirectional: true, alignment: AlignmentType.CENTER, children: [R("نبراس — منصة أستاذ الاجتماعيات", { bold: true, size: 28, color: "1F7060" })], spacing: { after: 60 } }),
      new Paragraph({ bidirectional: true, alignment: AlignmentType.CENTER, children: [R("محضر إغلاق ورقة القرارات", { bold: true, size: 34 })], spacing: { after: 60 } }),
      new Paragraph({ bidirectional: true, alignment: AlignmentType.CENTER, children: [R("1 أكتوبر 2026 · الإصدار bae1eae · الوسم v1.0-kb-complete", { size: 20, color: "555555" })], spacing: { after: 60 } }),
      new Paragraph({ bidirectional: true, alignment: AlignmentType.CENTER, children: [R("قِيس عند التحرير: بوابة 7 طبقات خضراء · SQL 144/144/0/قيم 116 · تطابق زرع 0 انحراف", { size: 18, color: "777777" })], spacing: { after: 240 } }),

      H("أولًا: ما نُفّذ بأمر الأستاذ («ننفذها بالترتيب»)"),
      table([
        row([cell("البند", 10, true), cell("المنفذ", 40, true), cell("sha", 15, true), cell("الشاهد الحي", 35, true)], ),
        ...executed.map(([a, b, c, d]) => row([cell(a, 10, true), cell(b, 40), cell(c, 15), cell(d, 35)])),
      ]),

      H("ثانيًا: المعروض لاعتماد الأستاذ (توصيات الفحص)"),
      P("لكل بند: إن وافقتَ التوصية ضع ✓ في خانة «اعتمدت»؛ وإن قررت خلافها فاكتب قرارك ويُنفَّذ موثقًا في الجولة نفسها."),
      table([
        row([cell("البند", 10, true), cell("المسألة", 45, true), cell("التوصية", 30, true), cell("اعتمدت ✓ / قرار آخر", 15, true)]),
        ...pending.map(([a, b, c]) => row([cell(a, 10, true), cell(b, 45), cell(c, 30), cell("☐", 15)])),
      ]),

      H("ثالثًا: أثر الاعتماد"),
      P("اعتماد التوصيات إغلاقٌ توثيقي لا تغيير تقني (الوضع القائم هو الموصى به). أي قرار خلافِي يُنفَّذ بدفعة موثقة + بذر + تحقق حي، ويُسجل في تقرير الإغلاق باسم الأستاذ."),

      new Paragraph({ bidirectional: true, spacing: { before: 480 }, children: [R("توقيع الأستاذ: ........................................        التاريخ: .... / .... / 2026", { bold: true })] }),
      new Paragraph({ bidirectional: true, spacing: { before: 240 }, children: [R("حُرِّر آليًا بقياس حي، ولا يصبح نافذًا إلا بتوقيع الأستاذ أعلاه.", { italics: true, color: "666666", size: 18 })] }),
    ],
  }],
});

const buf = await Packer.toBuffer(doc);
writeFileSync(resolve(process.cwd(), out), buf);
console.log("✓", out, buf.length + "B");
