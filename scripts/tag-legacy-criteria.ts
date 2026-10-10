/* ============================================================
 * وسم معايير التقويمات السابقة للميزة — بالقاعدة الشفافة الحتمية
 * (assessment-tagging.ts) — بموافقة الأستاذ 2026-10-10.
 * الاستعمال: COHORT=real|sandbox npx vite-node -c vitest.config.ts scripts/tag-legacy-criteria.ts
 * ============================================================ */
import { readFileSync, writeFileSync } from "node:fs";
import { legacyCriterionFor } from "../src/services/assessment-tagging";

const E: Record<string, string> = {};
for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (m) E[m[1]!] = m[2]!.trim().replace(/^"|"$/g, "");
}
const U = E.NEXT_PUBLIC_SUPABASE_URL!;
const S = E.SUPABASE_SERVICE_ROLE_KEY!;
const H = { apikey: S, Authorization: `Bearer ${S}`, "Content-Type": "application/json", Prefer: "return=minimal" };

const dump = JSON.parse(readFileSync("/home/user/مخرجات-نبراس/مراجعة-المحتوى/dump.json", "utf8")) as {
  profiles: { id: string; full_name?: string }[];
  resources: Record<string, any>[];
};
const nameOf = (id: string) => dump.profiles.find((p) => p.id === id)?.full_name ?? id.slice(0, 8);
const REAL = ["الهاشمي عبيدلي", "الأستاذ الهاشمي عبيدلي — عرض الخبراء", "حساب التدقيق الخارجي"];
const SANDBOX = ["وضع المعاينة", "جودة ثانية", "برهان القيمة", "احتياطي"];
const COHORT = process.env.COHORT ?? "real";
const inCohort = (n: string) => (COHORT === "real" ? REAL.includes(n) : SANDBOX.includes(n));

const log: Record<string, unknown>[] = [];
let patched = 0, tagged = 0;
for (const r of dump.resources) {
  if (r.type !== "assessment" || !r.lesson_id) continue;
  const owner = nameOf(String(r.user_id));
  if (!inCohort(owner)) continue;
  const c: any = typeof r.content === "string" ? JSON.parse(r.content) : r.content;
  const qs: any[] = c?.questions ?? [];
  const missing = qs.filter((q) => !q.criterion);
  if (!missing.length) continue;
  const applied = missing.map((q) => ({ q: String(q.text ?? "").slice(0, 40), criterion: legacyCriterionFor(q) }));
  for (const q of qs) if (!q.criterion) q.criterion = legacyCriterionFor(q);
  tagged += missing.length;
  if (process.env.DRY === "1") {
    log.push({ resource: String(r.id).slice(0, 8), owner, tagged: applied.length, applied: applied.slice(0, 3), dry: true });
    continue;
  }
  const res = await fetch(`${U}/rest/v1/assessments?id=eq.${r.id}`, {
    method: "PATCH",
    headers: H,
    body: JSON.stringify({ content: c, updated_at: new Date().toISOString() }),
  });
  if (res.ok || res.status === 204) {
    patched++;
    log.push({ resource: String(r.id).slice(0, 8), owner, tagged: applied.length, applied: applied.slice(0, 3) });
    console.log(`  ✓ ${String(r.id).slice(0, 8)} (${owner}): وُسم ${applied.length} سؤالًا`);
  }
}
writeFileSync(
  `/home/user/مخرجات-نبراس/مراجعة-المحتوى/tag-criteria-${COHORT}-2026-10-10.json`,
  JSON.stringify({ at: new Date().toISOString(), cohort: COHORT, patched, tagged, log }, null, 1),
);
console.log(`${COHORT}: تقويمات رُقّعت=${patched} · أسئلة وُسمت=${tagged}`);
