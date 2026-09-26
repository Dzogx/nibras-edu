/**
 * Seed script: مزامنة curriculum-map.json مع Supabase.
 *
 * ⚠️ idempotent:
 *   - يستخدم UPSERT (ON CONFLICT DO UPDATE)
 *   - لا يحذف صفوفًا قديمة
 *   - يحدّث الأعمدة الجديدة فقط إن وُجدت في JSON
 *
 * ⚠️ mapping صريح: values (Zod/JSON) → values_list (SQL).
 *
 * التشغيل:
 *   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
 *   npx tsx scripts/seed-curriculum-extended.ts
 */
import { createClient } from "@supabase/supabase-js";
import ws from "ws";
import * as fs from "node:fs";
import * as path from "node:path";

// @ts-ignore — Node 20 بلا WebSocket أصلي
if (typeof global !== "undefined" && !(global as any).WebSocket) {
  (global as any).WebSocket = ws;
}

import { FIELD_MAPPING } from "../src/data/curriculum-map-lookup";
import { situationExtendedSchema } from "../src/schemas/curriculum";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error(
    "متغيرات البيئة ناقصة: NEXT_PUBLIC_SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY",
  );
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
  realtime: { transport: ws as never },
} as never);

const SUBJECT_MAP: Record<string, string> = {
  "التاريخ": "sub-hist",
  "الجغرافيا": "sub-geo",
  "التربية المدنية": "sub-civ",
};

const LEVEL_MAP: Record<string, string> = {
  "السنة الأولى متوسط": "1AM",
  "السنة الثانية متوسط": "2AM",
  "السنة الثالثة متوسط": "3AM",
  "السنة الرابعة متوسط": "4AM",
};

interface UnitShape {
  unitNumber: number;
  unitTitle: string;
  unitDuration?: string;
  situations: Record<string, unknown>[];
}

async function main() {
  const jsonPath = path.join(process.cwd(), "curriculum-map", "curriculum-map.json");
  const map = JSON.parse(fs.readFileSync(jsonPath, "utf-8")) as Record<
    string,
    Record<string, { units: UnitShape[] }>
  >;

  let total = 0;
  let extended = 0;
  const errors: string[] = [];

  for (const [yearName, yearData] of Object.entries(map)) {
    const levelCode = LEVEL_MAP[yearName];
    if (!levelCode) continue;

    for (const [subjectName, subjectData] of Object.entries(yearData)) {
      const subjectCode = SUBJECT_MAP[subjectName];
      if (!subjectCode) continue;

      for (const unit of subjectData.units ?? []) {
        for (const sit of unit.situations ?? []) {
          const parsed = situationExtendedSchema.safeParse(sit);
          if (!parsed.success) {
            errors.push(
              `${levelCode}|${subjectCode}|${unit.unitNumber}|${String(
                (sit as { situationNumber: number }).situationNumber,
              )}: ${parsed.error.issues[0]?.message ?? "schema error"}`,
            );
            continue;
          }
          const data = parsed.data;

          const row: Record<string, unknown> = {
            level_code: levelCode,
            level_name_ar: yearName,
            subject_code: subjectCode,
            subject_name_ar: subjectName,
            unit_number: unit.unitNumber,
            unit_title: unit.unitTitle,
            unit_duration: unit.unitDuration ?? "",
            situation_number: data.situationNumber,
            situation_title: data.situationTitle,
            is_integration: data.isIntegration,
            duration: data.duration,
            competency: data.competency,
            composite_competency: data.compositeCompetency,
            resources: data.resources,
            learning_elements: data.learningElements,
            sources: data.sources,
            activity: data.activity,
            relation: data.relation,
            source_ref: data.sourceRef,
            verified_from: data.verifiedFrom,
          };

          /* الأعمدة الجديدة (0010) — تُكتب دائمًا، وnull عند الغياب.
             الخريطة هي المصدر الوحيد للحقيقة: فالحذف فيها (كقرار إزالة
             partialIntegration من الإدماج الكلي) يصل إلى القاعدة ولا تبقى
             بقايا من زرع سابق. */
          row[FIELD_MAPPING.problemSituation] = data.problemSituation ?? null;
          row[FIELD_MAPPING.supports] = data.supports ?? null;
          row[FIELD_MAPPING.instructions] = data.instructions ?? null;
          row[FIELD_MAPPING.product] = data.product ?? null;
          row[FIELD_MAPPING.partialIntegration] = data.partialIntegration ?? null;
          row[FIELD_MAPPING.concepts] = data.concepts ?? null;
          row[FIELD_MAPPING.values] = data.values ?? null; // → values_list
          row[FIELD_MAPPING.bloomTags] = data.bloomTags ?? null;
          if (data.problemSituation) extended++;

          const { error } = await supabase
            .from("curriculum_situations")
            .upsert(row, {
              onConflict: "level_code,subject_code,unit_number,situation_number",
            });

          if (error) {
            errors.push(
              `${levelCode}|${subjectCode}|${unit.unitNumber}|${data.situationNumber}: ${error.message}`,
            );
          } else {
            total++;
          }

          /* المرآة (curriculum_map_situations) — للأعمدة الثلاثة عشر فقط */
          await supabase.from("curriculum_map_situations").upsert(
            {
              level_code: levelCode,
              level_name_ar: yearName,
              subject_code: subjectCode,
              subject_name_ar: subjectName,
              unit_number: unit.unitNumber,
              unit_title: unit.unitTitle,
              situation_number: data.situationNumber,
              situation_title: data.situationTitle,
              is_integration: data.isIntegration,
              duration: data.duration,
              competency: data.competency,
              composite_competency: data.compositeCompetency,
              resources: data.resources,
              learning_elements: data.learningElements,
              sources: data.sources,
              activity: data.activity,
              relation: data.relation,
              source_ref: data.sourceRef,
              verified_from: data.verifiedFrom,
              unit_duration: unit.unitDuration ?? "",
            },
            { onConflict: "level_code,subject_code,unit_number,situation_number" },
          );
        }
      }
    }
  }

  console.log(`✓ إجمالي الوضعيات: ${total}`);
  console.log(`✓ منها موسّعة: ${extended}`);
  if (errors.length) {
    console.error(`✗ أخطاء: ${errors.length}`);
    errors.slice(0, 10).forEach((e) => console.error(" -", e));
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
