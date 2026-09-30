/**
 * seed-parity — حارس انحراف الزرع: مقارنة حقل-بحقل بين كل صفوف
 * curriculum_situations في Supabase والخريطة المحلية (144 وضعية).
 *
 * التشغيل: npx tsx --env-file=.env.local scripts/seed-parity.ts
 * يتطلب: NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (وإلا تُتخطى بلا فشل).
 * المخرج: docs/evidence/seed-parity-report.json؛ خروج 1 عند أي عدم تطابق.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const SB_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const OUT = resolve(process.cwd(), "docs/evidence/seed-parity-report.json");

function stable(v: unknown): string {
  if (v === undefined || v === null) return "null";
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${stable(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(v);
}
const norm = (v: unknown) => (v === undefined ? null : v);

async function main() {
  if (!SB_URL || !SB_KEY) {
    console.log("seed-parity: مُتخطى — لا متغيرات Supabase في البيئة");
    return;
  }
  const res = await fetch(
    `${SB_URL}/rest/v1/curriculum_situations?select=level_code,subject_code,unit_number,situation_number,problem_situation,supports,instructions,product,partial_integration,concepts,values_list,bloom_tags&limit=1000`,
    { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } },
  );
  if (!res.ok) {
    console.error("seed-parity: فشل جلب الصفوف", res.status);
    process.exit(1);
  }
  const rows = (await res.json()) as Record<string, unknown>[];
  const db = new Map<string, Record<string, unknown>>();
  for (const r of rows)
    db.set(`${r.level_code}|${r.subject_code}|${r.unit_number}|${r.situation_number}`, r);

  const map = JSON.parse(
    readFileSync(resolve(process.cwd(), "src/data/curriculum-map.json"), "utf-8"),
  ) as Record<string, Record<string, { units: { unitNumber: number; situations: Record<string, unknown>[] }[] }>>;
  const LEVEL: Record<string, string> = {
    "السنة الأولى متوسط": "1AM", "السنة الثانية متوسط": "2AM",
    "السنة الثالثة متوسط": "3AM", "السنة الرابعة متوسط": "4AM",
  };
  const SUBJ: Record<string, string> = {
    "التاريخ": "sub-hist", "الجغرافيا": "sub-geo", "التربية المدنية": "sub-civ",
  };
  const FIELDS: [string, string][] = [
    ["problemSituation", "problem_situation"],
    ["supports", "supports"],
    ["instructions", "instructions"],
    ["product", "product"],
    ["partialIntegration", "partial_integration"],
    ["concepts", "concepts"],
    ["values", "values_list"],
    ["bloomTags", "bloom_tags"],
  ];

  const mismatches: { quadruple: string; field: string }[] = [];
  let checked = 0;
  for (const [level, subjects] of Object.entries(map))
    for (const [subject, wrap] of Object.entries(subjects))
      for (const unit of wrap.units)
        for (const s of unit.situations) {
          const quad = `${LEVEL[level]}|${SUBJ[subject]}|${unit.unitNumber}|${s.situationNumber}`;
          const row = db.get(quad);
          if (!row) {
            mismatches.push({ quadruple: quad, field: "<row missing in DB>" });
            continue;
          }
          checked++;
          for (const [local, col] of FIELDS) {
            if (stable(norm(s[local])) !== stable(norm(row[col])))
              mismatches.push({ quadruple: quad, field: local });
          }
        }
  const missingInMap = [...db.keys()].filter((k) => {
    const [l, sJ, u, sN] = k.split("|");
    const units = map[Object.keys(LEVEL).find((x) => LEVEL[x] === l) ?? ""]?.[
      Object.keys(SUBJ).find((x) => SUBJ[x] === sJ) ?? ""
    ]?.units;
    return !units?.some((u2) => u2.unitNumber === Number(u) && u2.situations.some((s2) => s2.situationNumber === Number(sN)));
  });

  const report = {
    _meta: { tool: "seed-parity", ranAt: new Date().toISOString(), rowsInDb: rows.length, checked },
    mismatches,
    missingInMap,
  };
  writeFileSync(OUT, JSON.stringify(report, null, 2), "utf-8");
  console.log(
    `seed-parity: صفوف DB=${rows.length}، مفحوصة=${checked}، عدم تطابق=${mismatches.length}، زوائد DB خارج الخريطة=${missingInMap.length}`,
  );
  for (const m of mismatches.slice(0, 30)) console.log(`  ✗ ${m.quadruple} — ${m.field}`);
  process.exit(mismatches.length === 0 && missingInMap.length === 0 ? 0 : 1);
}
main();
