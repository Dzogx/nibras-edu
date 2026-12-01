import { describe, expect, it } from "vitest";
import { buildSemesterPaper, type SemesterPaper } from "@/services/semester-paper";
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

const PRONOUNS = /«(?:أنواعها|أنواعه|خطواتها|خطواته|خطوات دراستها|خصائصها|خصائصه|عناصرها|مكوناتها|أهميتها|تعريفها|مظاهرها|أشكالها|مراحلها|شروطها|موظفوها)»/;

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
    /* الاستثناء المعلَن: مذكرة بلا تعريف صالح — يُعلَن ولا يُلفَّق.
       المقبول اليوم: 4م/التاريخ والجغرافيا ف1 (مذكرات الوثائق بلا تعريف مكتوب). */
    expect(missing.map((m) => m.tag)).toEqual(["السنة الرابعة متوسط · التاريخ والجغرافيا · ف1"]);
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
