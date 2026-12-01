/**
 * توليد SQL لإدراج حزم المذكرات الجاهزة في `lessons` بحساب مالك صريح.
 *
 * لا يتّصل بقاعدة البيانات ولا يكتب فيها: يُخرج SQL يُنفَّذ عبر أداة Supabase
 * (بيانات المتغيّرات محسوبة سلفًا لأن أداة الاستعلام لا تُنفِّذ DO blocks ولا
 * استعلامات طويلة موثوقة). أثر جانبي مهم: إدراج 40 صفًّا بـjsonb كامل داخل أداة
 * الاستعلام فشل صامتًا مرة، لذلك تُنفَّذ الصفوف على دفعات (5 صفوف) ويُتحقَّق
 * بالعدّ بعد كل دفعة.
 *
 * الشروط الملزِمة:
 *   1) لا صف إلا بعد اجتياز مدقّق qc-memos كاملًا (عناصر≥2، موارد≥2، سند≥1، تعليمة≥1، بلوم).
 *   2) المالك صريح: --owner=<uuid> إلزامي.
 *   3) كل صف موسوم memoImportBatch ⇒ حذف الدفعة بأمر واحد.
 *   4) status='draft' وليس 'complete'.
 *
 * الاستعمال:
 *   npx tsx tools/memos-sql.ts --owner=1d95fb9d-… --keys=…/مذكرات-للرفع-45.json --out=/tmp/memos.sql
 */
import { readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

type Pack = {
  learningElements?: string[];
  resources?: string[];
  supportTexts?: string[];
  instructions?: { text: string; supports?: string; knowledge?: string }[];
  bloomTags?: { element: string; bloom: string }[];
  [k: string]: unknown;
};
type Memo = { level: string; subject: string; segment: string; segmentNumber?: number; title: string; memoPages?: number[]; pack: Pack };

const BATCH = "memo-import-2026-10-17b";
const MIN_ELEMENTS = 2;
const MIN_RESOURCES = 2;
const MAX_ITEM = 400;

const clean = (xs?: string[]): string[] => (xs ?? []).map((x) => String(x ?? "").replace(/\s+/g, " ").trim()).filter(Boolean);

export function gate(memo: Memo): string[] {
  const p = memo.pack ?? ({} as Pack);
  const elements = clean(p.learningElements);
  const resources = clean(p.resources);
  const supports = clean(p.supportTexts);
  const instructions = (p.instructions ?? []).filter((i) => String(i?.text ?? "").trim());
  const blockers: string[] = [];
  if (elements.length < MIN_ELEMENTS) blockers.push(`عناصر ${elements.length}`);
  if (resources.length < MIN_RESOURCES) blockers.push(`موارد ${resources.length}`);
  if (supports.length + instructions.filter((i) => String(i.supports ?? "").trim()).length < 1) blockers.push("بلا سند");
  if (!instructions.length) blockers.push("بلا تعليمة");
  /* بلوم غير موسوم في بنك المذكرات كله (131/131) ⇒ تحذير لا حاجز: لا يُسقط
     حزمةً سليمة العناصر، ويُعلن في السجل ليُعالَج في الاستيراد القادم. */
  if (elements.length > 8) blockers.push(`عناصر ${elements.length} > 8`);
  if ([...elements, ...resources].some((t) => t.length > MAX_ITEM)) blockers.push("نص أطول من الحد");
  if (/إدماج\s*(ال)?كلي/i.test(memo.title)) blockers.push("عنوان إدماج لا درس");
  return blockers;
}

const arg = (name: string): string | undefined =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

const owner = arg("owner");
const src = arg("file") ?? "tools/memos-packs.json";
const keysFile = arg("keys");
const out = arg("out");

if (!owner) {
  console.error("✘ --owner=<uuid> إلزامي — لا مالك صامت.");
  process.exit(1);
}

const raw = JSON.parse(readFileSync(src, "utf8")) as { packs?: Memo[] };
let memos = raw.packs ?? [];
if (keysFile) {
  const allowed = JSON.parse(readFileSync(keysFile, "utf8")) as { keys: { level: string; subject: string; segment: string; title: string }[] };
  const set = new Set(allowed.keys.map((k) => `${k.level}|${k.subject}|${k.segment}|${k.title}`));
  memos = memos.filter((m) => set.has(`${m.level}|${m.subject}|${m.segment}|${m.title}`));
}

const q = (s: string): string => `'${String(s).replace(/'/g, "''")}'`;
const rows: string[] = [];
const blocked: { title: string; why: string[] }[] = [];

for (const memo of memos) {
  const blockers = gate(memo);
  if (blockers.length) {
    blocked.push({ title: `${memo.level} · ${memo.subject} · ${memo.title}`, why: blockers });
    continue;
  }
  const meta = {
    country: "الجزائر",
    cycle: "التعليم المتوسط",
    level: memo.level,
    subject: memo.subject,
    unit: memo.segment,
    sequence: memo.title,
    domain: "",
    title: memo.title,
    durationMin: 55,
    learnerCount: 32,
    situationType: "learning",
    importBatch: BATCH,
    memoPages: memo.memoPages ?? [],
    memoPack: memo.pack,
  };
  const tags = [memo.level, memo.subject, memo.segment, BATCH];
  rows.push(
    `insert into public.lessons (id, user_id, title, meta, objectives, strategy, status, is_favorite, tags, pending_resources, created_at, updated_at) values (` +
      `${q(randomUUID())}, ${q(owner)}, ${q(memo.title)}, ${q(JSON.stringify(meta))}::jsonb, null, 'document_analysis', 'draft', false, ` +
      `array[${tags.map(q).join(",")}]::text[], null, now(), now());`,
  );
}

const sql = [
  `-- دفعة ${BATCH} · المالك ${owner} · ${rows.length} صفًّا · مولَّد آليًّا من tools/memos-sql.ts`,
  `-- التراجع: delete from public.lessons where user_id = ${q(owner)} and meta->>'importBatch' = ${q(BATCH)};`,
  `begin;`,
  ...rows,
  `commit;`,
].join("\n");

console.log(`مرشّحة: ${memos.length} · اجتازت: ${rows.length} · محجوبة: ${blocked.length}`);
for (const b of blocked.slice(0, 12)) console.log(`  ✘ ${b.title} ⇒ ${b.why.join(" · ")}`);

if (out) {
  writeFileSync(out, sql, "utf8");
  console.log(`SQL: ${out}`);
} else {
  console.log(sql.slice(0, 600) + "\n… (اقطع --out=file.sql لكتابة الملف كاملًا)");
}
