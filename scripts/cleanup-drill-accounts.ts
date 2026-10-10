/* ============================================================
 * تنظيف حسابات التدريبات الداخلية (موافقة الأستاذ 2026-10-10)
 * ------------------------------------------------------------
 * النطاق الصارم: أسماء «معلم محاكى *»، «عزل *»، «اختبار تأكيد»،
 * «نبراس نبراس»، «اختبار شامل» فقط. حسابات الأستاذ/الخبير/التدقيق/
 * المعاينة/جودة ثانية/برهان القيمة/احتياطي/Wolfer لا تُمس.
 * قبل الحذف: نسخة كاملة من صفوف الحساب المحذوف في
 * مخرجات-نبراس/تنظيف-التدريبات/backup-<الاسم>.json
 * ترتيب الحذف: تصحيحات → دفاتر → موارد(6) → دروس → الملف.
 * الاستعمال: DRY=1 ثم بدونه: npx vite-node -c vitest.config.ts scripts/cleanup-drill-accounts.ts
 * ============================================================ */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const E: Record<string, string> = {};
for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (m) E[m[1]!] = m[2]!.trim().replace(/^"|"$/g, "");
}
const U = E.NEXT_PUBLIC_SUPABASE_URL!;
const S = E.SUPABASE_SERVICE_ROLE_KEY!;
const H = { apikey: S, Authorization: `Bearer ${S}`, "Content-Type": "application/json", Prefer: "return=representation" };
const DRY = process.env.DRY === "1";

const DRILL = /^(معلم محاكى|عزل |اختبار تأكيد|نبراس نبراس|اختبار شامل)/;
const RESOURCE_TABLES = ["lesson_plans", "active_learning_cards", "mind_maps", "activities", "assessments", "rubrics"];

async function sel(table: string, filter: string) {
  const r = await fetch(`${U}/rest/v1/${table}?${filter}&limit=1000`, { headers: H });
  if (!r.ok) throw new Error(`${table}: ${r.status}`);
  return (await r.json()) as Record<string, any>[];
}
async function del(table: string, filter: string) {
  if (DRY) return 0;
  const r = await fetch(`${U}/rest/v1/${table}?${filter}`, { method: "DELETE", headers: H });
  if (!r.ok && r.status !== 204) throw new Error(`${table} delete: ${r.status}`);
  const j = (await r.json().catch(() => [])) as unknown[];
  return Array.isArray(j) ? j.length : 0;
}

const profiles = (await sel("profiles", "select=id,full_name,settings")).filter((p) => DRILL.test(String(p.full_name ?? "")));
console.log(`حسابات التدريبات المطابقة: ${profiles.length}`);
mkdirSync("/home/user/مخرجات-نبراس/تنظيف-التدريبات", { recursive: true });

let lessonsDel = 0, resourcesDel = 0, otherDel = 0;
for (const p of profiles) {
  const uid = String(p.id);
  const lessons = await sel("lessons", `user_id=eq.${uid}&select=*`);
  const lessonIds = lessons.map((l) => l.id);
  const backup: Record<string, unknown> = { profile: p, lessons };
  const resources: Record<string, unknown[]> = {};
  for (const t of RESOURCE_TABLES) resources[t] = await sel(t, `user_id=eq.${uid}&select=*`);
  backup.resources = resources;
  const corrections = lessonIds.length
    ? await sel("corrections", `lesson_id=in.(${lessonIds.join(",")})&select=*`).catch(() => [])
    : [];
  backup.corrections = corrections;
  const gradebooks = await sel("gradebooks", `user_id=eq.${uid}&select=*`).catch(() => []);
  backup.gradebooks = gradebooks;

  const tag = String(p.full_name).replace(/\s+/g, "-");
  writeFileSync(`/home/user/مخرجات-نبراس/تنظيف-التدريبات/backup-${tag}-${uid.slice(0, 8)}.json`, JSON.stringify(backup));

  if (DRY) {
    console.log(`  · [جاف] ${p.full_name}: دروس=${lessons.length} موارد=${Object.values(resources).reduce((a, x) => a + x.length, 0)} تصحيحات=${corrections.length} دفاتر=${gradebooks.length}`);
    continue;
  }
  for (const l of lessonIds) otherDel += await del("corrections", `lesson_id=eq.${l}`).catch(() => 0);
  otherDel += await del("gradebooks", `user_id=eq.${uid}`).catch(() => 0);
  for (const t of RESOURCE_TABLES) resourcesDel += await del(t, `user_id=eq.${uid}`);
  lessonsDel += await del("lessons", `user_id=eq.${uid}`);
  otherDel += await del("profiles", `id=eq.${uid}`);
  console.log(`  ✓ ${p.full_name}: حُذف دروس=${lessons.length} موارد=${Object.values(resources).reduce((a, x) => a + x.length, 0)}`);
}
console.log(`${DRY ? "[جاف] " : ""}الإجمالي: دروس=${lessonsDel} موارد=${resourcesDel} صفوف أخرى=${otherDel}`);
