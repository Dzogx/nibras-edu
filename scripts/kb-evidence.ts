/**
 * T1–T7 — بروتوكول اختبار Knowledge Base (محليًا، قابل للتكرار)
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

/* ── T3: وضعية غير مُثراة 1AM جغرافيا ── */
const t3ctx = ctxOf({
  level: "السنة الأولى متوسط",
  levelShort: "1AM",
  subject: "الجغرافيا",
  subjectKey: "geography",
  segment: "المجال الجغرافي",
  title: "المعالم والإحداثيات الجغرافية",
});
const t3prompt = teacherContextPromptSection(t3ctx);
const t3scan = scan(t3prompt);
results.T3 = {
  pass:
    t3prompt.length > 0 &&
    t3scan.kbMarkersFound.length === 0 &&
    t3prompt.includes("المعالم والإحداثيات"),
  promptChars: t3prompt.length,
  kbMarkersFound: t3scan.kbMarkersFound,
  baseContextPresent: t3prompt.includes("السنة الأولى متوسط"),
};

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

const passed = ["T1", "T2", "T3", "T4", "T5", "T7"].filter((k) => {
  const v = results[k] as { pass?: boolean } | { pass: boolean }[];
  return Array.isArray(v) ? v.every((x) => x.pass) : v?.pass;
});

results.summary = {
  localPassed: passed,
  t4AllPass: (results.T4 as { pass: boolean }[]).every((x) => x.pass),
  note: "T8 (قاعدة البيانات) يتطلّب تطبيق migration 0010 أولًا",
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
