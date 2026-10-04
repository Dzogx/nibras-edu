/* ============================================================
 * جمع ملاحظات فوج البيتا — قراءة عملياتية بلا دخول لحسابات الأساتذة
 *   npx tsx scripts/beta-feedback.ts
 * ============================================================ */
import { readFileSync } from "node:fs";

function env(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const src of [".env.local", "../.env.local"]) {
    try {
      for (const line of readFileSync(src, "utf8").split("\n")) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
        if (m) out[m[1]!] = m[2]!.trim().replace(/^"|"$/g, "");
      }
    } catch {
      /* نتابع */
    }
  }
  return out;
}

const E = env();
const URL_BASE = E.SUPABASE_URL ?? E.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const SERVICE = E.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_BASE || !SERVICE) {
  console.error("يلزم: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY");
  process.exit(2);
}
const H = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` };

const users = await (await fetch(`${URL_BASE}/auth/v1/admin/users?per_page=200`, { headers: H })).json();
const emails = new Map<string, string>((users.users ?? []).map((u: { id: string; email: string }) => [u.id, u.email]));

const rows = (await (
  await fetch(`${URL_BASE}/rest/v1/profiles?select=id,settings,full_name&order=created_at`, { headers: H })
).json()) as { id: string; full_name: string | null; settings: Record<string, unknown> | null }[];

const beta = rows.filter((r) => (r.settings as Record<string, unknown> | null)?.beta === true);
console.log(`فوج البيتا: ${beta.length} حسابًا\n`);
for (const r of beta) {
  const s = r.settings as Record<string, unknown>;
  const consent = s.consent as { version?: string; acceptedAt?: string } | undefined;
  const feedback = (s.feedback as { at: string; message: string; page?: string }[] | undefined) ?? [];
  console.log(`— ${emails.get(r.id) ?? r.id} (${r.full_name ?? "بلا اسم"})`);
  console.log(`  الموافقة: ${consent ? `نسخة ${consent.version} بتاريخ ${consent.acceptedAt}` : "لم تُختم بعد ️"}`);
  if (feedback.length === 0) console.log("  الملاحظات: لا شيء بعد");
  for (const f of feedback) console.log(`  [${f.at}] ${f.message}${f.page ? ` (${f.page})` : ""}`);
  console.log();
}
