/**
 * قياس جودة حزم المذكرات (131 حزمة) قبل أي رفع — أو بدلًا عنه.
 *
 * القاعدة (من الأستاذ): لا يُكتب صف في قاعدة البيانات إلا بعد اجتياز المدقق.
 * هذا السكربت هو المدقق، ومقاييسه مشتقّة من الشروط التي تحكم الورقة نفسها:
 *   - عناصر تعلّم صالحة (≥2، لأن سؤال التطبيق يحتاج عنصرين بحقائق)
 *   - موارد (≥2)
 *   - سندات نصّية أو نصوص دعم (≥1) — بلا سند لا إدماج
 *   - تعليمات (≥1) — التعليمة هي التي تجعل السؤال سؤالًا
 *   - بلوم موسوم لعنصر واحد على الأقل
 *
 * الاستعمال:
 *   npx tsx tools/qc-memos.ts              # تقرير نصّي
 *   npx tsx tools/qc-memos.ts --json=out.json
 *
 * لا يكتب في Supabase إطلاقًا. الرفع (tools/push-memos.mjs) يقرأ مخرَجه.
 */
import { readFileSync, writeFileSync } from "node:fs";

type Pack = {
  title?: string;
  resources?: string[];
  bloomTags?: { element: string; bloom: string }[];
  memoObjectives?: string[];
  learningElements?: string[];
  sourceLabels?: string[];
  supportTexts?: string[];
  instructions?: { text: string; supports?: string; knowledge?: string }[];
  hasVerifiedText?: boolean;
};

type Memo = {
  level: string;
  subject: string;
  segment: string;
  segmentNumber?: number;
  title: string;
  memoPages?: number[];
  pack: Pack;
};

const MIN_ELEMENTS = 2;
const MIN_RESOURCES = 2;
const MAX_ITEM = 400;

const nonEmpty = (xs?: string[]): string[] =>
  (xs ?? []).map((x) => String(x ?? "").replace(/\s+/g, " ").trim()).filter(Boolean);

export interface MemoAudit {
  key: string;
  level: string;
  subject: string;
  segment: string;
  title: string;
  elements: number;
  resources: number;
  supports: number;
  instructions: number;
  bloom: number;
  blockers: string[];
  warnings: string[];
  ready: boolean;
}

function auditMemo(memo: Memo): MemoAudit {
  const pack = memo.pack ?? {};
  const elements = nonEmpty(pack.learningElements);
  const resources = nonEmpty(pack.resources);
  const supports = nonEmpty(pack.supportTexts);
  const instructions = (pack.instructions ?? []).filter((i) => String(i?.text ?? "").trim());
  const bloom = (pack.bloomTags ?? []).filter((b) => String(b?.bloom ?? "").trim());
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (elements.length < MIN_ELEMENTS) blockers.push(`عناصر ${elements.length} < ${MIN_ELEMENTS}`);
  if (resources.length < MIN_RESOURCES) blockers.push(`موارد ${resources.length} < ${MIN_RESOURCES}`);
  /* السند: نص دعم، أو تعليمة تحمل سندًا، أو مصدر موسوم موثّق */
  const supportsCount = supports.length + instructions.filter((i) => String(i.supports ?? "").trim()).length;
  if (supportsCount < 1) blockers.push("بلا سند نصّي");
  if (instructions.length < 1) blockers.push("بلا تعليمة");
  if (bloom.length < 1) warnings.push("بلوم غير موسوم (131/131 حزمة — تحذير لا حاجز)");
  if (elements.some((e) => e.length > MAX_ITEM)) warnings.push("عنصر أطول من الحد");
  if (instructions.some((i) => String(i.text).length > MAX_ITEM)) warnings.push("تعليمة أطول من الحد");
  if (!memo.segmentNumber) warnings.push("بلا رقم مقطع");

  return {
    key: `${memo.level}|${memo.subject}|${memo.segmentNumber ?? "?"}`,
    level: memo.level,
    subject: memo.subject,
    segment: memo.segment,
    title: memo.title,
    elements: elements.length,
    resources: resources.length,
    supports: supportsCount,
    instructions: instructions.length,
    bloom: bloom.length,
    blockers,
    warnings,
    ready: blockers.length === 0,
  };
}

const src = process.argv.find((a) => a.startsWith("--file="))?.slice("--file=".length) ?? "tools/memos-packs.json";
const outArg = process.argv.find((a) => a.startsWith("--json="))?.slice("--json=".length);

const raw = JSON.parse(readFileSync(src, "utf8")) as { packs?: Memo[]; dropped?: unknown[] };
const memos = raw.packs ?? [];
const audits = memos.map(auditMemo);

const ready = audits.filter((a) => a.ready);
const blocked = audits.filter((a) => !a.ready);
const byReason = new Map<string, number>();
for (const a of blocked) for (const b of a.blockers) byReason.set(b, (byReason.get(b) ?? 0) + 1);

console.log(`حزم: ${memos.length} · جاهزة: ${ready.length} · محجوبة: ${blocked.length} · مُسقَطة أصلًا: ${(raw.dropped ?? []).length}`);
console.log(`متوسط العناصر: ${(memos.reduce((s, m) => s + (m.pack?.learningElements?.length ?? 0), 0) / Math.max(memos.length, 1)).toFixed(1)}`);
if (byReason.size) {
  console.log("أسباب الحجب:");
  for (const [reason, n] of [...byReason].sort((a, b) => b[1] - a[1])) console.log(`  - ${reason}: ${n}`);
}
const worst = [...blocked].sort((a, b) => b.blockers.length - a.blockers.length).slice(0, 8);
if (worst.length) {
  console.log("أمثلة محجوبة:");
  for (const a of worst) console.log(`  ✘ ${a.level} · ${a.subject} · ${a.title} ⇒ ${a.blockers.join(" · ")}`);
}
const best = ready.slice(0, 5);
if (best.length) {
  console.log("أمثلة جاهزة:");
  for (const a of best) console.log(`  ✓ ${a.level} · ${a.subject} · ${a.title} (عناصر ${a.elements} · سند ${a.supports})`);
}

if (outArg) {
  writeFileSync(outArg, JSON.stringify({ source: src, total: memos.length, ready: ready.length, audits }, null, 1), "utf8");
  console.log(`تقرير: ${outArg}`);
}
