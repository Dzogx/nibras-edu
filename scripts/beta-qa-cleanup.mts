/* تنظيف حساب QA من وسوم البيتا بعد التدريبات — service_role */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const E: Record<string, string> = {};
for (const line of readFileSync(resolve(process.cwd(), ".env.local"), "utf8").split("\n")) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (m) E[m[1]!] = m[2]!.trim().replace(/^"|"$/g, "");
}
const U = E.NEXT_PUBLIC_SUPABASE_URL;
const S = E.SUPABASE_SERVICE_ROLE_KEY;
const H = { apikey: S, Authorization: `Bearer ${S}`, "Content-Type": "application/json", Prefer: "return=representation" };
const rows = (await (
  await fetch(`${U}/rest/v1/profiles?select=id,settings&full_name=eq.جودة ثانية`, { headers: H })
).json()) as { id: string; settings: Record<string, unknown> | null }[];
for (const r of rows) {
  const s = { ...(r.settings ?? {}) };
  delete s.beta;
  delete s.consent;
  delete s.feedback;
  const p = await fetch(`${U}/rest/v1/profiles?id=eq.${r.id}`, { method: "PATCH", headers: H, body: JSON.stringify({ settings: s }) });
  console.log("clean:", p.status);
}
