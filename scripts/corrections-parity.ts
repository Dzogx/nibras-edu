/**
 * corrections-parity — حارس ازدواجية التخزين (بند الخبير):
 * قاعدة المصدر (P4.5): lesson.meta.corrections = المصدر التشغيلي؛ جدول corrections مرآة
 * استعلامية best-effort. تناقض صف مرآة مع أحدث سجل في المصدر = إنذار (خروج 1)؛
 * غياب المرآة = تأخر best-effort يُعرض تحذيرًا ولا يُفشل.
 * التشغيل: npx tsx --env-file=.env.local scripts/corrections-parity.ts
 */
const SB_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const SR_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").replace(/"/g, "");

interface MetaCorrection {
  id?: string;
  studentName?: string;
  assessmentId?: string;
  createdAt?: string;
  result?: unknown;
}
interface TableRow {
  lesson_id: string;
  student_name: string;
  assessment_id: string;
  result: unknown;
}

async function main(): Promise<void> {
  if (!SB_URL || !SR_KEY) {
    console.log("corrections-parity: مُتخطى — لا متغيرات Supabase");
    return;
  }
  const rh = { apikey: SR_KEY, Authorization: `Bearer ${SR_KEY}` };
  const get = async (q: string) =>
    (await (await fetch(`${SB_URL}/rest/v1/${q}`, { headers: rh })).json()) as Record<string, unknown>[];

  const lessons = (await get("lessons?select=id,meta&limit=1000")) as { id: string; meta?: { corrections?: MetaCorrection[] } }[];
  const table = (await get("corrections?select=lesson_id,student_name,assessment_id,result&limit=5000")) as unknown as TableRow[];
  const byLesson = new Map<string, Map<string, unknown>>();
  for (const r of table) {
    const k = r.lesson_id;
    if (!byLesson.has(k)) byLesson.set(k, new Map());
    byLesson.get(k)!.set(`${r.student_name}::${r.assessment_id}`, r.result);
  }

  const drift: string[] = [];
  const lag: string[] = [];
  let checked = 0;
  for (const l of lessons) {
    const metaCorr = l.meta?.corrections ?? [];
    if (metaCorr.length === 0) continue;
    checked += 1;
    const latest = new Map<string, MetaCorrection>();
    for (const c of metaCorr) {
      const key = `${c.studentName}::${c.assessmentId}`;
      const prev = latest.get(key);
      if (!prev || String(c.createdAt ?? "") >= String(prev.createdAt ?? "")) latest.set(key, c);
    }
    const tbl = byLesson.get(l.id) ?? new Map<string, unknown>();
    for (const [key, m] of latest) {
      const t = tbl.get(key);
      if (t === undefined) {
        lag.push(`${l.id.slice(0, 8)}:${key.split("::")[0]}`);
        continue;
      }
      if (JSON.stringify(t) !== JSON.stringify(m.result)) {
        drift.push(`${l.id.slice(0, 8)}:${key.split("::")[0]} نتيجة مرآة تناقض المصدر`);
      }
    }
  }
  console.log(`corrections-parity: دروس=${checked} | تناقضات=${drift.length} | تأخر مرآة=${lag.length}`);
  drift.slice(0, 10).forEach((d) => console.log("  ✗", d));
  lag.slice(0, 6).forEach((d) => console.log("  ! تأخر مرآة (best-effort):", d));
  if (drift.length > 0) process.exit(1);
}
void main();

export {};
