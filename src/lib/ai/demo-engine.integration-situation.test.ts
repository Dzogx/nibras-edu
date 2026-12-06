/**
 * EXECUTION 06.2 — أصالة الوضعية الإدماجية: **مهمة تطبيقية واحدة لكل مادة**.
 *
 * تقيس هذه الاختبارات **ما يخرج فعلًا** من `assessmentDemo` (المسار الإنتاجي):
 *   • التاريخ: أدلة أثرية من نصّ المذكرة، يصنّفها التلميذ في مرحلتَي حياة
 *     الإنسان ويستخرج دلالتها — لا سند يعطي الجواب.
 *   • الجغرافيا: حساب فعليّ من قاعدة «كل 15° = ساعة» وخطوط الطول (360°/180°)؛
 *     00:00 نتيجة محسوبة لا معطى.
 *   • الحلّ النموذجي = إجابة تلميذ مكتملة (جدول مملوء + نتيجة), لا وصف خطوات.
 *   • الاتساق: السياق = المشكلة = السندات = التعليمة = الحل.
 *   • السلم بأربعة مؤشرات ودرجات أداء، ومجموعه = علامة السؤال بالضبط.
 *   • حين لا تتوفر مهمة تطبيقية صحيحة: يبقى مسار 06.1 البديل المعلَن، بلا اختلاق.
 */
import { describe, expect, it } from "vitest";
import { assessmentDemo } from "@/lib/ai/demo-engine";
import { buildExamSourcePack } from "@/services/exam-source-pack";
import type { Question } from "@/schemas/assessment";

type Opts = Parameters<typeof assessmentDemo>[0]["options"];

const opts: Opts = {
  kind: "exam",
  questionCount: 7,
  totalPoints: 20,
  durationMin: 90,
  difficulty: "medium",
  bloom: "understand",
  types: [],
};

function metaOf(level: string, subject: string, unit: string, title: string) {
  return {
    country: "الجزائر",
    cycle: "التعليم المتوسط",
    level,
    subject,
    unit,
    sequence: title,
    domain: "",
    title,
    semesterNumber: 1,
    durationMin: 90,
    learnerCount: 32,
    situationType: "integration" as const,
  };
}

const paperOf = (level: string, subject: string, unit: string, title: string) =>
  assessmentDemo({ meta: metaOf(level, subject, unit, title), options: opts } as never);

const integrationOf = (paper: ReturnType<typeof paperOf>, subject: string): Question => {
  const q = paper.questions.find((x) => x.type === "integration" && x.subject === subject);
  expect(q, `لا وضعية إدماجية في ${subject}`).toBeTruthy();
  return q!;
};

const modeOf = (q: Question): string =>
  (q.meta as { integrationMode?: string } | undefined)?.integrationMode ?? "";

type Level = { label: string; criterion: string; points: number };
type Row = { rubric: string; indicator: string; points: number; levels?: Level[] };

const CASES = [
  { subject: "التاريخ", unit: "مقطع الوثائق التاريخية", title: "دراسة الآثار" },
  { subject: "الجغرافيا", unit: "مقطع المجال الجغرافي", title: "المعالم والإحداثيات الجغرافية" },
] as const;

for (const c of CASES) {
  describe(`مهمة إدماجية ${c.subject} — «${c.title}» (06.2)`, () => {
    const paper = paperOf("السنة الأولى متوسط", "التاريخ والجغرافيا", c.unit, c.title);
    const q = integrationOf(paper, c.subject);
    const rubric = (q.answerRubric ?? []) as Row[];
    const sources = q.sources ?? [];
    it("المقطع يسمح بمهمة تطبيقية (لا بديل معلَن)", () => {
      expect(modeOf(q)).toBe("applied");
      expect(q.points).toBe(4);
    });

    it("كل سند له دور ووظيفة معلنة، ولا سند يعطي الإجابة", () => {
      expect(sources).toHaveLength(2);
      for (const s of sources) {
        expect(s.relevance, `السند ${s.label} بلا وظيفة`).toBeTruthy();
        expect(s.role).toBeTruthy();
      }
      /* سند المعطيات لا يحمل نتيجة الحلّ */
      expect(sources[0]!.text).not.toMatch(/المرحلة الأولى|المرحلة الثانية|24 ساعة|00:00/);
    });

    it("التعليمة إجرائية بثلاثة مطالب، والسياق يعلن مصدر المهمة", () => {
      expect(((q.instruction ?? "").match(/\([١٢٣]\)/g) ?? []).length).toBe(3);
      expect(q.context).toMatch(/مقطع/);
      expect(q.context).toMatch(/مذكرة|مكتسبات/);
      /* المهمة نفسها ليست «اشرح» أو «عرّف» */
      expect(q.instruction).not.toMatch(/^اشرح|^عرّف/);
    });

    it("الحلّ النموذجي إجابة تلميذ مكتملة لا وصف خطوات", () => {
      const answer = q.answer ?? "";
      expect(answer).toMatch(/إجابة التلميذ النموذجية/);
      expect(answer).not.toMatch(/^المشكلة:|^الخطوات:/m);
      expect(answer).not.toMatch(/المقدمة:|الخاتمة:|شبكة التقويم|عناصر الإجابة المتوقعة/);
      /* يبدأ من النتيجة، لا من سرد المطلوب */
      expect((answer.match(/•/g) ?? []).length).toBeGreaterThanOrEqual(3);
    });

    it("الجدول: معطيات ظاهرة أمام التلميذ، والنتائج في المفتاح", () => {
      const table = q.answerTable;
      expect(table, "لا جدول في مهمة تطبيقية").toBeTruthy();
      expect(table!.rows.length).toBeGreaterThanOrEqual(2);
      expect(table!.studentVisibleCols?.length).toBeGreaterThanOrEqual(1);
      /* العمود الأخير (النتيجة) محجوب عن التلميذ */
      const lastCol = table!.headers.length - 1;
      expect(table!.studentVisibleCols).not.toContain(lastCol);
      expect(table!.rows.every((r) => (r[lastCol] ?? "").length > 0)).toBe(true);
      /* الحلّ النموذجي والجدول متطابقان في النتيجة */
      expect(q.answer).toContain(table!.rows[0]![lastCol]!);
    });

    it("السلم: الفهم لا يساوي الأداء وزنًا، والدرجات تنازلية ولا تتكرّر", () => {
      const [fit, tool, , craft] = rubric;
      expect(fit!.points, "الفهم يأخذ أكثر من الأداء").toBeLessThan(tool!.points);
      for (const r of rubric) {
        const pts = (r.levels ?? []).map((l) => l.points);
        expect(pts[0], `أعلى درجة في «${r.rubric}» لا تساوي نقطته`).toBe(r.points);
        expect(pts).toEqual([...pts].sort((x, y) => y - x));
      }
      /* الإتقان لا يعيد احتساب ما قيس في مؤشر الأداء */
      expect(craft!.levels!.map((l) => l.criterion).join(" ")).not.toMatch(/جدول|حساب/);
    });

    it("السلم يقيس المعالجة بأربعة مؤشرات ودرجات أداء، ومجموعه = النقاط", () => {
      expect(rubric.length).toBe(4);
      const all = rubric.map((r) => `${r.rubric} :: ${r.indicator}`).join(" \n ");
      expect(all).toMatch(/فهم المهمة/);
      expect(all).toMatch(/استعمال أدوات المادة/);
      expect(all).toMatch(/ترابط الحل ووجاهة الاستنتاج/);
      expect(all).toMatch(/سلامة التعبير والتنظيم/);
      const sum = rubric.reduce((a, r) => a + r.points, 0);
      expect(Math.round(sum * 100) / 100).toBe(q.points);
      for (const r of rubric) {
        expect(r.levels?.length, `المؤشر «${r.rubric}» بلا درجات أداء`).toBeGreaterThanOrEqual(2);
        /* ★ درجات الأداء بدائل لا تُجمع (كان الاختبار يجمعها فيفشل مع النموذج الصحيح) */
        expect(r.levels![0]!.points, `أعلى درجة في «${r.rubric}»`).toBe(r.points);
        expect(r.levels!.every((l) => l.points <= r.points)).toBe(true);
        /* مستوى «كاملة» يصف فعلًا يقوم به التلميذ لا صفة عامة */
        expect(r.levels![0]!.criterion.length).toBeGreaterThan(12);
        expect(r.levels!.map((l) => l.criterion).join(" ")).not.toMatch(/أداءً تامًّا/);
      }
      /* السلم المطبوع في النصّ لا يضاعف الأرقام */
      const printed = [...(q.answer ?? "").matchAll(/(\d+(?:[.,]\d+)?)\s*ن(?![^\s])/g)].map((m) =>
        Number(m[1]!.replace(",", ".")),
      );
      expect(Math.round(printed.reduce((a, b) => a + b, 0) * 100) / 100).toBe(q.points);
    });

    it("المجموع العام للورقة لا يتغيّر", () => {
      expect(paper.questions.reduce((a, x) => a + x.points, 0)).toBe(20);
      expect(paper.questions).toHaveLength(8);
    });

    it("استنتاجات المهمة ليست إنشائية: كل نتيجة مسنَدة إلى سند", () => {
      const answer = q.answer ?? "";
      const pack = buildExamSourcePack({
        level: "السنة الأولى متوسط",
        subject: c.subject,
        unit: c.unit.replace(/^مقطع\s*/, ""),
        title: c.title,
        sequence: c.title,
      });
      const packText = [
        ...(pack.learningElements ?? []),
        ...(pack.instructions ?? []).map((i) => `${i.text} ${i.knowledge ?? ""}`),
      ].join(" ");
      if (c.subject === "الجغرافيا") {
        expect(packText).toContain("15");
        expect(answer).toContain("24");
        expect(answer).toContain("12");
      } else {
        /* الأدلة المذكورة في الحلّ موجودة في السند 1 نفسه */
        for (const s of sources.slice(0, 1)) {
          const items = s.text.split("·").map((x) => x.replace(/^[^)]*\)\s*/, "").trim());
          const cited = items.filter((x) => x.length > 4).slice(0, 3);
          for (const item of cited) expect(answer).toContain(item.split(" ")[0]!);
        }
      }
    });
  });
}

/* ═══ حين لا تتوفر مهمة تطبيقية: البديل المعلَن بلا اختلاق ═══ */
describe("06.2 — لا مهمة مزعومة بلا تنفيذ", () => {
  it("حزمة لا تحمل أدلة ولا قاعدة حساب ⇒ لا وضعية تطبيقية مصطنعة", () => {
    const paper = paperOf("السنة الرابعة متوسط", "التاريخ والجغرافيا", "مقطع التاريخ العام", "الحضارات القديمة");
    const integ = paper.questions.filter((x) => x.type === "integration");
    expect(integ.length).toBeGreaterThan(0);
    for (const q of integ) {
      if (modeOf(q) === "applied") {
        /* إن وُجدت مهمة تطبيقية فبجدول وسندين ووظائف */
        expect(q.answerTable, `مهمة تطبيقية بلا جدول في ${q.subject}`).toBeTruthy();
        expect(q.sources).toHaveLength(2);
        for (const s of q.sources ?? []) expect(s.relevance).toBeTruthy();
      } else {
        /* البديل لا يوهم بمشكلة: بلا «الخطوات» ولا سند مشكلة زائف */
        expect((q.answerRubric ?? []).reduce((a, r) => a + r.points, 0)).toBe(q.points);
        expect(q.answer).not.toMatch(/^الخطوات:/m);
      }
    }
  });

  it("لا يُفرض سند مشكلة إذا لم يعرف المقطع فعلًا إجرائيًّا", () => {
    const paper = paperOf("السنة الرابعة متوسط", "الجغرافيا", "مقطع السكان", "السكان والموارد البشرية");
    const q = paper.questions.find((x) => x.type === "integration");
    if (!q) return;
    const first = (q.sources ?? [])[0];
    if (first?.role === "problem") {
      const carriesAction =
        /استخرج|استنتج|صنف|صنّف|فسر|فسّر|قارن|علل|علّل|بين|بيّن|وضح|وضّح|حلل|اثبت|أثبت|اقترح|خطط|وظف|وظّف/.test(
          first.text,
        );
      expect(carriesAction || modeOf(q) === "alternative", "سند 1 يعد بمشكلة بلا فعل إجرائي").toBe(true);
    }
  });
});
