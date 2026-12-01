/**
 * مدقّق **المعايير الملزِمة** على مخرجات التصدير نفسها — مستقلًّا عن محرّك
 * البناء. كل معيار يُفحص على الورقة المطبوعة، والفشل يُذكر بالورقة والسؤال.
 *
 * الاستعمال: node tools/audit-papers.mjs <export.json>
 */
import { readFileSync } from "node:fs";

const data = JSON.parse(readFileSync(process.argv[2], "utf8"));
const papers = data.papers;

import { checks, runChecks } from "./audit-checks.mjs";

const rows = [];
const totals = Object.fromEntries(Object.keys(checks).map((k) => [k, 0]));
for (const p of papers) {
  const fails = runChecks(p);
  for (const name of Object.keys(checks)) if (!fails.includes(name)) totals[name] += 1;
  rows.push({ key: `${p.level} · ${p.subject} · ف${p.semester}`, fails });
}

const n = papers.length;
console.log(`أوراق: ${n}`);
for (const [name, c] of Object.entries(totals)) {
  console.log(`${c === n ? "✔" : "✘"} ${name}: ${c}/${n}`);
}
const bad = rows.filter((r) => r.fails.length);
if (bad.length) {
  console.log("\nأوراق فيها فشل:");
  for (const r of bad) console.log(` - ${r.key}: ${r.fails.join(" · ")}`);
}
