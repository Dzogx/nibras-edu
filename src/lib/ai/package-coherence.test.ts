import { describe, expect, it } from "vitest";
import {
  objectivesDemo,
  competencyDemo,
  lessonPlanDemo,
  activitiesDemo,
  activeCardDemo,
  mindMapDemo,
  assessmentDemo,
  rubricDemo,
} from "@/lib/ai/demo-engine";
import { pickBankTexts, bankTextsSection, type BankText } from "@/lib/bank-texts";
import { noMixRuleText } from "@/prompts/base";
import type { LessonMeta } from "@/schemas/lesson";

/* ============================================================
 * تماسك الحزمة الكاملة حول الوضعية الواحدة
 * لكل وضعية (تعليمية تعلمية أو إدماج) مذكرة خاصة —
 * وكل مكونات حزمتها تدور حولها دون إقحام الوضعيات الشقيقة.
 * ============================================================ */

const meta: LessonMeta = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: "السنة الأولى متوسط",
  subject: "التاريخ",
  unit: "الوثائق التاريخية",
  sequence: "دراسة الآثار",
  domain: "",
  title: "دراسة الآثار",
  situationType: "learning",
  situationKind: "cognitive",
  durationMin: 55,
  learnerCount: 32,
};

/* علامات مضاميم وضعية «كرونولوجيا عصور ما قبل التاريخ» الشقيقة
   (لا تظهر في النص الرسمي لكفاءة المقطع فلا إنذارات كاذبة) */
const SIBLING_MARKERS = ["3200", "العصر الحجري", "الحجري القديم", "الحجري الحديث", "تاسيلي"];

function assertFreeOfSiblingContent(texts: (string | undefined)[], label: string) {
  for (const t of texts) {
    for (const marker of SIBLING_MARKERS) {
      expect(t ?? "", `${label} يحتوي مضموء الوضعية الشقيقة «${marker}»`).not.toContain(marker);
    }
  }
}

describe("تماسك الحزمة الكاملة للوضعية الواحدة", () => {
  it("قاعدة عدم الخلط تُبنى من الوضعيات الشقيقة الرسمية للمقطع", () => {
    const rule = noMixRuleText(meta);
    expect(rule).toContain("قاعدة صارمة لعدم الخلط");
    expect(rule).toContain("«دراسة الآثار»");
    /* الوضعيات الشقيقة في المقطع الأول تاريخ 1AM */
    expect(rule).toContain("كرونولوجيا عصور ما قبل التاريخ");
    expect(rule).toContain("الآثار عنوان الفترة التي عاشها الإنسان القديم");
  });

  it("كل مكونات الحزمة (المحرك المحلي) مترابطة حول الوضعية نفسها", () => {
    const objectives = objectivesDemo(meta);
    const competency = competencyDemo(meta);
    const strategy = "case_study";

    /* 1) المذكرة + المذكرة اليومية */
    const plan = lessonPlanDemo({ meta, objectives, competency, strategy });
    expect(plan.dailyMemo).toBeDefined();
    expect(plan.dailyMemo!.entrySituation).toContain("دراسة الآثار"); /* كل المكونات تتمحور حول الوضعية نفسها */
    expect(plan.dailyMemo!.integrationSituation).toContain("دراسة الآثار");
    expect(plan.dailyMemo!.integrationSituation).not.toContain("BEM");
    assertFreeOfSiblingContent(
      [
        plan.dailyMemo!.entrySituation,
        plan.dailyMemo!.integrationSituation,
        ...plan.dailyMemo!.partialSituations,
        ...plan.dailyMemo!.instructions.map((i) => i.text),
      ],
      "المذكرة اليومية",
    );
    /* مراحل الحصة عن الوضعية نفسها */
    assertFreeOfSiblingContent(
      plan.phases.map((p) => `${p.title} ${p.activity}`),
      "مراحل الحصة",
    );
    /* المصطلحات الأساسية من الوضعية نفسها — لا عناوين الوضعيات الشقيقة */
    assertFreeOfSiblingContent(
      plan.keyTerms.map((k) => `${k.term} ${k.definition}`),
      "المصطلحات",
    );
    const termsText = plan.keyTerms.map((k) => k.term).join(" ، ");
    expect(termsText, "المصطلحات تضم عنوان الوضعية الشقيقة").not.toContain("كرونولوجيا عصور ما قبل التاريخ");
    expect(termsText).not.toContain("الآثار عنوان الفترة التي عاشها الإنسان القديم");

    /* 2) الأنشطة */
    const activities = activitiesDemo({
      meta,
      objectives,
      options: { types: [], difficulty: "medium", durationMin: 30, learnerCount: 32, objective: "", count: 4 },
    });
    expect(activities.items.length).toBeGreaterThan(0);
    const activitiesText = activities.items.map((a) => `${a.title} ${a.objective} ${a.instructions}`);
    assertFreeOfSiblingContent(activitiesText, "الأنشطة");
    expect(activitiesText.join(" ")).toContain("دراسة الآثار");

    /* 3) بطاقة التعلم النشط */
    const card = activeCardDemo({ meta, strategy, objective: objectives.skill[0]!.text });
    const cardText = JSON.stringify(card);
    assertFreeOfSiblingContent([cardText], "بطاقة التعلم النشط");
    expect(cardText).toContain("دراسة الآثار");

    /* 4) الخريطة الذهنية */
    const map = mindMapDemo({ meta, objectives });
    const mapText = JSON.stringify(map);
    assertFreeOfSiblingContent([mapText], "الخريطة الذهنية");
    expect(mapText).toContain("دراسة الآثار");

    /* 5) التقويم التكويني — أسئلة عن الوضعية نفسها بلا وضعيات BEM (مستوى 4AM)
       وبلا تكرار سؤال التعريف */
    const formative = assessmentDemo({
      meta,
      objectives,
      options: {
        kind: "formative",
        questionCount: 5,
        totalPoints: 10,
        durationMin: 15,
        difficulty: "medium",
        bloom: "understand",
        types: [],
      },
    });
    const questionsText = formative.questions.map(
      (q) => `${q.text} ${q.document ?? ""} ${q.answer ?? ""}`,
    );
    assertFreeOfSiblingContent(questionsText, "التقويم التكويني");
    expect(questionsText.join(" ")).not.toContain("BEM");
    const defineCount = formative.questions.filter((q) => /عرّف/.test(q.text)).length;
    expect(defineCount, "سؤال تعريف واحد لا أكثر").toBeLessThanOrEqual(1);

    /* 6) الاختبار التحصيلي (نهاية المقطع) — يذكر وضعية الدرس الحالي
       والمصطلح الثاني مختلف عنه، وجزء الجغرافيا عن وضعيات الجغرافيا الموازية */
    const exam = assessmentDemo({
      meta,
      objectives,
      options: {
        kind: "exam",
        questionCount: 6,
        totalPoints: 20,
        durationMin: 90,
        difficulty: "medium",
        bloom: "understand",
        types: [],
      },
    });
    const examText = exam.questions.map((q) => q.text).join(" ");
    expect(examText).toContain("دراسة الآثار");
    expect(
      examText,
      "لا يُعرَّف المصطلح نفسه مرتين",
    ).not.toMatch(/عرّف المصطلحين[^«]*«دراسة الآثار»\s*،\s*«دراسة الآثار»/);
    const geoQuestions = exam.questions.filter((q) => q.subject === "الجغرافيا");
    expect(geoQuestions.length, "جزء الجغرافيا موجود").toBeGreaterThan(0);
    for (const gq of geoQuestions) {
      expect(
        gq.text,
        "جزء الجغرافيا يسأل عن وضعيات الجغرافيا لا عن درس التاريخ",
      ).not.toContain("دراسة الآثار");
    }
    expect(geoQuestions.map((q) => q.text).join(" ")).toContain("المعالم والإحداثيات"); /* العنوان الرسمي الحالي لوضعيات الجغرافيا الموازية */

    /* 7) شبكة التقييم — مهمتها وضعية الدرس نفسه */
    const rubric = rubricDemo({
      task: `إنجاز وضعية إدماجية حول «${meta.title}»`,
      level: meta.level,
      competency: competency.target,
      criteriaCount: 4,
    });
    const rubricText = JSON.stringify(rubric);
    assertFreeOfSiblingContent([rubricText], "شبكة التقييم");
    expect(rubricText).toContain("دراسة الآثار");
  });

  it("بنك نصوص السندات: نص الوضعية الشقيقة لا يُحقن في درس آخر", () => {
    const bank: BankText[] = [
      { id: "sibling", title: "نص عن عصور ما قبل التاريخ ومراحلها", level: "1AM", subject: "التاريخ", text: "…" },
      { id: "current", title: "نص عن الآثار وطرق دراستها", level: "1AM", subject: "التاريخ", text: "…" },
      { id: "generic", title: "نصوص تاريخية عامة للسنة الأولى", level: "1AM", subject: "التاريخ", text: "…" },
    ];
    const picked = pickBankTexts(bank, meta);
    const ids = picked.map((d) => d.id);
    expect(ids).not.toContain("sibling");
    expect(ids).toContain("current");
    expect(ids).toContain("generic");
    /* والقسم المحقون لا يحمل نص الدرس الشقيق */
    expect(bankTextsSection(picked)).not.toContain("عصور ما قبل التاريخ");
  });
});
