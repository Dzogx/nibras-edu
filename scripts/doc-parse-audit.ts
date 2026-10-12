/**
 * doc-parse-audit — «هل تُطبع وثائق الأساتذة فعلًا؟»
 *
 * المشكلة التي كشفها الميدان: صفحات الطباعة تستعمل `schema.parse()` على
 * محتوى مخزون. أي انحراف بين ما كُتب في الماضي وما يسمح به المخطط اليوم
 * = صفحة خطأ (500 أو انهيار عميل) بدل الوثيقة. الأستاذ يضغط «اطبع» فيجد خطأ.
 *
 * هذا الفحص يمرّ على كل موارد كل المستخدمين في قاعدة الإنتاج ويقيس:
 *   كم موردًا يُحلَّل بنجاح؟ وما أول مسار خطأ لكل نوع؟
 * لا يكتب شيئًا — قراءة فقط.
 *
 * التشغيل: npx tsx --env-file=.env.local scripts/doc-parse-audit.ts
 */
import { lessonPlanContentSchema } from "../src/schemas/lesson";
import { activeCardContentSchema } from "../src/schemas/active-learning";
import { mindMapContentSchema } from "../src/schemas/mind-map";
import { activitiesContentSchema } from "../src/schemas/activities";
import { assessmentContentSchema } from "../src/schemas/assessment";
import { rubricContentSchema } from "../src/schemas/rubric";
import { z } from "zod";

const SB_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const SR = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").replace(/"/g, "");

const TABLES: Record<string, z.ZodTypeAny> = {
  lesson_plans: lessonPlanContentSchema,
  active_learning_cards: activeCardContentSchema,
  mind_maps: mindMapContentSchema,
  activities: activitiesContentSchema,
  assessments: assessmentContentSchema,
  rubrics: rubricContentSchema,
};

interface Row {
  id: string;
  user_id: string;
  kind: string | null;
  content: unknown;
}

async function main(): Promise<void> {
  if (!SB_URL || !SR) {
    console.log("doc-parse-audit: مُتخطى — لا متغيرات Supabase");
    return;
  }
  const rh = { apikey: SR, Authorization: `Bearer ${SR}` };
  let total = 0;
  let failed = 0;
  const usersHit = new Set<string>();
  const byPath = new Map<string, number>();
  const byTable = new Map<string, { ok: number; bad: number }>();

  for (const [table, schema] of Object.entries(TABLES)) {
    const stat = { ok: 0, bad: 0 };
    let rows: Row[] | { message?: string } = [];
    try {
      rows = (await (
        await fetch(`${SB_URL}/rest/v1/${table}?select=id,user_id,kind,content&limit=5000`, { headers: rh })
      ).json()) as Row[];
    } catch {
      rows = [];
    }
    if (!Array.isArray(rows)) {
      console.log(`· ${table}: جدول غير متاح (${(rows as { message?: string }).message ?? "?"})`);
      continue;
    }
    let internal = 0;
    for (const r of rows) {
      /* كيانات داخلية (kind=diagnosis) لا تُطبع ولا تُعرض — getResource يردها null */
      if (r.kind === "diagnosis") {
        internal++;
        continue;
      }
      total++;
      const res = schema.safeParse(r.content);
      if (res.success) {
        stat.ok++;
        continue;
      }
      stat.bad++;
      failed++;
      usersHit.add(r.user_id);
      const err = res.error as z.ZodError;
      const key = `${table}: ${err.issues
        .slice(0, 2)
        .map((i) => `${i.path.join(".") || "(root)"} ← ${i.code}${
          i.code === "invalid_enum_value" ? ` [${(i as z.ZodInvalidEnumValueIssue).options?.join("|")}]` : ""
        }`)
        .join(" ; ")}`;
      byPath.set(key, (byPath.get(key) ?? 0) + 1);
    }
    byTable.set(table, stat);
    if (internal) console.log(`· ${table}: ${internal} كيانًا داخليًا (kind=diagnosis) لا يُطبع — مستثنى`);
  }

  console.log(`\ndoc-parse-audit: موارد مفحوصة=${total} · تُطبع سليمة=${total - failed} · تنكسر=${failed}`);
  console.log(`المستخدمون المتضررون: ${usersHit.size}`);
  for (const [t, s] of byTable) console.log(`  ${t}: سليم ${s.ok} / مكسور ${s.bad}`);
  console.log("\nأكثر مسارات الكسر:");
  for (const [k, v] of [...byPath.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)) {
    console.log(`  ${v}× ${k}`);
  }
  if (failed > 0) process.exitCode = 1;
}

void main();
