/* ============================================================
 * تفريغ كل الدروس والموارد من قاعدة الإنتاج للمراجعة الشاملة
 * (خدمة service_role — قراءة فقط، بلا تعديل)
 * الاستعمال: npx vite-node scripts/dump-content-for-review.ts
 * ============================================================ */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const E: Record<string, string> = {};
for (const line of readFileSync(resolve(process.cwd(), ".env.local"), "utf8").split("\n")) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (m) E[m[1]!] = m[2]!.trim().replace(/^"|"$/g, "");
}
const U = E.NEXT_PUBLIC_SUPABASE_URL!;
const S = E.SUPABASE_SERVICE_ROLE_KEY!;
const H = { apikey: S, Authorization: `Bearer ${S}`, "Content-Type": "application/json", Prefer: "return=representation" };

async function all(table: string, select: string) {
  const out: unknown[] = [];
  let offset = 0;
  for (;;) {
    const r = await fetch(`${U}/rest/v1/${table}?select=${select}&limit=1000&offset=${offset}`, { headers: H });
    if (!r.ok) throw new Error(`${table}: ${r.status}`);
    const j = (await r.json()) as unknown[];
    out.push(...j);
    if (j.length < 1000) break;
    offset += 1000;
  }
  return out;
}

const profiles = (await all("profiles", "id,full_name")) as { id: string; full_name?: string }[];
const lessons = (await all("lessons", "id,user_id,title,meta,status,created_at,updated_at")) as Record<string, unknown>[];
const RESOURCE_TABLES: Record<string, string> = {
  lesson_plan: "lesson_plans",
  active_card: "active_learning_cards",
  activities: "activities",
  assessment: "assessments",
  mind_map: "mind_maps",
  rubric: "rubrics",
};
const resources: Record<string, unknown>[] = [];
for (const [type, table] of Object.entries(RESOURCE_TABLES)) {
  try {
    const rows = (await all(table, "id,user_id,lesson_id,kind,title,version,updated_at,content")) as Record<string, unknown>[];
    for (const r of rows) resources.push({ ...r, type });
  } catch (e) {
    console.log(`  ! تخطي ${table}: ${String(e).slice(0, 60)}`);
  }
}

mkdirSync("/home/user/مخرجات-نبراس/مراجعة-المحتوى", { recursive: true });
writeFileSync(
  "/home/user/مخرجات-نبراس/مراجعة-المحتوى/dump.json",
  JSON.stringify({ dumpedAt: new Date().toISOString(), profiles, lessons, resources }, null, 1),
);

const byUser = new Map<string, number>();
for (const l of lessons) byUser.set(String(l.user_id), (byUser.get(String(l.user_id)) ?? 0) + 1);
const nameOf = (id: string) => profiles.find((p) => p.id === id)?.full_name || id.slice(0, 8);
console.log(`ملفات: ${profiles.length} · دروس: ${lessons.length} · موارد: ${resources.length}`);
for (const [uid, n] of byUser) console.log(`  ${n} درس ← ${nameOf(uid)}`);
const types = new Map<string, number>();
for (const r of resources) types.set(String(r.type), (types.get(String(r.type)) ?? 0) + 1);
console.log("أنواع الموارد:", [...types].map(([t, n]) => `${t}=${n}`).join(" · "));
