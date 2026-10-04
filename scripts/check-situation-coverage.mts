/* تغطية شاملة (نفس منطق unitsFor في المعالج): كل مقاطع القاعدة × محلّ الوضعيات */
import { getSituations, SITUATIONS } from "../src/data/situations";
import { readFileSync } from "node:fs";

const cur = JSON.parse(readFileSync("/tmp/cur.json", "utf8")).curriculum;
const LEVEL_CODE: Record<string, string> = {
  "السنة الأولى متوسط": "1AM", "السنة الثانية متوسط": "2AM",
  "السنة الثالثة متوسط": "3AM", "السنة الرابعة متوسط": "4AM",
};
const SUBJ_CODE: Record<string, string> = { التاريخ: "sub-hist", الجغرافيا: "sub-geo", "التربية المدنية": "sub-civ" };

let zeros = 0, total = 0;
const missingSegments: string[] = [];
for (const sys of cur.systems ?? []) {
  const levelById = new Map<string, string>();
  for (const c of sys.cycles ?? []) for (const l of c.levels ?? []) levelById.set(l.id, l.name);
  const subjById = new Map<string, string>();
  for (const s of sys.subjects ?? []) subjById.set(s.id, s.name);
  for (const u of cur.units ?? []) {
    if (u.isDemo) continue;
    const levelName = levelById.get(u.levelId) ?? "";
    const subjName = subjById.get(u.subjectId) ?? "";
    const lc = LEVEL_CODE[levelName];
    const sc = SUBJ_CODE[subjName];
    if (!lc || !sc) continue;
    total++;
    const n = getSituations(lc, sc, u.title).length;
    if (n === 0) { zeros++; console.log(`صفر: ${lc} ${subjName} ← «${u.title}»`); }
  }
  for (const [lc, subjects] of Object.entries(SITUATIONS)) {
    for (const [sc, segs] of Object.entries(subjects)) {
      const dbTitles = (cur.units ?? [])
        .filter((u: { isDemo?: boolean; levelId: string; subjectId: string }) => !u.isDemo && LEVEL_CODE[levelById.get(u.levelId) ?? ""] === lc && SUBJ_CODE[subjById.get(u.subjectId) ?? ""] === sc)
        .map((u: { title: string }) => u.title);
      for (const seg of Object.keys(segs)) {
        if (!dbTitles.some((t: string) => t.includes(seg) || seg.includes(t))) missingSegments.push(`${lc} ${sc} ← «${seg}»`);
      }
    }
  }
}
console.log(`مقاطع مفحوصة: ${total} | تعيد صفرًا: ${zeros}`);
console.log(`مقاطع رسمية غير قابلة للاختيار من القائمة: ${missingSegments.length}`);
for (const m of missingSegments) console.log("  ", m);
