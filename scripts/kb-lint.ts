/**
 * kb-lint — مصحات دائمة لقاعدة المعرفة (144 وضعية)، قراءة فقط.
 *
 * التشغيل: npx tsx scripts/kb-lint.ts
 * المخرج: docs/evidence/kb-lint-report.json + ملخص konsol؛ خروج 1 إن وُجدت
 * ملاحظات غير مُبيّضة (حتى تُصلَّح أو تُوثَّق سببًا في قائمة WHITE_LIST).
 *
 * المصحات:
 *  G1 أحرف غريبة (بقايا OCR من كتل غير عربية: كنادية/تلغو/ديفناغاري…).
 *  G2 «ص» بلا رقم بعدها (سند منزوع الرقم) — «ص...» الموثقة مبيّضة.
 *  G3 نقاط placeholder «...» خارج المبيّض (تحذير إن كانت أسلوب مصدر).
 *  C1 اكتمال: global وتعليمة≥1 وproduct وسندات ومفاهيم.
 *  C2 اتساق الإدماج: isIntegration ⇔ بلا partialIntegration وعنوان «إدماج كلي».
 *  C3 معرفة مكررة حرفيًا بين تعليمات الوضعية الواحدة.
 *  W1 مسافات مزدوجة/مسافة قبل فاصلة أو نقطة/فراغ حوافي.
 *  W2 رقم صفحة > 300 (خارج نطاق كتب المتوسط المعروف).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

type Finding = {
  quadruple: string;
  field: string;
  code: string;
  snippet: string;
};

const MAP_PATH = resolve(process.cwd(), "src/data/curriculum-map.json");
const OUT_PATH = resolve(process.cwd(), "docs/evidence/kb-lint-report.json");

/* المبيّض الموثق: مكان، مصحة، وسبب (مرجع تقرير الحالات الحرجة) */
const WHITE_LIST: { quadruple: string; field: string; code: string; reason: string }[] = [
  {
    quadruple: "1AM|sub-civ|2|3",
    field: "instructions.first.text",
    code: "G2",
    reason: "بند 29: رقم الصفحة مفقود في الأصل نفسه؛ مسجل «ص...» بلا اختلاق",
  },
  {
    quadruple: "1AM|sub-civ|2|3",
    field: "instructions.first.supports",
    code: "G2",
    reason: "بند 29: وسم السند يصرّح بأن الرقم غير موجود في الأصل",
  },
];

const map = JSON.parse(readFileSync(MAP_PATH, "utf-8")) as Record<
  string,
  Record<string, { units: { unitNumber: number; situations: Record<string, unknown>[] }[] }>
>;

const SUBJECT_CODE: Record<string, string> = {
  "التاريخ": "sub-hist",
  "الجغرافيا": "sub-geo",
  "التربية المدنية": "sub-civ",
};
const LEVEL_CODE: Record<string, string> = {
  "السنة الأولى متوسط": "1AM",
  "السنة الثانية متوسط": "2AM",
  "السنة الثالثة متوسط": "3AM",
  "السنة الرابعة متوسط": "4AM",
};

/* أفعال إجرائية معتمدة في صياغة التعليمات (المقاربة بالكفاءات) */
const PROCEDURAL_VERBS = [
  "عرف", "حدد", "استنتج", "ابرز", "بين", "قارن", "اشرح", "فسر", "علل", "صنف",
  "رتب", "سم", "اذكر", "عدد", "وضح", "لاحظ", "استعن", "حرر", "لخص", "اقترح",
  "برر", "ميز", "استخلص", "قدم", "هات", "استخرج", "ربط", "حلل", "ناقش", "قيم",
  "انطلق", "استخدم", "وظف", "اثبت", "استدل", "ارجع", "انجز", "صغ", "اظهر",
  "استثمر", "ابحث", "اكتب", "اكمل", "املا", "اختر", "صل", "ضع", "دلل",
  "استشهد", "تامل", "تمعن", "اقرا", "حصر", "استقرا", "تتبع", "ادرس", "اجتهد",
  "احرص", "وازن", "استند", "انسب", "يتطرق", "نستنتج", "سطر", "اعط",
];
/** تجريد التشكيل (شلدة/حركة) لمطابقة «حلّل» مع «حلل» ونحوها */
const stripTashkeel = (t: string): string =>
  t.replace(/[\u064B-\u065F\u0670]/g, "").replace(/[أإآ]/g, "ا");
/* أحرف من كتل غير متوقعة في نص عربي مدرسي */
const EXOTIC = /[\u0900-\u097F\u0C00-\u0C7F\u0C80-\u0CFF\u0E00-\u0E7F]/;
/* «ص» رمزًا مستقلًا يتبعه غير رقم وغير «من» (نمط «ص من X إلى Y» سليم) */
const PAGE_AFTER_SAD = /(^|[\s(«])ص\s+(?![0-9])(?!من[\s،,.])/;
const PLACEHOLDER = /\.\.\./;
const DOUBLE_SPACE = /[^ ] {2,}[^ ]/;
const SPACE_BEFORE_PUNCT = / [،,.:؛!?]/;
const PAGE_NUM = /ص\s?([0-9]{1,4})/g;

function stringsOf(s: Record<string, unknown>): [string, string][] {
  const out: [string, string][] = [];
  const ps = s.problemSituation as { global?: string; partial?: string } | undefined;
  if (ps?.global) out.push(["problemSituation.global", ps.global]);
  if (ps?.partial) out.push(["problemSituation.partial", ps.partial]);
  const sup = s.supports as Record<string, string[]> | undefined;
  for (const [k, v] of Object.entries(sup ?? {}))
    (v ?? []).forEach((x, i) => out.push([`supports.${k}[${i}]`, x]));
  const ins = s.instructions as Record<string, { text?: string; supports?: string; knowledge?: string } | string> | undefined;
  for (const [k, v] of Object.entries(ins ?? {})) {
    if (typeof v === "string") {
      if (v.trim()) out.push([`instructions.${k}.text`, v]);
      continue;
    }
    if (v?.text) out.push([`instructions.${k}.text`, v.text]);
    if (v?.supports) out.push([`instructions.${k}.supports`, v.supports]);
    if (v?.knowledge) out.push([`instructions.${k}.knowledge`, v.knowledge]);
  }
  if (typeof s.product === "string" && s.product) out.push(["product", s.product]);
  if (typeof s.partialIntegration === "string" && s.partialIntegration)
    out.push(["partialIntegration", s.partialIntegration]);
  (s.concepts as string[] | undefined)?.forEach((c, i) => out.push([`concepts[${i}]`, c]));
  return out;
}

const findings: Finding[] = [];
let total = 0, enriched = 0;

for (const [level, subjects] of Object.entries(map))
  for (const [subject, wrap] of Object.entries(subjects))
    for (const unit of wrap.units)
      for (const sit of unit.situations as Record<string, unknown>[]) {
        total++;
        const quad = `${LEVEL_CODE[level]}|${SUBJECT_CODE[subject]}|${unit.unitNumber}|${sit.situationNumber}`;
        const ps = sit.problemSituation as { global?: string } | undefined;
        if (!ps?.global) continue;
        enriched++;
        const white = (code: string, field: string) =>
          WHITE_LIST.some((w) => w.quadruple === quad && w.field === field && w.code === code);

        const isInt = sit.isIntegration === true;
        const hasPI = Boolean((sit.partialIntegration as string | undefined)?.trim());
        const titleInt = String(sit.situationTitle ?? "").startsWith("إدماج كلي");

        /* C1 اكتمال */
        const ins = sit.instructions as
          | Record<string, { text?: string; knowledge?: string } | string>
          | undefined;
        const insCount = Object.values(ins ?? {}).filter((v) =>
          typeof v === "string" ? v.trim() : ((v as { text?: string })?.text ?? "").trim(),
        ).length;
        if (insCount === 0) findings.push({ quadruple: quad, field: "instructions", code: "C1e", snippet: "بلا تعليمات" });
        if (!(sit.product as string)?.trim()) findings.push({ quadruple: quad, field: "product", code: "C1e", snippet: "فارغ" });
        const supKeys = Object.keys((sit.supports as Record<string, unknown> | undefined) ?? {});
        if (supKeys.length === 0)
          findings.push({ quadruple: quad, field: "supports", code: isInt ? "C1w" : "C1e", snippet: "بلا سندات" });
        if (((sit.concepts as unknown[] | undefined) ?? []).length === 0)
          findings.push({ quadruple: quad, field: "concepts", code: "C1w", snippet: "بلا مفاهيم" });

        /* C2 اتساق الإدماج */
        if (isInt && hasPI) findings.push({ quadruple: quad, field: "partialIntegration", code: "C2", snippet: "إدماج كلي وبحقل جزئي!" });
        if (isInt !== titleInt) findings.push({ quadruple: quad, field: "situationTitle", code: "C2", snippet: `isIntegration=${isInt} والعنوان=${String(sit.situationTitle).slice(0, 30)}` });

        /* C3 معرفة مكررة */
        const know = Object.values(ins ?? {})
          .map((v) => ((v as { knowledge?: string })?.knowledge ?? "").trim())
          .filter(Boolean);
        if (new Set(know).size !== know.length)
          findings.push({ quadruple: quad, field: "instructions.*.knowledge", code: "C3", snippet: "تكرار حرفي" });

        /* P1: كل تعليمة تحمل فعلًا إجرائيًا (صياغة الكفاءات) */
        for (const [k, v] of Object.entries(ins ?? {})) {
          const t = typeof v === "string" ? v : (v as { text?: string })?.text ?? "";
          const bare = stripTashkeel(t);
          /* التعليمة الاستفهامية («…؟») صياغة مشروعة في المقاربة بالكفاءات */
          const interrogative = t.includes("؟");
          if (t.trim() && !interrogative && !PROCEDURAL_VERBS.some((vb) => bare.includes(vb)))
            findings.push({ quadruple: quad, field: `instructions.${k}.text`, code: "P1w", snippet: t.slice(0, 60) });
        }

        /* مصحات النص */
        for (const [field, value] of stringsOf(sit)) {
          if (EXOTIC.test(value))
            findings.push({ quadruple: quad, field, code: "G1", snippet: value.slice(0, 60) });
          const noHonorific = value.replace(/(الرسول|النبي|محمد|المصطفى)\s+ص(?![0-9])/g, "$1 ﷺ");
          if (PAGE_AFTER_SAD.test(noHonorific) && !white("G2", field))
            findings.push({ quadruple: quad, field, code: "G2", snippet: value.slice(0, 60) });
          if (PLACEHOLDER.test(value) && !white("G3", field) && !white("G2", field))
            findings.push({ quadruple: quad, field, code: "G3w", snippet: value.slice(0, 60) });
          if (DOUBLE_SPACE.test(value) || SPACE_BEFORE_PUNCT.test(value) || value !== value.trim())
            findings.push({ quadruple: quad, field, code: "W1", snippet: value.slice(0, 60) });
          for (const m of value.matchAll(PAGE_NUM))
            if (Number(m[1]) > 300)
              findings.push({ quadruple: quad, field, code: "W2", snippet: `ص${m[1]}` });
        }
      }

const report = {
  _meta: {
    tool: "kb-lint",
    ranAt: new Date().toISOString(),
    total,
    enriched,
    whitelisted: WHITE_LIST.length,
  },
  findings,
};
writeFileSync(OUT_PATH, JSON.stringify(report, null, 2), "utf-8");

/* أخطاء تصلح/توثق حتمًا؛ تحذيرات معلوماتية (أسلوب مصدر أو تجميل) */
const ERROR_CODES = new Set(["G1", "G2", "G3", "C1e", "C2", "C3"]);
const errors = findings.filter((f) => ERROR_CODES.has(f.code));
const warns = findings.filter((f) => !ERROR_CODES.has(f.code));
const byCode = findings.reduce<Record<string, number>>((a, f) => ((a[f.code] = (a[f.code] ?? 0) + 1), a), {});
console.log(`kb-lint: ${enriched}/${total} مثراة | أخطاء: ${errors.length} | تحذيرات: ${warns.length}`, JSON.stringify(byCode));
for (const f of errors.slice(0, 40))
  console.log(`  ✗ [${f.code}] ${f.quadruple} ${f.field} — ${f.snippet}`);
for (const f of warns.slice(0, 15))
  console.log(`  ! [${f.code}] ${f.quadruple} ${f.field} — ${f.snippet}`);
if (warns.length > 15) console.log(`  … و${warns.length - 15} تحذيرًا أخرى في التقرير`);
process.exit(errors.length === 0 ? 0 : 1);
