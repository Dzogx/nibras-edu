/**
 * Seed script — يستورد curriculum-map.json إلى Supabase
 * الاستخدام: SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/seed-curriculum-map.ts
 * المنهجية: المفتاح الرباعي — upsert على (level_code, subject_code, unit_number, situation_number)
 */
import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";
import * as path from "path";

const levelMap: Record<string, string> = {
  "السنة الأولى متوسط": "1AM",
  "السنة الثانية متوسط": "2AM",
  "السنة الثالثة متوسط": "3AM",
  "السنة الرابعة متوسط": "4AM",
};
const subjMap: Record<string, string> = {
  "التاريخ": "sub-hist",
  "الجغرافيا": "sub-geo",
  "التربية المدنية": "sub-civ",
};

interface SeedSit {
  situationNumber: number;
  situationTitle: string;
  isIntegration: boolean;
  duration: number;
  competency: string;
  compositeCompetency: string;
  sourceRef: string;
  verifiedFrom: string;
  resources: unknown;
  learningElements: unknown;
  sources: unknown;
  activity: unknown;
  relation: unknown;
}
interface SeedUnit {
  unitNumber: number;
  unitTitle: string;
  unitDuration: number;
  situations: SeedSit[];
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error("❌ NEXT_PUBLIC_SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY مطلوبان");
    process.exit(1);
  }
  const supabase = createClient(url, serviceKey);
  const jsonPath = path.join(process.cwd(), "curriculum-map", "curriculum-map.json");
  const data = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));

  let units = 0, sits = 0;
  for (const [arLevel, subjects] of Object.entries(data as Record<string, Record<string, { units: SeedUnit[] }>>)) {
    const levelCode = levelMap[arLevel];
    for (const [arSubj, subjData] of Object.entries(subjects)) {
      const subjectCode = subjMap[arSubj];
      for (const u of subjData.units) {
        // upsert unit
        const { error: uErr } = await supabase.from("curriculum_map_units").upsert({
          level_code: levelCode, level_name_ar: arLevel,
          subject_code: subjectCode, subject_name_ar: arSubj,
          unit_number: u.unitNumber, unit_title: u.unitTitle, unit_duration: u.unitDuration,
        }, { onConflict: "level_code,subject_code,unit_number" });
        if (uErr) console.error("unit upsert err", uErr.message);
        else units++;

        for (const s of u.situations) {
          const { error: sErr } = await supabase.from("curriculum_map_situations").upsert({
            level_code: levelCode, level_name_ar: arLevel,
            subject_code: subjectCode, subject_name_ar: arSubj,
            unit_number: u.unitNumber, unit_title: u.unitTitle,
            situation_number: s.situationNumber, situation_title: s.situationTitle,
            is_integration: s.isIntegration, duration: s.duration,
            competency: s.competency, composite_competency: s.compositeCompetency,
            resources: s.resources, learning_elements: s.learningElements, sources: s.sources,
            activity: s.activity, relation: s.relation, source_ref: s.sourceRef, verified_from: s.verifiedFrom,
            unit_duration: u.unitDuration,
          }, { onConflict: "level_code,subject_code,unit_number,situation_number" });
          if (sErr) console.error("sit upsert err", sErr.message);
          else sits++;

          // also insert into curriculum_situations (الجدول الموحد)
          const { error: csErr } = await supabase.from("curriculum_situations").upsert({
            level_code: levelCode, level_name_ar: arLevel,
            subject_code: subjectCode, subject_name_ar: arSubj,
            unit_number: u.unitNumber, unit_title: u.unitTitle,
            situation_number: s.situationNumber, situation_title: s.situationTitle,
            is_integration: s.isIntegration, duration: s.duration,
            competency: s.competency, composite_competency: s.compositeCompetency,
            resources: s.resources, learning_elements: s.learningElements, sources: s.sources,
            activity: s.activity, relation: s.relation, source_ref: s.sourceRef, verified_from: s.verifiedFrom,
            unit_duration: u.unitDuration,
          }, { onConflict: "level_code,subject_code,unit_number,situation_number" });
          if (csErr) console.error("curriculum_situations err", csErr.message);
        }
      }
    }
  }
  console.log(`✅ units: ${units} | situations: ${sits} — تم`);
}

main().catch(e => { console.error(e); process.exit(1); });
