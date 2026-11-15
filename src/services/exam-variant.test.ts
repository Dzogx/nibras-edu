import { describe, expect, it } from "vitest";
import { generateDemoEvaluation } from "@/lib/ai/demo-engine";
import { VERIFIED_FACTS } from "@/data/verified-facts";
import { buildExamBackupVariant, factName, isBackupVariant } from "./exam-variant";
import type { AssessmentContent } from "@/schemas/assessment";

function paper(): AssessmentContent {
  return generateDemoEvaluation({
    subject: "التاريخ والجغرافيا",
    level: "السنة الرابعة متوسط",
    theme: "التقويم التحصيلي الثاني",
    period: "الفصل الثالث",
    questionCount: 6,
    durationMinutes: 90,
    sourceDocument: "التقويم التحصيلي الثاني في مادة: التاريخ والجغرافيا",
  });
}

describe("النسخة الاحتياطية (ب) — ورقة أ/ب", () => {
  const a = paper();
  const b = buildExamBackupVariant(a, { seed: "doc-1", backupOf: "doc-1" });

  it("متكافئة تقويميًا: نفس العدد والنقاط والزمن", () => {
    expect(b.questions.length).toBe(a.questions.length);
    expect(b.totalPoints).toBe(a.totalPoints);
    expect(b.durationMin).toBe(a.durationMin);
    expect(b.questions.map((q) => q.points)).toEqual(a.questions.map((q) => q.points));
    expect(b.questions.map((q) => q.type)).toEqual(a.questions.map((q) => q.type));
  });

  it("عنوانها يحمل وسم النسخة ب مرة واحدة فقط (حتى بعد إعادة التوليد)", () => {
    expect(b.title).toMatch(/— نسخة احتياطية \(ب\)$/);
    const twice = buildExamBackupVariant(b, { seed: "doc-1" });
    expect(twice.title.match(/نسخة احتياطية/g)?.length).toBe(1);
    expect(isBackupVariant(twice)).toBe(true);
    expect(isBackupVariant(a)).toBe(false);
  });

  it("تختلف فعليًا في أسئلة الاسترجاع", () => {
    const recallA = a.questions.filter((q) => q.type !== "integration").map((q) => q.text);
    const recallB = b.questions.filter((q) => q.type !== "integration").map((q) => q.text);
    const changed = recallB.filter((t, i) => t !== recallA[i]).length;
    expect(changed).toBeGreaterThanOrEqual(2);
    expect(b.questions).not.toEqual(a.questions);
  });

  it("لا تختلق حقائق: كل قيمة في إجاباتها موجودة في بنك الحقائق أو جدول السكان", () => {
    const known = new Set(VERIFIED_FACTS.map((f) => f.value));
    const answerText = b.questions
      .filter((q) => q.type !== "integration")
      .map((q) => q.answer ?? "")
      .join(" ");
    const years = answerText.match(/\b(1[5-9]\d{2}|20[0-2]\d)\b/g) ?? [];
    expect(years.length).toBeGreaterThan(0);
    for (const y of years) {
      const ok = [...known].some((v) => v.includes(y)) || Number(y) >= 2016;
      expect(ok, `السنة ${y} ليست من بنك الحقائق`).toBe(true);
    }
  });

  it("مفتاح الجدول يطابق صفوفه بعد التدوير", () => {
    for (const q of b.questions) {
      const table = q.answerTable;
      if (!table || table.rows.length === 0) continue;
      const yearsStyle = table.rows.every((r) => /^\d{4}$/.test(String(r[0])));
      if (yearsStyle) {
        /* سلسلة سنوات: الإجابة تذكر طرفيها (أول سنة وآخرها) */
        expect(q.answer ?? "").toContain(String(table.rows[0]![0]));
        expect(q.answer ?? "").toContain(String(table.rows[table.rows.length - 1]![0]));
      } else {
        /* جدول أحداث: كل اسم صف له تاريخه في المفتاح */
        for (const row of table.rows) expect(q.answer ?? "").toContain(String(row[0]));
      }
    }
  });


  it("لا إجابتان متطابقتان داخل سؤال واحد (لا «1962 — 1962»)", () => {
    for (const q of b.questions) {
      if (q.type === "integration" || !q.answer) continue;
      const values = q.answer.replace(/\.\s*$/, "").split(/\s+—\s+/).map((v) => v.trim()).filter(Boolean);
      if (values.length < 2) continue;
      expect(new Set(values).size, `سؤال بإجابات مكررة: ${q.answer}`).toBe(values.length);
    }
  });

  it("حتمية: نفس البذرة ← نفس الورقة", () => {
    const again = buildExamBackupVariant(a, { seed: "doc-1" });
    expect(again.questions).toEqual(b.questions);
    expect(again.title).toBe(b.title);
  });

  it("أسماء الحقائق تُطبَّع بلا سنين ولا أقواس", () => {
    for (const f of VERIFIED_FACTS) {
      const name = factName(f.event);
      expect(name).not.toMatch(/\b(1[5-9]\d{2}|20[0-2]\d)\b/);
      expect(name.length).toBeGreaterThan(2);
    }
  });
});
