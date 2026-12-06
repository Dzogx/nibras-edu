/**
 * EXECUTION 06.2 — اختبارات المهمة التطبيقية.
 * ★ الفحوص كلها نصّية على المحتوى الحقيقي: لا محتوى مختلق، والنتائج الرقمية
 * تُعاد حسابها هنا مستقلّةً عن الكود المُختبَر.
 */
import { describe, expect, it } from "vitest";
import { CURRICULUM_CONTENT } from "@/data/curriculum-content";
import { buildExamSourcePack } from "@/services/exam-source-pack";
import {
  buildStageTask,
  buildTimeRuleTask,
  corpusHas,
  packCorpus,
  stageDossierFromCorpus,
} from "@/services/integration-task";

const entries = (CURRICULUM_CONTENT as never as {
  level: string;
  subject: string;
  memoNum: number;
  fullText: string;
}[]).map((e) => ({ level: e.level, subject: e.subject, memoNum: e.memoNum, fullText: e.fullText }));

const histPack = buildExamSourcePack({
  level: "السنة الأولى متوسط",
  subject: "التاريخ",
  unit: "مقطع الوثائق التاريخية",
  title: "دراسة الآثار",
  sequence: "دراسة الآثار",
} as never);

const geoPack = buildExamSourcePack({
  level: "السنة الأولى متوسط",
  subject: "الجغرافيا",
  unit: "مقطع المجال الجغرافي",
  title: "المعالم والإحداثيات الجغرافية",
  sequence: "المعالم والإحداثيات الجغرافية",
} as never);

const stageDossier = stageDossierFromCorpus({
  entries,
  level: "1AM",
  keywords: ["الآثار", "الوثائق التاريخية"],
});

describe("تاريخ — مهمة تصنيف مخلّفات في مرحلتَي حياة الإنسان (06.3)", () => {
  it("المرحلتان بتسميتهما الواردة في المذكرة لا بترقيم عام", () => {
    expect(stageDossier).not.toBeNull();
    expect(stageDossier!.stages).toHaveLength(2);
    expect(stageDossier!.stages[0]!.name).toBe("مرحلة التنقل");
    expect(stageDossier!.stages[1]!.name).toBe("مرحلة الاستقرار");
    /* الاسمان مذكوران في مذكرة رقم 13 نفسها («المفاهيم الأساسية: مرحلة التنقل-مرحلة الاستقرار») */
    const memo13 = entries.find((e) => e.memoNum === 13 && e.subject === "تاريخ")!.fullText;
    expect(memo13).toContain("مرحلة التنقل");
    expect(memo13).toContain("مرحلة االستقرار");
  });

  it("امتداد كل مرحلة مبنيّ من المذكرة، والترميم المعلن لا يخفي رقمًا", () => {
    const spans = stageDossier!.stages.map((s) => s.span).join(" | ");
    expect(spans).toContain("ثمانية آلاف");
    expect(spans).toContain("3000");
    expect(spans).toContain("العصر");
    expect(spans).not.toMatch(/1111|3111/);
    /* الرقم التالف يُعلَن ولا يُنشر */
    expect(stageDossier!.repairs.join(" ")).toMatch(/3111/);
  });

  it("الأدلة المتداخلة تُستبعد: ما ورد في المرحلتين معًا ليس دليلًا مميِّزًا", () => {
    const all = stageDossier!.stages.flatMap((s) => s.items).join(" | ");
    /* «ممارسة الصيد» وردت في المرحلتين، و«اكتشاف النار» و«تطوير أدوات الصيد» كذلك ⇒ لا تُعرض أدلة */
    expect(all).not.toMatch(/ممارسة الصيد|اكتشاف النار|تطوير أدوات/);
    for (const st of stageDossier!.stages) expect(st.items.length).toBeGreaterThanOrEqual(2);
  });

  it("لا دليل يُصنَّف صنفين، ولا دليل مكرّر داخل المرحلة", () => {
    const keys = (t: string) =>
      t.replace(/[أإآا]/g, "").replace(/ى/g, "ي").replace(/ة/g, "ه").split(/\s+/).filter((w) => w.length > 2);
    const a = stageDossier!.stages[0]!.items;
    const b = stageDossier!.stages[1]!.items;
    for (const x of a) for (const y of b) {
      const shared = keys(x).filter((w) => keys(y).includes(w));
      expect(shared.length, `«${x}» و«${y}» متداخلان`).toBeLessThan(Math.ceil(keys(x).length * 0.6));
    }
    expect(stageDossier!.stages[0]!.items.length).toBeGreaterThanOrEqual(3);
    expect(stageDossier!.stages[1]!.items.length).toBeGreaterThanOrEqual(3);
    expect(stageDossier!.sourceNote).toContain("13");
  });

  it("كل دليل في المهمة موجود نصًّا في المذكرة (لا اختلاق)", () => {
    const task = buildStageTask({
      dossier: stageDossier!,
      lesson: "دراسة الآثار",
      segment: "الوثائق التاريخية",
      points: 4,
    });
    const corpus = packCorpus(histPack) + " " + entries.map((e) => e.fullText).join(" ");
    /* ★ هجاء OCR: «اآلثار»/«الأولى» ⇒ تُقارَن الكلمات بعد حذف الألف والهمزة */
    const sk = (t: string) => t.replace(/[أإآا]/g, "").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ");
    for (const e of task.dataTable!.rows) {
      const head = e[0]!.replace(/^[^)]*\)\s*/, "").replace("…", "").trim();
      const firstWord = sk(head.split(" ")[0]!);
      const secondWord = sk(head.split(" ")[1] ?? "");
      expect(sk(corpus), head).toContain(firstWord);
      if (secondWord) expect(sk(corpus), head).toContain(secondWord);
    }
  });

  it("الجدول مخلوط: الدليل والمرحلة لا يتطابقان في الترتيب", () => {
    const task = buildStageTask({
      dossier: stageDossier!,
      lesson: "دراسة الآثار",
      segment: "الوثائق التاريخية",
      points: 4,
    });
    const rows = task.dataTable!.rows;
    expect(rows.length).toBe(6);
    expect(rows.some((r) => r[1]!.startsWith("مرحلة التنقل"))).toBe(true);
    expect(rows.some((r) => r[1]!.startsWith("مرحلة الاستقرار"))).toBe(true);
    /* العمود الأول وحده ظاهر في ورقة التلميذ */
    expect(task.dataTable!.studentVisibleCols).toEqual([0]);
  });

  it("كل سند منسوب إلى مصدره المعلن", () => {
    const task = buildStageTask({
      dossier: stageDossier!,
      lesson: "دراسة الآثار",
      segment: "الوثائق التاريخية",
      points: 4,
    });
    for (const s of task.sources) expect(s.provenance, `السند ${s.label} بلا مصدر`).toContain("مذكرة");
  });

  it("الحلّ النموذجي إجابة تلميذ كاملة: تصنيف + دلالة + ترتيب + خلاصة", () => {
    const task = buildStageTask({
      dossier: stageDossier!,
      lesson: "دراسة الآثار",
      segment: "الوثائق التاريخية",
      points: 4,
    });
    expect(task.modelAnswer).toContain("•");
    expect(task.modelAnswer.match(/⇒/g)?.length).toBe(6);
    expect(task.modelAnswer).toContain("الترتيب الزمني");
    expect(task.modelAnswer).toContain("الخلاصة");
    /* لا يكرّر التعليمة ولا يسرد خطوات منهجية */
    expect(task.modelAnswer).not.toContain("الخطوات المنهجية");
  });

  it("السندات لها وظيفة معلنة، وسند التصنيف لا يعطي الجواب", () => {
    const task = buildStageTask({
      dossier: stageDossier!,
      lesson: "دراسة الآثار",
      segment: "الوثائق التاريخية",
      points: 4,
    });
    expect(task.sources).toHaveLength(2);
    for (const s of task.sources) {
      expect(s.relevance?.length ?? 0).toBeGreaterThan(10);
      expect(s.role).toBeTruthy();
    }
    /* السند 1 يحمل الأدلة فقط، ولا يحمل تسمية المرحلة */
    expect(task.sources[0]!.text).not.toContain("المرحلة الأولى");
    expect(task.sources[0]!.text).not.toContain("المرحلة الثانية");
  });

  it("السلم: مجموعه = العلامة، والفهم لا يأخذ نقطة الأداء، والدرجات لا تتكرّر", () => {
    const task = buildStageTask({
      dossier: stageDossier!,
      lesson: "دراسة الآثار",
      segment: "الوثائق التاريخية",
      points: 4,
    });
    const sum = task.rubric.reduce((a, r) => a + r.points, 0);
    expect(Math.round(sum * 10) / 10).toBe(4);
    /* ★ توزيع 06.3: الفهم 1 والأداء 1.5 ⇒ الأولوية للإنجاز وتوظيف الموارد؛ الإتقان مستقل عن صحة الإجابة */
    const [fit, tool, harmony, craft] = task.rubric;
    expect(fit!.points).toBe(1);
    expect(tool!.points).toBe(1.5);
    expect(harmony!.points).toBe(0.5);
    expect(craft!.points).toBe(1);
    for (const r of task.rubric) {
      expect(r.levels?.length ?? 0).toBeGreaterThanOrEqual(2);
      expect(r.indicator.length).toBeGreaterThan(15);
      /* الدرجات تنازلية ولا تتجاوز نقطة المؤشر */
      const pts = r.levels!.map((l) => l.points);
      expect(pts[0]).toBe(r.points);
      expect(pts).toEqual([...pts].sort((x, y) => y - x));
      /* درجات الأداء بدائل لا تُجمع: أعلاها = نقطة المؤشر، والجزئية أقلّ منها */
      expect(pts[0]).toBe(r.points);
      expect(pts.slice(1).every((x) => x < r.points)).toBe(true);
    }
    /* لا يعيد الإتقان احتساب الجدول/الحساب المقيسَين في مؤشر آخر */
    expect(craft!.levels!.map((l) => l.criterion).join(" ")).not.toMatch(/جدول|حساب|تصنيف/);
  });
});

describe("جغرافيا — مهمة حساب زمني من خطوط الطول (06.3)", () => {
  const geoMemos = entries
    .filter((e) => e.level === "1AM" && /جغرافيا/.test(e.subject))
    .map((e) => ({ memoNum: e.memoNum, fullText: e.fullText, subject: e.subject }));
  const task = buildTimeRuleTask({
    pack: geoPack,
    lesson: "المعالم والإحداثيات الجغرافية",
    segment: "المجال الجغرافي",
    points: 4,
    memos: geoMemos,
  })!;

  it("الاتجاه مصرَّح به ومصدره معلن (من المقطع أو مذكرته)", () => {
    expect(task).not.toBeNull();
    const all = task.sources.map((s) => s.text).join(" ");
    expect(all).toMatch(/شرقًا/);
    expect(all).toMatch(/غربًا/);
    expect(task.sources.some((s) => s.provenance)).toBe(true);
    expect(task.instruction).toMatch(/شرقًا/);
    expect(task.instruction).toMatch(/غربًا/);
  });

  it("توقيت محلي نظري يُعلن، وخطّ التاريخ لا يُغفل", () => {
    expect(task.context).toMatch(/توقيت محلي نظري/);
    expect(task.modelAnswer).toMatch(/خطّ التاريخ الدولي/);
  });

  it("النتيجتان المحسوبتان شرقًا وغربًا في الجدول والحلّ", () => {
    const rows = task.dataTable!.rows;
    expect(rows).toHaveLength(4);
    expect(rows[2]![3]).toBe("00:00 من اليوم التالي");
    expect(rows[3]![3]).toBe("00:00");
    expect(task.modelAnswer).toContain("00:00 من اليوم التالي");
    expect(task.modelAnswer).toContain("00:00");
  });

  it("القاعدة والعدد من المقطع", () => {
    expect(task).not.toBeNull();
    expect(corpusHas(geoPack, "15")).toBe(true);
    expect(task.sources[0]!.text).toContain("360");
    expect(task.sources[0]!.text).toContain("غرينتش");
  });

  it("النتائج محسوبة صحيحة (يُعاد حسابها هنا)", () => {
    expect(Math.round(360 / 15)).toBe(24);
    expect(Math.round(180 / 15)).toBe(12);
    expect(task.modelAnswer).toContain("24 ساعة");
    expect(task.modelAnswer).toContain("12 ساعة");
    expect(task.modelAnswer).toContain("00:00");
  });

  it("لا رقم مصطنع: كل عدد في السندين من المقطع أو محسوب منه", () => {
    const allowed = ["360", "180", "15", "12", "24", "0", "00:00", "12:00"];
    const text = task.sources.map((s) => s.text).join(" ") + " " + task.instruction;
    const tokens = text.match(/\d{1,3}:\d{2}|\d+/g) ?? [];
    for (const n of tokens) expect(allowed, `العدد ${n} ليس من المقطع`).toContain(n);
  });

  it("جدول الإجابة: المعطى والحساب ظاهران، والنتيجة في المفتاح", () => {
    const t = task.dataTable!;
    expect(t.studentVisibleCols).toEqual([0, 1, 2]);
    expect(t.rows.every((r) => r[3]!.length > 0)).toBe(true);
    expect(t.headers[3]).toBe("النتيجة");
  });

  it("السلم مجموعه = 4 ويذكر النتيجتين", () => {
    const sum = task.rubric.reduce((a, r) => a + r.points, 0);
    expect(Math.round(sum * 10) / 10).toBe(4);
    expect(task.rubricText).toContain("24");
  });
});
