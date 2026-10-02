/**
 * chain-health — إسماع التدهور الصامت: عدّادات آخر 24 ساعة لكل مزود
 * (نجاح/خطأ/متوسط زمن) من ai_generations.
 * chain:* = أحداث انتقال احتياطي مسجلة (مرئية لا صامتة): إنذار فقط إن غرقت (>30).
 * المزودات الأساسية: إنذار عند نسبة خطأ >20% أو groq أبطأ من 8ث متوسطًا.
 * التشغيل: npx tsx --env-file=.env.local scripts/chain-health.ts
 */
const SB_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const SR_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").replace(/"/g, "");

interface GenRow {
  provider: string;
  status: string;
  duration_ms: number | null;
}

async function main(): Promise<void> {
  if (!SB_URL || !SR_KEY) {
    console.log("chain-health: مُتخطى — لا متغيرات");
    return;
  }
  const rh = { apikey: SR_KEY, Authorization: `Bearer ${SR_KEY}` };
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const res = await fetch(
    `${SB_URL}/rest/v1/ai_generations?created_at=gte.${since}&select=provider,status,duration_ms&limit=5000`,
    { headers: rh },
  );
  const rows = (await res.json()) as GenRow[];
  const agg = new Map<string, { ok: number; err: number; ms: number[] }>();
  for (const r of rows) {
    const a = agg.get(r.provider) ?? { ok: 0, err: 0, ms: [] };
    if (r.status === "error") a.err += 1;
    else a.ok += 1;
    if (r.duration_ms != null) a.ms.push(r.duration_ms);
    agg.set(r.provider, a);
  }
  let alarm = false;
  console.log(`chain-health (24h): ${rows.length} عملية`);
  for (const [name, a] of [...agg.entries()].sort((x, y) => y[1].ok + y[1].err - (x[1].ok + x[1].err))) {
    const avg = a.ms.length ? Math.round(a.ms.reduce((s, x) => s + x, 0) / a.ms.length) : 0;
    const errRate = a.err / Math.max(1, a.ok + a.err);
    const isChain = name.startsWith("chain:");
    const bad = isChain ? a.err > 30 : errRate > 0.2 || (name === "groq" && avg > 8000);
    if (bad) alarm = true;
    console.log(
      `  ${name}: ok=${a.ok} err=${a.err} avg=${avg}ms${isChain ? " (احتياط مسجل)" : ""}${bad ? " ⚠ إنذار" : ""}`,
    );
  }
  if (rows.length === 0) console.log("  (لا عمليات خلال 24h)");
  if (alarm) {
    console.log("⚠ chain-health: إنذار");
    process.exit(1);
  }
}
void main();

export {};
