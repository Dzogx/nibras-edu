/* ============================================================
 * مراجعة 3 ساعات — المحور البيداغوجي: فحص عينات حية مولّدة
 * ضد الخريطة الرسمية 144 وقواعد المنتج (PR-8، بلوم، النقاط)
 * الاستعمال: npx tsx scripts/review-pedagogy-sample.mts
 * ============================================================ */
import { writeFileSync } from "node:fs";
import { SITUATIONS } from "../src/data/situations";
import { compareBloom } from "../src/services/bloom-validator";

const BASE = "https://nibras-edu.vercel.app";
const LEVEL_IDS: Record<string, string> = {
  "السنة الأولى متوسط": "1AM",
  "السنة الثانية متوسط": "2AM",
  "السنة الثالثة متوسط": "3AM",
  "السنة الرابعة متوسط": "4AM",
};
const SUBJ_IDS: Record<string, string> = {
  "التاريخ": "sub-hist",
  "الجغرافيا": "sub-geo",
  "التربية المدنية": "sub-civ",
};

const login = await fetch(`${BASE}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "preview.sandbox@nibras-edu.dz", password: "Nibras!Preview-2026-Xk9" }),
});
const cookie = (login.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
const H = { cookie };

const lessons = ((await (await fetch(`${BASE}/api/lessons`, { headers: H })).json()).lessons ?? []) as {
  id: string; title: string; meta: Record<string, unknown> | null;
}[];

/* عينات: درس لكل مادة قدر الإمكان — القائمة خفيفة بلا meta، فالتفاصيل تُجلب */
const seen = new Set<string>();
const sample: { id: string; title: string; meta: Record<string, unknown> | null }[] = [];
let fallback: { id: string; title: string; meta: Record<string, unknown> | null } | null = null;
for (const l of lessons) {
  const det = await (await fetch(`${BASE}/api/lessons/${l.id}`, { headers: H })).json();
  const meta = (det.lesson?.meta ?? det.meta ?? null) as Record<string, unknown> | null;
  const subj = String(meta?.subject ?? "");
  if (!subj) continue;
  const hasAssessment = ((det.resources ?? []) as { type: string }[]).some((r) => r.type === "assessment");
  if (seen.has(subj)) continue;
  if (!hasAssessment && !fallback) {
    fallback = { id: l.id, title: l.title, meta };
    continue;
  }
  if (!hasAssessment) continue;
  seen.add(subj);
  sample.push({ id: l.id, title: l.title, meta });
  if (sample.length >= 4) break;
}
if (sample.length === 0 && fallback) sample.push(fallback);

const report: Record<string, unknown>[] = [];
for (const l of sample) {
  const det = await (await fetch(`${BASE}/api/lessons/${l.id}`, { headers: H })).json();
  const resources = (det.resources ?? []) as { type: string; content: Record<string, any> | null; id: string }[];
  const lp = resources.find((r) => r.type === "lesson_plan")?.content ?? null;
  const as = resources.find((r) => r.type === "assessment")?.content ?? null;
  const row: Record<string, unknown> = { lesson: l.title, level: l.meta?.level, subject: l.meta?.subject, unit: l.meta?.unit };

  /* 1) العنوان = وضعية رسمية في الخريطة (فهرس العناوين لكل مستوى+مادة، وتقرير المقطع المطابق) */
  const lv = LEVEL_IDS[String(l.meta?.level ?? "")] ?? "";
  const sb = SUBJ_IDS[String(l.meta?.subject ?? "")] ?? "";
  const un = String(l.meta?.unit ?? "");
  const S = SITUATIONS as Record<string, Record<string, Record<string, { title: string }[]>>>;
  const wanted = String(l.meta?.title ?? l.title);
  let segHit = "";
  for (const [seg, list] of Object.entries(S[lv]?.[sb] ?? {})) {
    if (list.some((s) => s.title === wanted)) segHit = seg;
  }
  row.officialTitle = segHit !== "";
  row.officialSegment = segHit || null;
  row.unitKeyMatchesMap = segHit === "" ? null : segHit === un || un.includes(segHit) || segHit.includes(un.replace(/^المقطع\s*[^\s:]+\s*:\s*/, ""));

  /* 2) الأهداف: وجود + تطابق وسم بلوم مع فعل الصياغة (compareBloom) */
  const obj = lp?.objectives ?? { cognitive: [], skill: [], affective: [] };
  const allObj = [...(obj.cognitive ?? []), ...(obj.skill ?? []), ...(obj.affective ?? [])] as {
    text?: string; bloom?: string;
  }[];
  const mismatched: string[] = [];
  const verdicts = allObj.map((o) => {
    const text = String(o?.text ?? "");
    try {
      const v = compareBloom(String(o?.bloom ?? ""), text).verdict;
      if (v === "mismatch") mismatched.push(text.slice(0, 90));
      return v;
    } catch {
      return "error";
    }
  });
  const vc: Record<string, number> = {};
  for (const v of verdicts) vc[v] = (vc[v] ?? 0) + 1;
  row.objectivesCount = allObj.length;
  row.bloomVerdicts = vc;
  if (mismatched.length) row.bloomMismatched = mismatched;

  /* 3) المذكرة اليومية: سياق انطلاق + سير */
  const dm = lp?.dailyMemo ?? null;
  row.memoEntryLen = (dm?.entrySituation ?? "").length;
  row.memoKeys = dm ? Object.keys(dm).slice(0, 8) : [];

  /* 4) PR-8: لا تسريب «المفاهيم:» في التعريفات */
  const kt = (lp?.keyTerms ?? []) as { term: string; definition: string }[];
  row.keyTerms = kt.length;
  row.pr8Clean = kt.every((t) => !(t.definition || "").startsWith("المفاهيم:"));

  /* 5) التقويم: مجموع النقاط = النهاية العظمى */
  if (as) {
    const qs = (as.questions ?? []) as { points?: number }[];
    const sum = qs.reduce((a, q) => a + (Number(q.points) || 0), 0);
    row.assessmentQuestions = qs.length;
    row.pointsSum = sum;
    row.maxPoints = as.maxPoints ?? null;
    row.pointsMatch = as.maxPoints == null || sum === as.maxPoints;
  } else row.assessmentQuestions = 0;

  report.push(row);
}

console.table(report);
writeFileSync("docs/evidence/review-3h-pedagogy-sample.json", JSON.stringify(report, null, 2));
console.log("حُفظ: docs/evidence/review-3h-pedagogy-sample.json");
