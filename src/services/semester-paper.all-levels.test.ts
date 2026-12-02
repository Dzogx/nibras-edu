import { describe, expect, it } from "vitest";
import { buildSemesterPaper, costOf, minutesFor, type SemesterPaper } from "@/services/semester-paper";
import { auditPaperQuality } from "@/services/exam-paper-quality";

/**
 * حزمة شاملة — «التعميم» بخمسة معايير على **كل تركيبة** لا على ورقة واحدة.
 *
 * سبب وجودها: كل عيب أصلحناه رُصد أولًا في 2م/مدنية ثم تبيّن أنه موجود في
 * مستويات أخرى (أسماء ضميرية في 4م و1م، إدماج بسند واحد في 1م، جدول خطوات
 * قُرئ سندًا في 4م). إصلاحٌ يُقاس على ورقة واحدة لا يُقاس. هذه الحزمة تقيس
 * 24 ورقة (4 مستويات × مادتين × 3 فصول) بـ:
 *   1) بناءٌ بلا حجب ومجموع 20 بالضبط.
 *   2) صفر عيب في مدقّق المعايير العشرين.
 *   3) سؤال وظيفي واحد على الأقل (تعريف) — لا مجرّد قوالب.
 *   4) لا اسم ضميري/إشاري مصطلحًا في أي نصّ أو خيار أو تعليمة.
 *   5) الإدماج بسندين، وإن تعذّر يُعلَن النقص في `notes`.
 */

const LEVELS = ["السنة الأولى متوسط", "السنة الثانية متوسط", "السنة الثالثة متوسط", "السنة الرابعة متوسط"];
const SUBJECTS = ["التاريخ والجغرافيا", "التربية المدنية"];

const papers: { tag: string; paper: SemesterPaper }[] = [];
for (const level of LEVELS) {
  for (const subject of SUBJECTS) {
    for (const semester of [1, 2, 3] as const) {
      const paper = buildSemesterPaper({ level, subject, semester });
      papers.push({ tag: `${level} · ${subject} · ف${semester}`, paper });
    }
  }
}

/* الأسماء الضميرية الفعلية التي تُطبع للتلميذ. الصيغة السابقة كانت تُسقط
   «أهميته» و«مراحله» و«طبيعته» و«دلالاتها» — وهي مطبوعة اليوم في 10
   مواضع داخل خيارات اختيار (قِيس بالمعاينة). */
const PRONOUNS =
  /«(?:أنواعها|أنواعه|خطواتها|خطواته|خطوات دراستها|خصائصها|خصائصه|عناصرها|عناصره|مكوناتها|أهميتها|أهميته|تعريفها|تعريفه|مظاهرها|أشكاله|أشكالها|مراحلها|مراحله|طبيعتها|طبيعته|دلالاتها|شروطها|موظفوها)»/;

describe("التعميم على المستويات كلها — 24 ورقة", () => {
  it("كلّها تُبنى بلا حجب ومجموعها 20", () => {
    for (const { tag, paper } of papers) {
      expect(paper.blocked ?? "", `${tag}: ${paper.blocked}`).toBe("");
      const sum = paper.questions.reduce((s, q) => s + (q.points ?? 0), 0);
      expect(sum, tag).toBe(20);
    }
  });

  it("لا عيب في مدقّق المعايير العشرين في أي ورقة", () => {
    for (const { tag, paper } of papers) {
      const subject = paper.subject;
      const level = paper.level;
      const audit = auditPaperQuality(paper as never, {
        level,
        subject,
        semesters: [paper.semester],
        mode: "with-context",
        expectStructuralRoles: true,
        expectScoringGrid: true,
        verbLevelFromText: true,
      });
      const failed = audit.checks.filter((c) => !c.pass && !/لا فحص|تُقيَّم آليًا|مراجعة بشرية/.test(c.note ?? ""));
      expect(failed.map((c) => `${c.ruleId}: ${c.note ?? ""}`), tag).toEqual([]);
    }
  });

  it("لكل ورقة سؤال وظيفي (تعريف) على الأقل", () => {
    const missing = papers.filter(({ paper }) => !paper.questions.some((q) => q.functional === "definition"));
    /* كان الاستثناء الوحيد: 4م/التاريخ والجغرافيا ف1 (مذكرات الوثائق بلا
       تعريف مكتوب). بعد إصلاح ترتيب الاختيار (التعريف قبل الجدول والتغطية)
       صارت الأوراق 24/24 تُفتتح بسؤال وظيفي — فالاختبار يثبّت الصواب لا
       الاستثناء. */
    expect(missing.map((m) => m.tag)).toEqual([]);
  });

  it("التغطية: كل ورقة تقيس أكثر من درس واحد في المقطع", () => {
    /* قبل الإصلاح: متوسط التغطية 36% — خمسة أسئلة عن درس واحد. المعيار:
       ألّا تقلّ ورقة عن نصف دروس مقطعها، وبمتوسط لا يقلّ عن 70%. */
    let sum = 0;
    const thin: string[] = [];
    for (const { tag, paper } of papers) {
      const lessons = new Set(paper.questions.map((q) => q.meta?.lessonTitle).filter(Boolean) as string[]);
      const used = new Set(paper.situationsUsed?.map((s) => s.title) ?? []);
      const ratio = used.size ? lessons.size / used.size : 1;
      sum += ratio;
      if (lessons.size < 2) thin.push(tag);
    }
    expect(thin).toEqual([]);
    expect(sum / papers.length).toBeGreaterThanOrEqual(0.7);
  });

  it("الزمن: ثلثا ساعة الاختبار تتّسع للجزء الأول", () => {
    /* سؤال اختيار 2د، نصّي 3د، جدول/تعليل 4د. الجزء الأول من ورقة 12ن في
       ساعة: 40د ميزانية، ولا يتجاوزها سؤال. */
    for (const { tag, paper } of papers) {
      const p1 = paper.questions.filter((q) => q.part === 1);
      const cost = p1.reduce((t, q) => t + costOf(q), 0);
      const block = p1.reduce((t, q) => t + q.points, 0);
      expect(cost, tag).toBeLessThanOrEqual(minutesFor(block || 12) + 10);
    }
  });

  it("الترويسة تصدق: مقطع كل سؤال مذكور في ترويسة الورقة", () => {
    /* العيب الذي كشفته المعاينة لا البوابة: الورقة المشتركة تُعلن مقطع مادة
       واحدة (الجغرافيا) وأسئلة التاريخ من مقطع آخر — 12 ورقة من 12. الطالب
       يقرأ ترويسةً لا تصف ورقته. المعيار: كل مقطع في الأسئلة حاضر في
       `paper.segment`، ومقطع كل سؤال يطابق مقطع درسه. */
    const wrong: string[] = [];
    for (const { tag, paper } of papers) {
      const declared = String(paper.segment ?? "");
      for (const q of paper.questions) {
        const seg = String(q.meta?.segment ?? "");
        if (!seg) continue;
        if (!declared.includes(seg)) wrong.push(`${tag}: «${seg}» غير مذكور في الترويسة`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("لا اسم ضميري مصطلحًا في نصّ أو خيار أو تعليمة", () => {
    for (const { tag, paper } of papers) {
      for (const q of paper.questions) {
        const surfaces = [q.text, q.instruction ?? "", ...(q.options ?? []).map((o) => o.text)];
        for (const surface of surfaces) {
          const m = PRONOUNS.exec(surface);
          if (!m) continue;
          /* المسموح: الاسم متبوعًا بمصدره («… من درس «…»») */
          const rest = surface.slice(m.index + m[0].length);
          const owned = /^\s*(?:و«[^»]+»\s*)?(?:،\s*)?من درس/.test(rest) || /من درس «/.test(surface);
          expect(owned, `${tag}: ${surface.slice(0, 80)}`).toBe(true);
        }
      }
    }
  });

  it("لا اسم ضميري ولا اقتباس متداخل في أي سطر مطبوع", () => {
    /* رصدهما الأستاذ بالعين لا البوابة: «ينتمي إلى «أهدافها»» و«… (وردت في
       درس «كذا»)» داخل «…». المعيار: كل سطر مطبوع متوازن الأقواس، ولا يفتح
       «داخل «، ولا يحمل اسمًا ضميريًا معزولًا. */
    const PRONOUN =
      /«(?:أنواعها|أنواعه|عناصرها|عناصره|أهميته|أهميتها|خصائصه|خصائصها|مراحلها|مراحله|تعريفها|تعريفه|مكوناتها|مكوناته|مظاهره|مظاهرها|أشكاله|أشكالها|طبيعته|طبيعتها|دلالاتها|شروطها|شروطه|أهدافها|أهدافه|فوائدها|آلياتها|أخطارها|تحليلها|مضمونه|مضمونها|مؤشراته|مؤشراتها|تصنيفه|تصنيفها|دورها|دوره)»/;
    const bad: string[] = [];
    for (const { tag, paper } of papers) {
      for (const q of paper.questions) {
        const lines = [
          q.text ?? "",
          q.instruction ?? "",
          ...(q.options ?? []).map((o) => o.text ?? ""),
          ...(q.pairs ?? []).flatMap((r) => [r.left ?? "", r.right ?? ""]),
        ];
        for (const t of lines) {
          const opens = (t.match(/«/g) ?? []).length;
          const closes = (t.match(/»/g) ?? []).length;
          if (opens !== closes || /«[^»]*«/.test(t)) bad.push(`${tag}: اقتباس متداخل — ${t.slice(0, 60)}`);
          if (PRONOUN.test(t)) bad.push(`${tag}: ضمير معزول — ${t.slice(0, 60)}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("سند الإدماج ليس الوضعية نفسها", () => {
    /* العيب الذي كشفته المعاينة: ترويسة السؤال تعرض سياق الوضعية، والسند
       يعيد النصّ نفسه (تشابه 97% في 1م/ف2). المعيار: لا سند تتجاوز كلماته
       المشتركة مع السياق 60% من كلماته. */
    const echo: string[] = [];
    for (const { tag, paper } of papers) {
      for (const q of paper.questions.filter((x) => x.type === "integration")) {
        const ctx = String(q.text ?? "").replace(/^السياق:\s*/, "");
        const words = (x: string) => x.replace(/[«»،.:؛؟!\-_]/g, " ").split(/\s+/).filter((w) => w.length > 2);
        const set = new Set(words(ctx));
        for (const src of q.sources ?? []) {
          const mine = words(String(src.text ?? ""));
          if (mine.length < 6) continue;
          const hit = mine.filter((w) => set.has(w)).length / mine.length;
          if (hit > 0.6) echo.push(`${tag}: سند يعيد السياق (${Math.round(hit * 100)}%)`);
        }
      }
    }
    expect(echo).toEqual([]);
  });

  it("الإدماج بسندين — أو النقص معلَن لا مسكوت عنه", () => {
    for (const { tag, paper } of papers) {
      const integ = paper.questions.find((q) => q.part === 2);
      expect(integ, tag).toBeTruthy();
      const count = (integ!.sources ?? []).length;
      expect(count, tag).toBeGreaterThanOrEqual(1);
      if (count < 2) {
        expect(paper.notes.join(" "), `${tag}: سند واحد بلا إعلان`).toMatch(/الإدماج بسند واحد/);
      }
    }
  });

  it("لا فراغات ولا «عنصر من الوضعية» في أي ورقة", () => {
    for (const { tag, paper } of papers) {
      for (const q of paper.questions) {
        expect(/………\s*\(عنصر من الوضعية\)/.test(q.text), tag).toBe(false);
        expect(/تمكّن وضعية/.test(q.text), tag).toBe(false);
      }
    }
  });
});
