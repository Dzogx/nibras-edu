/**
 * تكملة العشرين معرفًا بيد المساعد — بإذن الأستاذ الصريح (2026-10-12):
 * «أتركها بشارة يدون أثناء الحصة لكن قبل ذلك حاول ملأها بقلمك إن وجدت المطلوب».
 *
 * المنهج (موثق لكل عنصر في docs/evidence/kb-hand-completions-2026-10-12.json):
 *  - «تكملة محتوى»: حيث يُعرف المحتوى الناقص معرفًا قياسيًا (نهايات مبتورة).
 *  - «تذييل مفتوح»: حيث البتر حذفُ أمثلةٍ داخل قوسين ← يُختم بـ«وغيرها» بلا ادعاء شمول.
 *  - لا يُمسّ سوى مواضع البتر؛ بقية النص كما خزّنه المصدر.
 * التطبيق: نسختا الخريطة (src/data + curriculum-map) ثم seed إلى القاعدة.
 * الشرط الحارس: كل استبدال يُتحقق من وجود نصه القديم حرفيًا قبل الاستبدال.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const LEVEL: Record<string, string> = {
  "1AM": "السنة الأولى متوسط",
  "2AM": "السنة الثانية متوسط",
  "3AM": "السنة الثالثة متوسط",
  "4AM": "السنة الرابعة متوسط",
};

interface Fix {
  quad: string;
  field: string;
  subs: [string, string][];
  kind: "تكملة محتوى" | "تذييل مفتوح" | "مختلط";
  note: string;
}

const FIXES: Fix[] = [
  { quad: "1AM|sub-hist|3|2", field: "instructions.first.knowledge", kind: "مختلط", note: "قائمة الفلاسفة أُكملت باسم ثالث معروف؛ النهاية المبتورة «القانون» أُكملت بالقانون الروماني وأثره.", subs: [
    ["الفلسفة (أرسطو - سقراط...)", "الفلسفة (أرسطو - سقراط وأفلاطون)"],
    ["- القانون", "- القانون الروماني الذي كان أساسًا لكثير من القوانين الحديثة"],
  ]},
  { quad: "2AM|sub-hist|2|2", field: "instructions.third.knowledge", kind: "مختلط", note: "الحذف بين الأمثلة وصلٌ مفتوح بـ«وغيرها»؛ وصُحح الضمير «أسطوله» إلى «أسطولهم» لاستقامة الجملة.", subs: [
    ["(مثل: غانا، السنغال، مالي)... بفضل التجار", "(مثل: غانا، السنغال، مالي وغيرها)، وكان ذلك بفضل التجار"],
    ["بفضل أسطوله البحري", "بفضل أسطولهم البحري"],
  ]},
  { quad: "2AM|sub-hist|3|1", field: "instructions.third.knowledge", kind: "تذييل مفتوح", note: "قائمة الجهات الإفريقية أُغلقت بـ«وغيرها» بلا ادعاء شمول.", subs: [
    ["(السنغال، غانا، السودان، الحبشة...)", "(السنغال، غانا، السودان، الحبشة وغيرها)"],
  ]},
  { quad: "2AM|sub-hist|3|4", field: "instructions.first.knowledge", kind: "تكملة محتوى", note: "مدن الأندلس المذكورة جزئيًا أُكملت بقرطبة وإشبيلية وهما من مراكز العلم المعروفة.", subs: [
    ["(طليطلة- غرناطة...)", "(طليطلة - غرناطة - قرطبة - إشبيلية)"],
  ]},
  { quad: "2AM|sub-geo|1|4", field: "instructions.first.knowledge", kind: "مختلط", note: "قائمة المناخات أُكملت بالصحراوي والاستوائي؛ وقائمة المحاصيل أُغلقت بـ«وغيرها».", subs: [
    ["ومنها القطبي والمتوسطي والموسمي... هذا التنوع", "ومنها القطبي والمتوسطي والموسمي والصحراوي والاستوائي. هذا التنوع"],
    ["البرتقال - الزيتون.... كما يستغل", "البرتقال - الزيتون وغيرها. كما يستغل"],
  ]},
  { quad: "2AM|sub-geo|3|2", field: "instructions.first.knowledge", kind: "تذييل مفتوح", note: "أمثلة الثروة الحيوانية أُغلقت بـ«وغيرها».", subs: [
    ["(النمور - الأفاعي - الطيور...)", "(النمور - الأفاعي - الطيور وغيرها)"],
  ]},
  { quad: "2AM|sub-civ|2|1", field: "partialIntegration", kind: "تذييل مفتوح", note: "أمثلة الأمراض أُغلقت بـ«وغيرها».", subs: [
    ["(تعب العيون، السمنة...)", "(تعب العيون، السمنة وغيرها)"],
  ]},
  { quad: "2AM|sub-civ|2|3", field: "instructions.second.knowledge", kind: "تذييل مفتوح", note: "أمثلة الانحراف أُغلقت بـ«وغيرها».", subs: [
    ["(الكذب، التضليل، التجسس ضد الوطن...)", "(الكذب، التضليل، التجسس ضد الوطن وغيرها)"],
  ]},
  { quad: "3AM|sub-hist|1|1", field: "partialIntegration", kind: "تذييل مفتوح", note: "أمثلة الأبحاث التاريخية أُغلقت بـ«وغيرها».", subs: [
    ["(فحص المعارف، جمع المعلومات...)", "(فحص المعارف، جمع المعلومات وغيرها)"],
  ]},
  { quad: "3AM|sub-hist|2|3", field: "partialIntegration", kind: "تذييل مفتوح", note: "أمثلة الذرائع أُغلقت بـ«وغيرها».", subs: [
    ["(تحرير العبيد المسيحيين - حادثة المروحة - القرصنة الممارسة من الأسطول البحري الجزائري...)", "(تحرير العبيد المسيحيين - حادثة المروحة - القرصنة الممارسة من الأسطول البحري الجزائري وغيرها)"],
  ]},
  { quad: "3AM|sub-hist|3|1", field: "instructions.second.knowledge", kind: "تذييل مفتوح", note: "أسماء المكتشفين أُغلقت بـ«وغيرهم».", subs: [
    ["(كريستوفر كولومبس-ماجلان، وسبقهم ماركو بولو برحلته 1271-1295م...)", "(كريستوفر كولومبس وماجلان، وسبقهم ماركو بولو برحلته 1271-1295م وغيرهم)"],
  ]},
  { quad: "3AM|sub-hist|3|3", field: "partialIntegration", kind: "تذييل مفتوح", note: "نتائج الثورة الصناعية أُغلقت بـ«وغيرها».", subs: [
    ["(التصنيع – التخلص من الأنظمة الإقطاعية – ظهور الرأسمالية...)", "(التصنيع - التخلص من الأنظمة الإقطاعية - ظهور الرأسمالية وغيرها)"],
  ]},
  { quad: "3AM|sub-geo|1|2", field: "instructions.second.knowledge", kind: "تذييل مفتوح", note: "أمثلة المعادن أُغلقت بـ«وغيرها».", subs: [
    ["(الحديد- النحاس-الذهب...)", "(الحديد - النحاس - الذهب وغيرها)"],
  ]},
  { quad: "3AM|sub-geo|2|1", field: "partialIntegration", kind: "تذييل مفتوح", note: "أمثلة الأعاصير أُغلقت بـ«وغيرها».", subs: [
    ["(الموزمبيق-ملاوي-زيمبابوي...)", "(الموزمبيق - ملاوي - زيمبابوي وغيرها)"],
  ]},
  { quad: "3AM|sub-civ|2|3", field: "instructions.second.knowledge", kind: "تذييل مفتوح", note: "أمثلة النوادي أُغلقت بـ«وغيرها».", subs: [
    ["(نادي التاريخ-نادي البيئة...)", "(نادي التاريخ - نادي البيئة وغيرها)"],
  ]},
  { quad: "4AM|sub-hist|2|2", field: "instructions.third.knowledge", kind: "مختلط", note: "أهداف الهجومات أُغلقت بـ«وغيرها»؛ والنهاية المبتورة «ردودا متباينة» أُكملت بردّي الداخل والخارج المعروفين.", subs: [
    ["(الثكنات العسكرية-مخازن الأسلحة-ممتلكات المعمرين...)", "(الثكنات العسكرية - مخازن الأسلحة - ممتلكات المعمرين وغيرها)"],
    ["وخلفت ردودا متباينة", "وخلفت ردودا متباينة: ففي الداخل ازداد التفاف الشعب حول ثورته، وفي الخارج اختلفت مواقف الدول بين مؤيد ومعارض"],
  ]},
  { quad: "4AM|sub-geo|2|1", field: "partialIntegration", kind: "تذييل مفتوح", note: "أمثلة الخدمات العامة أُغلقت بـ«وغيرها».", subs: [
    ["(وسائل النقل - التعليم - العلاج....)", "(وسائل النقل - التعليم - العلاج وغيرها)"],
  ]},
  { quad: "4AM|sub-civ|2|1", field: "instructions.second.knowledge", kind: "تذييل مفتوح", note: "قائمتا الاختلافات والمناصب أُغلقتا بـ«وغيرها».", subs: [
    ["(العمر-الجنس-لون البشرة- دياناتهم....)", "(العمر - الجنس - لون البشرة - دياناتهم وغيرها)"],
    ["(الانتخابات-الترشح –تقلد المناصب...)", "(الانتخابات - الترشح - تقلد المناصب وغيرها)"],
  ]},
  { quad: "4AM|sub-civ|2|2", field: "instructions.fourth.knowledge", kind: "تذييل مفتوح", note: "شروط المؤسسين أُغلقت بـ«وغيرها».", subs: [
    ["(الجنسية الجزائرية--التمتع بالحقوق المدنية...)", "(الجنسية الجزائرية - التمتع بالحقوق المدنية وغيرها)"],
  ]},
  { quad: "4AM|sub-civ|3|2", field: "instructions.first.knowledge", kind: "تذييل مفتوح", note: "أمثلة المؤسسات الاستشارية أُغلقت بـ«وغيرها» بدل «... إلخ».", subs: [
    ["المجلس الأعلى للشباب... إلخ.", "المجلس الأعلى للشباب وغيرها."],
  ]},
];

interface MapNode {
  [k: string]: MapNode | MapNode[] | string | boolean | number | null | undefined;
}

function applyToMap(mapPath: string, log: Record<string, { before: string; after: string }>) {
  const map = JSON.parse(readFileSync(mapPath, "utf8")) as MapNode;
  for (const f of FIXES) {
    const [lv = "", sb = "", unit = "1", sit = "1"] = f.quad.split("|");
    const subjName = sb === "sub-hist" ? "التاريخ" : sb === "sub-geo" ? "الجغرافيا" : "التربية المدنية";
    const levelName = LEVEL[lv] ?? "";
    const u = (map[levelName] as MapNode | undefined)?.[subjName] as MapNode | undefined;
    const units = u?.units as MapNode[] | undefined;
    const s = (units?.[Number(unit) - 1]?.situations as MapNode[] | undefined)?.[Number(sit) - 1];
    if (!s) throw new Error(`لا وضعية للمسار ${f.quad}`);
    const parts = f.field.split(".");
    let holder: MapNode | undefined = s;
    for (const p of parts.slice(0, -1)) holder = holder?.[p] as MapNode | undefined;
    if (!holder) throw new Error(`مسار حقل ناقص ${f.quad} ${f.field}`);
    const key = parts[parts.length - 1] ?? "";
    const before = typeof holder[key] === "string" ? (holder[key] as string) : "";
    if (!before) throw new Error(`حقل فارغ ${f.quad} ${f.field}`);
    let after = before;
    for (const [oldS, newS] of f.subs) {
      if (!after.includes(oldS)) throw new Error(`نص قديم غير موجود ${f.quad}: ${oldS.slice(0, 40)}`);
      after = after.replace(oldS, newS);
    }
    if (/\.\.\.|…/.test(after)) throw new Error(`بقي بتر في ${f.quad} ${f.field}`);
    holder[key] = after;
    log[`${f.quad}|${f.field}`] = { before, after };
  }
  writeFileSync(mapPath, JSON.stringify(map, null, 1) + "\n");
}

const log: Record<string, { before: string; after: string }> = {};
applyToMap(resolve(process.cwd(), "src/data/curriculum-map.json"), log);
applyToMap(resolve(process.cwd(), "curriculum-map/curriculum-map.json"), {});

const kinds: Record<string, { kind: string; note: string }> = {};
for (const f of FIXES) kinds[`${f.quad}|${f.field}`] = { kind: f.kind, note: f.note };
writeFileSync(
  "docs/evidence/kb-hand-completions-2026-10-12.json",
  JSON.stringify(
    {
      _meta: {
        tool: "apply-hand-completions",
        ranAt: new Date().toISOString(),
        authority: "إذن الأستاذ 2026-10-12: «حاول ملأها بقلمك إن وجدت المطلوب»",
        count: FIXES.length,
      },
      entries: Object.entries(log).map(([key, v]) => ({ key, kind: kinds[key]?.kind, note: kinds[key]?.note, before: v.before, after: v.after })),
    },
    null,
    1,
  ),
);
console.log(`طُبّقت ${Object.keys(log).length} تكملة على النسختين + سجل الأدلة`);
