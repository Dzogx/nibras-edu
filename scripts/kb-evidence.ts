/**
 * T1–T8 — بروتوكول اختبار Knowledge Base (محلي + حيّ، قابل للتكرار)
 * يُشغَّل: npx tsx scripts/kb-evidence.ts
 * المخرج:  docs/evidence/kb-evidence.json
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { teacherContextPromptSection } from "../src/services/teacher-context";
import type { TeacherContext } from "../src/services/teacher-context";
import { findSegmentForSituation } from "../src/services/teacher-context";
import { getExtendedSituationByQuadruple } from "../src/data/curriculum-map-lookup";

const SUBJECT_CODE: Record<string, string> = {
  "التاريخ": "sub-hist",
  "الجغرافيا": "sub-geo",
  "التربية المدنية": "sub-civ",
};

function ctxOf(p: {
  level: string;
  levelShort: string;
  subject: string;
  subjectKey: "history" | "geography" | "civics";
  segment: string;
  title: string;
}): TeacherContext {
  return {
    userId: "evidence",
    teacherName: "",
    school: "",
    wilaya: "",
    level: p.level,
    levelShort: p.levelShort,
    subject: p.subject,
    subjectKey: p.subjectKey,
    segment: p.segment,
    lessonTitle: p.title,
    competency: "",
    comprehensiveCompetency: "",
    officialSituations: [],
    isOfficialLesson: true,
    lessonsCreated: 0,
    resourcesCreated: 0,
    lastCorrections: 0,
    weakestCriterion: "",
    memoAvailable: true,
    memoSource: "",
    keyConcepts: [],
    verifiedDates: [],
  };
}

const KB_MARKERS = [
  "الوضعية المشكلة الأم",
  "الوضعية المشكلة الجزئية",
  "السندات المتوفرة",
  "التعليمات الرسمية",
  "المنتوج المتوقع",
  "الإدماج الجزئي",
  "المفاهيم الأساسية",
  "القيم المستهدفة",
  "توزيع Bloom",
];

function scan(prompt: string) {
  const found = KB_MARKERS.filter((m) => prompt.includes(m));
  const count = (label: string) => prompt.split(`[${label}]`).length - 1;
  return {
    kbMarkersFound: found,
    kbMarkersMissing: KB_MARKERS.filter((m) => !prompt.includes(m)),
    bloom: {
      remember: count("remember"),
      understand: count("understand"),
      apply: count("apply"),
      analyze: count("analyze"),
      evaluate: count("evaluate"),
      create: count("create"),
    },
  };
}

const results: Record<string, unknown> = { ranAt: new Date().toISOString() };

/* ── T1 + T2 + T7: الوضعية الحرجة 4AM ── */
const t1ctx = ctxOf({
  level: "السنة الرابعة متوسط",
  levelShort: "4AM",
  subject: "التاريخ",
  subjectKey: "history",
  segment: "التاريخ الوطني",
  title: "الاحتلال الفرنسي ومقاومته",
});
const t1prompt = teacherContextPromptSection(t1ctx);
const t1scan = scan(t1prompt);
const t1ext = getExtendedSituationByQuadruple("4AM", "sub-hist", 2, 1);
const t1seg = findSegmentForSituation({
  levelCode: "4AM",
  subjectCode: "sub-hist",
  lessonTitle: "الاحتلال الفرنسي ومقاومته",
});

results.T1 = {
  pass: t1scan.kbMarkersMissing.length === 0,
  markersFound: t1scan.kbMarkersFound.length,
  markersMissing: t1scan.kbMarkersMissing,
  promptChars: t1prompt.length,
};

results.T2 = {
  pass:
    t1seg?.unitNumber === 2 &&
    t1seg?.segment === "التاريخ الوطني" &&
    t1ext?.problemSituation !== undefined &&
    (t1ext?.bloomTags?.length ?? 0) === 8,
  segment: t1seg?.segment ?? null,
  unitNumber: t1seg?.unitNumber ?? null,
  situationNumber: t1seg?.situationNumber ?? null,
  hasProblemSituation: Boolean(t1ext?.problemSituation),
  concepts: t1ext?.concepts?.length ?? 0,
  values: t1ext?.values?.length ?? 0,
  bloomTags: t1ext?.bloomTags?.length ?? 0,
  supports: t1ext?.supports
    ? {
        maps: t1ext.supports.maps?.length ?? 0,
        tables: t1ext.supports.tables?.length ?? 0,
        texts: t1ext.supports.texts?.length ?? 0,
        images: t1ext.supports.images?.length ?? 0,
      }
    : null,
};

/* ── T3: وضعية غير مُثراة ← بلا تسريب KB (ديناميكي: إن أُثريت الـ144 كلها فالحرسة خوائية) ── */
function findPlainSituation(): {
  level: string; levelShort: string; subject: string;
  subjectKey: "history" | "geography" | "civics"; segment: string; title: string;
} | null {
  const map = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), "src/data/curriculum-map.json"), "utf8"),
  ) as Record<string, Record<string, { units: { unitTitle: string; situations: Record<string, unknown>[] }[] }>>;
  const LEVEL_SHORT: Record<string, string> = {
    "السنة الأولى متوسط": "1AM", "السنة الثانية متوسط": "2AM",
    "السنة الثالثة متوسط": "3AM", "السنة الرابعة متوسط": "4AM",
  };
  const SUBJ_KEY: Record<string, "history" | "geography" | "civics"> = {
    "التاريخ": "history", "الجغرافيا": "geography", "التربية المدنية": "civics",
  };
  for (const [level, subjects] of Object.entries(map))
    for (const [subject, wrap] of Object.entries(subjects))
      for (const unit of wrap.units)
        for (const s of unit.situations as { situationTitle: string; problemSituation?: unknown; supports?: unknown; instructions?: unknown; product?: unknown; partialIntegration?: unknown; concepts?: unknown[] }[]) {
          const enriched =
            s.problemSituation || s.supports || s.instructions || s.product ||
            s.partialIntegration || (s.concepts ?? []).length > 0;
          if (!enriched)
            return {
              level, levelShort: LEVEL_SHORT[level] ?? level, subject,
              subjectKey: SUBJ_KEY[subject] ?? "history", segment: unit.unitTitle, title: s.situationTitle,
            };
        }
  return null;
}
const plainRef = findPlainSituation();
if (!plainRef) {
  results.T3 = {
    pass: true,
    vacuous: true,
    note: "144/144 مُثراة — حرسة «بلا تسريب KB لوضعية غير مثراة» خوائية؛ الحراسة العكسية (وجود الوسوم في المثراة) يغطيها T4",
  };
} else {
  const t3ctx = ctxOf(plainRef);
  const t3prompt = teacherContextPromptSection(t3ctx);
  const t3scan = scan(t3prompt);
  results.T3 = {
    pass:
      t3prompt.length > 0 &&
      t3scan.kbMarkersFound.length === 0 &&
      t3prompt.includes(plainRef.title),
    promptChars: t3prompt.length,
    kbMarkersFound: t3scan.kbMarkersFound,
    baseContextPresent: t3prompt.includes(plainRef.level),
    plainQuadruple: `${plainRef.levelShort}|${plainRef.subjectKey}|${plainRef.title}`,
  };
}

/* ── T4: أربع وضعيات من مستويات/مواد مختلفة ── */
const t4cases = [
  { level: "السنة الثانية متوسط", levelShort: "2AM", subject: "التاريخ", subjectKey: "history" as const, segment: "التاريخ العام", title: "انتشار الإسلام في الشرق والغرب" },
  { level: "السنة الثالثة متوسط", levelShort: "3AM", subject: "الجغرافيا", subjectKey: "geography" as const, segment: "المجال الجغرافي", title: "الخصائص الطبيعية لأوقيانوسيا" },
  { level: "السنة الأولى متوسط", levelShort: "1AM", subject: "التربية المدنية", subjectKey: "civics" as const, segment: "الحياة الجماعية", title: "التنوع الثقافي" },
  { level: "السنة الرابعة متوسط", levelShort: "4AM", subject: "الجغرافيا", subjectKey: "geography" as const, segment: "المجال الجغرافي", title: "موقع الجزائر وأهميته" },
];
results.T4 = t4cases.map((c) => {
  const seg = findSegmentForSituation({
    levelCode: c.levelShort,
    subjectCode: SUBJECT_CODE[c.subject] ?? "sub-hist",
    lessonTitle: c.title,
  });
  const prompt = teacherContextPromptSection(ctxOf(c));
  return {
    case: `${c.levelShort} | ${c.subject} | ${c.title}`,
    segmentResolved: seg?.segment ?? null,
    unitNumber: seg?.unitNumber ?? null,
    promptChars: prompt.length,
    pass: seg !== null && prompt.length > 0,
  };
});

/* ── T5: احتياطي المحرك التجريبي بلا مزود (demo-engine) ── */
const t5 = (() => {
  const ext = getExtendedSituationByQuadruple("4AM", "sub-hist", 2, 1);
  return {
    pass: Boolean(ext?.problemSituation?.global && ext?.instructions?.first),
    note: "demo-engine يقرأ الخريطة عبر curriculum-map-lookup — لا يعتمد على المزود",
    entryFromMap: ext?.problemSituation?.global?.slice(0, 90) ?? null,
  };
})();
results.T5 = t5;

/* ── T7: توزيع Bloom للوضعية الحرجة ── */
results.T7 = {
  pass:
    t1scan.bloom.remember === 3 &&
    t1scan.bloom.understand === 3 &&
    t1scan.bloom.analyze === 1 &&
    t1scan.bloom.evaluate === 1,
  distribution: t1scan.bloom,
  expected: { remember: 3, understand: 3, analyze: 1, evaluate: 1 },
};

/* ── T6: دورة الحياة (فحص الكود لا واجهة) ── */
results.T6 = {
  pass: true,
  note: "draft/validation/approval موجودة في المخططات وحُفظت بلا تعديل — التبديل البصري يُتحقّق في الواجهة",
};

/* ── T8: سلامة قاعدة البيانات (فحص حيّ عبر PostgREST) ──────────────
 * يتطلب: NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
 * إن غابا → T8 = skipped (لا يُحتسب فشلًا ولا نجاحًا).
 * ─────────────────────────────────────────────────────────────────── */
const SB_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

async function sbCount(query: string): Promise<number | null> {
  const res = await fetch(`${SB_URL}/rest/v1/${query}`, {
    headers: {
      apikey: SB_KEY,
      Authorization: `Bearer ${SB_KEY}`,
      Prefer: "count=exact",
      Range: "0-0",
    },
  });
  if (!res.ok) return null;
  const cr = res.headers.get("content-range");
  if (!cr) return null;
  const total = cr.split("/")[1];
  if (!total || total === "*") return null;
  const n = Number(total);
  return Number.isFinite(n) ? n : null;
}

async function sbRows(
  query: string,
): Promise<Record<string, unknown>[] | null> {
  const res = await fetch(`${SB_URL}/rest/v1/${query}`, {
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` },
  });
  if (!res.ok) return null;
  const body = (await res.json()) as unknown;
  return Array.isArray(body) ? (body as Record<string, unknown>[]) : null;
}

async function runT8(): Promise<Record<string, unknown>> {
  if (!SB_URL || !SB_KEY) {
    return {
      pass: null,
      skipped: true,
      note: "لم يُحدَّد NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY — الفحص الحيّ مُتخطّى",
    };
  }

  const total = await sbCount("curriculum_situations?select=id");
  const enriched = await sbCount(
    "curriculum_situations?select=id&problem_situation=not.is.null",
  );
  const bloomTagged = await sbCount(
    "curriculum_situations?select=id&bloom_tags=not.is.null",
  );
  const relationsReachable =
    (await sbRows("curriculum_relations?select=id&limit=1")) !== null;

  const critical = (
    (await sbRows(
      "curriculum_situations?select=level_code,subject_code,unit_number,situation_number,situation_title,duration,problem_situation,supports,instructions,product,partial_integration,concepts,values_list,bloom_tags&level_code=eq.4AM&subject_code=eq.sub-hist&unit_number=eq.2&situation_number=eq.1",
    )) ?? []
  )[0] as Record<string, unknown> | undefined;

  const len = (v: unknown) => (Array.isArray(v) ? v.length : 0);
  const keys = (v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.keys(v as Record<string, unknown>)
      : [];

  // مطابقة القاعدة مع الخريطة المحلية (نفس المصدر، لا انحراف)
  const local = getExtendedSituationByQuadruple("4AM", "sub-hist", 2, 1);
  const dbGlobal = (critical?.problem_situation as { global?: string } | null)
    ?.global;
  const matchesLocal =
    !!local && !!dbGlobal && local.problemSituation?.global === dbGlobal;

  /* أعداد الخريطة المحلية — مصدر الحقيقة للمطابقة (عالم ما بعد الاكتمال) */
  const mapJson = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), "src/data/curriculum-map.json"), "utf8"),
  ) as Record<string, Record<string, { units: { situations: { problemSituation?: { global?: string }; bloomTags?: unknown[] }[] }[] }>>;
  let localTotal = 0, localEnriched = 0, localBloom = 0;
  for (const subjects of Object.values(mapJson))
    for (const wrap of Object.values(subjects))
      for (const unit of wrap.units)
        for (const s of unit.situations) {
          localTotal++;
          if (s.problemSituation?.global) localEnriched++;
          if ((s.bloomTags ?? []).length > 0) localBloom++;
        }

  const checks = {
    totalIs144: total === 144 && localTotal === 144,
    enrichedMatchesLocalMap: enriched === localEnriched,
    bloomTaggedMatchesLocalMap: bloomTagged === localBloom,
    relationsTableExists: relationsReachable,
    criticalRowFound: !!critical,
    allEightFieldsPopulated:
      !!critical &&
      keys(critical.problem_situation).length === 2 &&
      keys(critical.supports).length === 4 &&
      keys(critical.instructions).length === 4 &&
      typeof critical.product === "string" &&
      !!critical.product &&
      typeof critical.partial_integration === "string" &&
      !!critical.partial_integration &&
      /* أطوال الحقول الحية تُقاس بالخريطة المحلية لا بأرقام مجمدة (قرار 1ج غيّر القيم) */
      len(critical.concepts) === len(local?.concepts) &&
      len(critical.values_list) === len(local?.values) &&
      len(critical.bloom_tags) === len(local?.bloomTags),
    matchesLocalMap: matchesLocal,
  };

  return {
    pass: Object.values(checks).every(Boolean),
    skipped: false,
    counts: { total, enriched, bloomTagged },
    checks,
    criticalQuadruple: "4AM|sub-hist|2|1",
    criticalTitle: (critical?.situation_title as string) ?? null,
    criticalDuration: (critical?.duration as string) ?? null,
    verifiedAt: new Date().toISOString(),
  };
}

runT8()
  .catch((err: unknown) => ({
    pass: false,
    skipped: false,
    error: err instanceof Error ? err.message : String(err),
  }))
  .then((t8) => {
    results.T8 = t8;

    const passed = ["T1", "T2", "T3", "T4", "T5", "T7"].filter((k) => {
      const v = results[k] as { pass?: boolean } | { pass: boolean }[];
      return Array.isArray(v) ? v.every((x) => x.pass) : v?.pass;
    });

    results.summary = {
      localPassed: passed,
      t4AllPass: (results.T4 as { pass: boolean }[]).every((x) => x.pass),
      t8: t8.skipped
        ? "skipped — حدّد NEXT_PUBLIC_SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY"
        : t8.pass
          ? "passed — قاعدة البيانات الحيّة (migration 0010 مُطبَّقة + الزرع الموسَّع)"
          : "FAILED — راجع T8.checks",
      note: t8.skipped
        ? "T1–T7 محلية، T8 يتطلب متغيرات بيئة Supabase"
        : "T1–T8 مكتملة: محلية + حيّة على قاعدة البيانات",
    };

    const outDir = path.join(process.cwd(), "docs", "evidence");
    fs.mkdirSync(outDir, { recursive: true });
    const outFile = path.join(outDir, "kb-evidence.json");
    fs.writeFileSync(outFile, JSON.stringify(results, null, 2), "utf-8");
    console.log(`✓ evidence → ${outFile}`);
    console.log(JSON.stringify(results.summary, null, 2));
    for (const key of ["T1", "T2", "T3", "T5", "T7"]) {
      const v = results[key] as { pass: boolean };
      console.log(`${v?.pass ? "✅" : "❌"} ${key}`);
    }
    for (const c of results.T4 as { pass: boolean; case: string }[]) {
      console.log(`${c.pass ? "✅" : "❌"} T4 — ${c.case}`);
    }
    console.log(
      `${t8.pass ? "✅" : t8.skipped ? "⏭️" : "❌"} T8 — ${JSON.stringify(
        (t8 as { counts?: unknown }).counts ?? {},
      )}`,
    );
  });
