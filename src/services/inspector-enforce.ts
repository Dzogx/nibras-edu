import type { LessonPlanContent } from "@/schemas/lesson";
import type { LessonMeta } from "@/schemas/lesson";
import { methodologyProfileFor, levelDifferentiationNote } from "@/data/methodology-profiles";
import { getCompetencyData } from "@/data/competencies";
import { levelShortFromName } from "@/data/strategy-labels";
import { REFERENCE_SITUATIONS } from "@/data/reference-situations";
import { getSituations } from "@/data/situations";
import { OFFICIAL_GLOSSARY_4AM, officialGlossary4am } from "@/data/official-glossary-4am";
import { getExtendedSituationForMeta } from "@/data/curriculum-map-lookup";
import { findBestCurriculumMemo } from "@/data/curriculum-content";

/* ============================================================
 * فرض معيار المفتش حتميًا على المخرَج (مسارا AI والمحلي):
 * الأقسام الثابتة تُستكمل من المصادر الرسمية لا من تذوق النموذج.
 * ============================================================ */
const REF_SUBJ: Record<string, string> = { التاريخ: "history", الجغرافيا: "geography", "التربية المدنية": "civics" };
const SUB_CODE: Record<string, string> = { التاريخ: "sub-hist", الجغرافيا: "sub-geo", "التربية المدنية": "sub-civ" };

/** الوضعية الانطلاقية الرسمية للمقطع من بنك المراجع (kind=launch) إن وجدت */
function officialSegmentLaunch(meta: LessonMeta): string {
  const lv = levelShortFromName(meta.level);
  const topics = new Set(getSituations(lv, SUB_CODE[meta.subject] ?? "", meta.unit ?? "").map((t) => t.title));
  const hit = REFERENCE_SITUATIONS.find(
    (r) => r.level === lv && r.subject === (REF_SUBJ[meta.subject] ?? "") && r.kind === "launch" && topics.has(r.topic ?? ""),
  );
  return hit?.text ?? "";
}

const VALUE_ROOTS: Record<string, string[]> = {
  "الوطنية": ["وطن", "جزائر", "استقلال", "سيادة"],
  "المقاومة": ["مقاوم", "ثورة", "جهاد", "انتفاض"],
  "الذاكرة الجماعية": ["ذكرى", "تاريخ", "ذاكرة", "شهد"],
  "التسامح": ["تسامح", "تعايش", "اختلاف"],
  "الحوار": ["حوار", "نقاش", "تشاور"],
  "الحفاظ على البيئة": ["بيئة", "تلوث", "موارد", "غاب"],
  "التنمية المستدامة": ["تنمي", "اقتصاد", "موارد", "مستدام"],
  "التوزيع العادل": ["توزع", "عدال", "فوارق"],
  "المواطنة": ["مواطن", "دستور", "قانون", "حق"],
  "الديمقراطية": ["ديمقراط", "انتخاب", "تمثيل", "تصويت"],
  "الحقوق والواجبات": ["حق", "واجب", "التزام"],
  "احترام القانون": ["قانون", "دستور", "نظام"],
};

/** قيمتان إلى ثلاث منتخبات من محتوى الدرس نفسه (لا إفراغ القائمة الكاملة) */
function pickLessonValues(values: string[], plan: LessonPlanContent, meta: LessonMeta): string {
  const haystack = [
    meta.title,
    meta.unit ?? "",
    plan.summary ?? "",
    plan.dailyMemo?.entrySituation ?? "",
    ...(plan.keyTerms ?? []).map((t) => `${t.term} ${t.definition}`),
  ].join(" ");
  const scored = values
    .map((v) => ({ v, score: (VALUE_ROOTS[v] ?? []).filter((r) => haystack.includes(r)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  const picked = (scored.length >= 2 ? scored.slice(0, 3) : values.slice(0, 2)).map((x) => (typeof x === "string" ? x : x.v));
  return picked.join("، ");
}

function where2(meta: LessonMeta): string {
  return meta.region ? `من ولاية ${meta.region}` : "من محيطك";
}

/** قوالب أجوف يمنعها المفتش حتى لو ولّدها النموذج. */
const HOLLOW_SITUATION =
  /زملائك|زملاءك|زميلك|غاب أحد|نقاش مع الزملاء|سند مناسب للموضوع|غاب زميلك|متحف الولاية|معرض تاريخي|شريطًا وثائقي/;

function glossaryNear(meta: LessonMeta, max = 4): { term: string; definition: string }[] {
  const hay = `${meta.title} ${meta.sequence ?? ""} ${meta.unit ?? ""}`;
  const out: { term: string; definition: string }[] = [];
  for (const term of Object.keys(OFFICIAL_GLOSSARY_4AM)) {
    const words = term.split(/\s+/).filter((w) => w.length >= 4);
    if (hay.includes(term) || words.some((w) => hay.includes(w))) {
      const definition = officialGlossary4am(term, meta.subject) ?? OFFICIAL_GLOSSARY_4AM[term]!;
      if (!out.some((x) => x.term === term)) out.push({ term, definition });
    }
    if (out.length >= max) break;
  }
  return out;
}

export function honestDocumentGap(meta: LessonMeta): string {
  const t = (meta.sequence || meta.title).trim();
  const ext = getExtendedSituationForMeta({
    level: meta.level,
    subject: meta.subject,
    unit: meta.unit,
    title: meta.title,
    sequence: meta.sequence,
  });
  const bookSit = ext?.problemSituation?.partial || ext?.problemSituation?.global || "";
  const pageHint = [
    ...(ext?.supports?.texts ?? []),
    ...((ext as { resources?: string[] } | null)?.resources ?? []),
  ].find((x) => /ص\s*\d/.test(String(x)));
  if (bookSit.trim()) {
    const page = pageHint ? `\nافتح الكتاب: ${pageHint}.` : "\nافتح الكتاب المدرسي على سند الوضعية.";
    return `${bookSit.trim()}${page}`;
  }
  const memo = findBestCurriculumMemo(t, meta.subject, meta.level);
  if (memo) {
    const pages = [...new Set((memo.pages ?? []).flat().filter((p) => p && p !== "1" && p !== "11"))];
    const excerpt = memo.fullText.replace(/\s+/g, " ").trim().slice(0, 520);
    const pageLine = pages.length ? `\nصفحات المذكرة المرجعية: ص ${pages.join("، ")}.` : "";
    return `من مذكرة الأستاذ رقم ${memo.memoNum} (${memo.subject} — ${memo.level}):\n${excerpt}${pageLine}`;
  }
  const terms = glossaryNear(meta);
  const head = `لا سند نصّي كامل في بنك نبراس لوضعية «${t}».`;
  if (!terms.length) {
    return `${head} انسخ فقرة الوثيقة من الكتاب المدرسي إلى خانة الوضعية قبل الحصة — لا تعتمد هذا القالب وحده.`;
  }
  const lines = terms.map((x) => `• ${x.term}: ${x.definition}`).join("\n");
  return `${head}\nسند المصطلحات المعتمدة (4م):\n${lines}\nاقرأ المصطلحات ثم حدّد المخاطَب والهدف. لنسخ نص البيان استخدم الكتاب — لا تختلق متحفًا أو حوار زملاء.`;
}

export function repairHollowLessonPlan(plan: LessonPlanContent, meta: LessonMeta): void {
  const gap = honestDocumentGap(meta);
  const memo = plan.dailyMemo;
  if (!memo) return;
  const needsGap = (text: string) =>
    HOLLOW_SITUATION.test(text) || /لا سند/.test(text) || /سند المصطلحات المعتمدة/.test(text);
  if (needsGap(memo.entrySituation ?? "")) memo.entrySituation = gap;
  if (needsGap(memo.integrationSituation ?? "")) memo.integrationSituation = gap;
  for (const phase of plan.phases ?? []) {
    if (HOLLOW_SITUATION.test(phase.activity ?? "")) {
      phase.activity = `انطلاق من سند الكتاب لـ«${meta.sequence || meta.title}» — إن غاب السند في البنك انسخ الفقرة من الكتاب قبل الحصة.`;
    }
  }
}

export function enforceInspectorStandard(
  plan: LessonPlanContent,
  meta: LessonMeta,
  officialLaunch?: string,
): void {
  repairHollowLessonPlan(plan, meta);
  const profile = methodologyProfileFor(meta.subject);
  if (profile) {
    if (!plan.methodologyTable?.steps?.length) {
      plan.methodologyTable = { title: profile.methodologyTitle, steps: profile.steps };
    }
    if (!plan.transversalCompetency) plan.transversalCompetency = pickLessonValues(profile.values, plan, meta);
  }
  const official = getCompetencyData(levelShortFromName(meta.level), meta.subject, meta.unit ?? "");
  if (!plan.competencyGlobal) plan.competencyGlobal = official.comprehensive;
  if (!plan.competencyFinal) plan.competencyFinal = official.final || plan.competency?.target || "";
  if (!plan.segmentLaunchSituation && officialLaunch) plan.segmentLaunchSituation = officialLaunch;
  if (!plan.segmentLaunchSituation) plan.segmentLaunchSituation = officialSegmentLaunch(meta);
  if (!plan.segmentLaunchSituation) {
    /* لا نص رسمي للإطلاقية — توليد معياري: موقف حياتي جزائري من مفاهيم المقطع وولاية المتعلم،
       لا اقتباس من الكفاءة (قرار المفتش 2026-10-05) */
    const c = (plan.keyTerms ?? []).map((t) => t.term).filter(Boolean);
    const c1 = c[0] ?? "المفهوم الأول للمقطع";
    const c2 = c[1] ?? "المفهوم الثاني للمقطع";
    const where = meta.region ? `بولاية ${meta.region}` : "في محيط مؤسستك";
    plan.segmentLaunchSituation =
      `وضعية إطلاقية للوحدة «${meta.unit}»${officialLaunch ? "" : " (مولّدة معياريًا)"}: من محيطك ${where} تظهر مسألة تتصل بـ«${c1}» و«${c2}». ` +
      `ادرس السند في الكتاب ثم فسّر العلاقة بينهما — دون اختلاق متحف أو حوار زملاء.`;
  }
  if (!plan.summaryDiagram) {
    /* خطاطة هرمية باتجاه واضح (↓) لا سلسلة صناديق (قرار المفتش) */
    const t = (plan.keyTerms ?? []).slice(0, 3).map((x) => x.term).filter(Boolean);
    const problem = (plan.dailyMemo?.entrySituation ?? "").split(/[.!?؟]/)[0]?.slice(0, 70) || meta.title;
    plan.summaryDiagram =
      `الإشكالية: ${problem}…\n   ↓\n` +
      `محوران: [${t[0] ?? "محور أول"}] ←معالجة→ [${t[1] ?? "محور ثان"}]\n   ↓\n` +
      `مفاهيم مفاتيح: ${t.join(" / ") || "مفاهيم الدرس"}\n   ↓\n` +
      `المنتوج: [${plan.dailyMemo?.product || "أثر كتابي كامل"}]`;
  }
  if (!plan.evaluation?.formative?.length) {
    /* التقويم المرحلي أسئلة فهم حقيقية من مضامين التعليمات (لا نسخ أفعال الأمر) */
    const firstTerm = (k: string) => (k.split(":")[0] ?? k).split(/\s+/).slice(0, 5).join(" ").trim();
    plan.evaluation = {
      formative: (plan.dailyMemo?.instructions ?? []).slice(0, 2).map((i) =>
        i.knowledge
          ? `ما المقصود بـ«${firstTerm(i.knowledge)}»؟ اشرح بأسلوبك من السند.`
          : `كيف تلخّص بأسلوبك مضمون تعليمة: «${i.text}»؟`,
      ).filter(Boolean),
      summative: plan.evaluation?.summative ?? [],
    };
  }
  if (!plan.evaluation?.summative?.length) {
    plan.evaluation = {
      formative: plan.evaluation?.formative ?? [],
      summative: [plan.dailyMemo?.integrationSituation || plan.dailyMemo?.product || ""].filter(Boolean),
    };
  }
  if (!plan.writtenProduct?.length) {
    /* المنتوج الكتابي: تركيب حتمي من مضامين المذكرة نفسها (لا اختلاق) */
    const sections: { title: string; body: string }[] = [];
    const terms = (plan.keyTerms ?? []).filter((t) => t.term && t.definition);
    const openTerms = (plan.keyTerms ?? []).filter((t) => t.term && !t.definition).map((t) => t.term);
    if (terms.length || openTerms.length) {
      const lines = terms.map((t, i) => `${i + 1}. ${t.term}: ${t.definition}`);
      if (openTerms.length)
        lines.push(`تُدوَّن تعريفاتها أثناء الحصة من السندات: ${openTerms.join("، ")}`);
      sections.push({ title: "المفاهيم وتعريفاتها (تُنقل إلى الكراس)", body: lines.join("\n") });
    }
    const knows = (plan.dailyMemo?.instructions ?? [])
      .map((ins, i) => ({ i, k: (ins.knowledge ?? "").trim() }))
      .filter((x) => x.k);
    if (knows.length)
      sections.push({
        title: "المضامين المعرفية حسب التعليمات",
        body: knows.map((x) => `التعليمة ${x.i + 1}: ${x.k}`).join("\n"),
      });
    if (plan.summary)
      sections.push({
        title: "الخلاصة",
        body: `${plan.summary}${plan.summaryDiagram ? `\n${plan.summaryDiagram}` : ""}`,
      });
    if (sections.length) plan.writtenProduct = sections;
  }
  if (!plan.homework) {
    /* ثلاثة قوالب منزلية تتناوب حسب المادة (لا قالب واحد مملول) */
    const mainConcept = (plan.keyTerms ?? [])[0]?.term ?? meta.title;
    const home =
      meta.subject === "التاريخ"
        ? `اسأل أحد كبار أسرتك ${where2(meta)} حكاية أو شهادة تتعلق بـ«${mainConcept}»، ودوّنها في خمسة أسطر رابطًا إياها بما درسناه.`
        : meta.subject === "الجغرافيا"
          ? `أنجز خريطة ذهنية يدوية لعناصر «${mainConcept}» مع ثلاثة أمثلة محلية من ولايتك، وعلّقها في كراريسك.`
          : `استطلع رأي ثلاثة أفراد من أسرتك حول «${mainConcept}»، ولخّص مواقفهم في جدول: الرأي/الحجة/موقفي أنا.`;
    plan.homework = home;
  }
  if (meta.level.includes("الرابعة") && !plan.bemFocus) {
    const bemMethod =
      meta.subject === "التاريخ"
        ? "تدرّب على منهجية الإجابة عن سؤال تحليل وثيقة: طبيعة/مصدر/إطار/مضمون/استنتاج، مضبوطًا بـ15 دقيقة."
        : meta.subject === "الجغرافيا"
          ? "تدرّب على منهجية الإجابة عن سؤال مبيان/خريطة: تحديد/وصف/تفسير/استنتاج، مضبوطًا بـ15 دقيقة."
          : "تدرّب على منهجية الإجابة عن سؤال نص مدني: فكرة عامة/أفكار/شرح/استنتاج/موقف، مضبوطًا بـ15 دقيقة.";
    plan.bemFocus = `${levelDifferentiationNote(meta.level)} ${bemMethod}`;
  }
}
