import { PEDAGOGUE_SYSTEM, type PromptSpec } from "./base";
import { buildOfficialExamSpec, getCombinedExamStructure, semesterLabels } from "@/data/assessment-rules";

/* ============================================================
 * مولّد التقويم التحصيلي التلقائي
 * يجمع من مذكرات الأستاذ المعتمدة + تصحيحاته المحفوظة
 * الوضعيات المدروسة فعلاً ويولّد منها اختباراً رسمياً كاملاً
 * ============================================================ */

import type { ExamSourcePack } from "@/services/exam-source-pack";
import { formatExamSourcePackForPrompt } from "@/services/exam-source-pack";
import { findExamSupports } from "@/services/exam-support-search";

export interface TaughtSituation {
  title: string;
  segment: string;
  subject: string;
  competency?: string;
  /** أضعف معيار عند القسم في هذه الوضعية (من التصحيحات) */
  weakestCriterion?: string;
  /** يفرّق بصدق بين ما درّسه الأستاذ وما أُكمل من الوضعيات الرسمية */
  source?: "taught" | "official" | "custom";
  /** سندات ومضامين من الخريطة/المذكرة — إن وُجدت يُمنع اختلاق مصدر */
  sourcePack?: ExamSourcePack;
  /** عناصر اختارها الأستاذ من الوضعية — الأسئلة تُبنى منها حصرًا إن وُجدت */
  focusElements?: string[];
}

/* ═══ بنية الوضعيات البسيطة: دور تعليمي صريح لكل مادة ═══
   العيب المرصود (2026-10-17، ورقة الإنتاج 45656c46):
   ١) القالب كان يشتق فعل التعليمة من وسم بلوم وحده، فخرجت كل مادة بأفعال
      متشابهة («سمِّ المقصود…»، «اشرح المورد…») لا تشبه اختبار اجتماعيات.
   ٢) الجغرافيا 4AM كانت قالبين فقط: apply 3 + analyze 1 — فالسؤال التحليلي
      المستقل وقع على نقطة واحدة (فضلة القسمة)، وهو وزن غير مقبول تربويًا.
   ٣) لا دور قيمي في التاريخ إطلاقًا، مع أنه ثابت في مواضيع BEM.
   ٤) سؤال التصنيف/الجدول (matching) مدعوم في schema والتصدير، ولم يُنتج مرة.
   الإصلاح: الأدوار تُكتب صراحة، والنقاط منها تُشتق فتطابق القاعدة الرسمية. */

export type SimpleRole = {
  /** تصنيف الدور في شبكة العمل: معرفي / فهم / قيمي */
  kind: "knowledge" | "understanding" | "values";
  bloom: string;
  /** نوع السؤال كما يقبله schema — التصنيف جدول حقيقي عبر matching */
  type: string;
  points: number;
  /** وصف الدور كما سيُحقن في الهيكل (نص التعليمة المطلوب) */
  label: string;
  instruction: string;
  /** حقول خاصة بالنوع تُحقن في الهيكل ليملأها المولّد */
  shape?: Record<string, unknown>;
};

const MATCHING_SHAPE = {
  pairs: [
    { left: "[عنصر من المكتسبات المقررة]", right: "[خانته الصحيحة: تصنيف/فئة]" },
    { left: "[عنصر ثانٍ من نفس المكتسبات]", right: "[خانته الصحيحة]" },
    { left: "[عنصر ثالث]", right: "[خانته الصحيحة]" },
  ],
  /* شبكة التصحيح: عمود للفئة وعمود للعناصر المصنَّفة — تُملأ في مفتاح التصحيح */
  answerTable: {
    headers: ["الفئة", "العناصر المصنَّفة"],
    rows: [["[الفئة 1]", "[العناصر التي تنتمي إليها]"], ["[الفئة 2]", "[العناصر التي تنتمي إليها]"]],
  },
};

function rolesFor(level: string, name: string): SimpleRole[] {
  const isBem = /الرابعة|4AM/.test(level);
  const isGeo = /جغراف/.test(name);
  const isCiv = /مدني/.test(name);
  if (isCiv) return [
    { kind: "knowledge", bloom: "remember", type: "short", points: 4,
      label: "معرفي",
      instruction: "عرّف المصطلح/المفهوم المسمّى في المعطى تعريفًا مباشرًا." },
    { kind: "understanding", bloom: "understand", type: "matching", points: 5,
      label: "فهم — تصنيف في جدول",
      instruction: "صنّف العناصر المسمّاة في المعطى داخل الخانة المناسبة من الجدول (حق/واجب/قيمة أو الفئات المطلوبة).",
      shape: MATCHING_SHAPE },
    { kind: "understanding", bloom: "apply", type: "short", points: 3,
      label: "تطبيق",
      instruction: "وظّف المفهوم المسمّى في وضعية من محيطك مع تعليلين." },
  ];
  if (!isBem) {
    if (isGeo) return [
      { kind: "knowledge", bloom: "remember", type: "short", points: 2,
        label: "معرفي",
        instruction: "عرّف المصطلح الجغرافي المسمّى في المعطى." },
      { kind: "understanding", bloom: "understand", type: "matching", points: 3,
        label: "فهم — تصنيف في جدول",
        instruction: "صنّف العناصر المسمّاة في المعطى (تضاريس/أقاليم مناخية/موارد) داخل الخانة المناسبة من الجدول.",
        shape: MATCHING_SHAPE },
      { kind: "understanding", bloom: "apply", type: "short", points: 1,
        label: "تطبيق",
        instruction: "وظّف العنصر المسمّى في مثال من محيطك." },
    ];
    return [
      { kind: "knowledge", bloom: "remember", type: "short", points: 2,
        label: "معرفي",
        instruction: "سمِّ الحدث التاريخي المرتبط بالتاريخ المذكور في المعطى." },
      { kind: "understanding", bloom: "understand", type: "matching", points: 2,
        label: "فهم — تصنيف في جدول",
        instruction: "صنّف الأحداث/المفاهيم المسمّاة في المعطى داخل الجدول وفق الفئة المطلوبة (زمني/سياسي/اقتصادي).",
        shape: MATCHING_SHAPE },
      /* لا دور قيمي هنا: الإدماجان في 1–3م يعطيان 8ن عليا كاملة (4+4)،
         وأي سؤال تقويم في الجزء الأول يكسر 60/40. فالدور الثالث تطبيقي (دنيا).
         الدور القيمي محصور في 4م حيث الجزء الأول يحمل نقطة عليا واحدة بالبناء. */
      { kind: "understanding", bloom: "apply", type: "short", points: 2,
        label: "تطبيق",
        instruction: "وظّف المفهوم المسمّى في المعطى في مثال من محيطك مع تعليل." },
    ];
  }
  /* 4AM — التاريخ 9ن: معرفي 3 + فهم/تصنيف 3 + قيمي 3.
     كان 4+3+2 (تذكّر يفوق التحليل)، وهو ما نهت عنه قاعدة الصياغة نفسها. */
  if (isGeo) {
    /* الجغرافيا 4AM — 4ن على وضعيتين صريحتين: معرفي 3 + تصنيف في جدول 1.
       قيد الأستاذ (2026-10-17): نسبة 60/40 لا تُمسّ ونقاط الإدماج ثابتة (4+3=7
       عليا)، فيتبقى للجزء الأول نقطة واحدة عليا على عشرين. التصنيف في جدول
       دور «فهم» (دنيا) فيبقى 12/8 صحيحًا، والقيمي وحده يحمل النقطة العليا. */
    return [
      { kind: "knowledge", bloom: "remember", type: "short", points: 3,
        label: "معرفي",
        instruction: "عرّف المصطلح الجغرافي المسمّى في المعطى (أو حدّد الموقع/الظاهرة المطلوبة)." },
      { kind: "understanding", bloom: "understand", type: "matching", points: 1,
        label: "فهم — تصنيف في جدول",
        instruction: "صنّف العناصر المسمّاة في المعطى (تضاريس/أقاليم مناخية/أحواض) داخل الخانة المناسبة من الجدول.",
        shape: MATCHING_SHAPE },
    ];
  }
  return [
    { kind: "knowledge", bloom: "remember", type: "short", points: 4,
      label: "معرفي — تواريخ ومصطلحات",
      instruction: "حدّد التواريخ/المفاهيم المسمّاة في المعطى واربط كل تاريخ بحدثه." },
    { kind: "understanding", bloom: "understand", type: "matching", points: 4,
      label: "فهم — تصنيف في جدول",
      instruction: "صنّف العناصر المسمّاة في المعطى داخل الجدول (مثال: أحداث/مفاهيم/شخصيات، أو مراحل زمنية).",
      shape: MATCHING_SHAPE },
    /* النقطة العليا الوحيدة في الجزء الأول كلّه: قيد 60/40 مع إدماج ثابت 7ن عليا */
    { kind: "values", bloom: "evaluate", type: "analytical", points: 1,
      label: "قيمي — موقف معلَّل",
      instruction: "خذ موقفًا من القضية المطروحة في المعطى في سطرين، مُعلَّلًا بمورد واحد من مكتسباتك.",
      /* سلم تنقيط صريح لسؤال بنقطة واحدة: موقف + تعليل في جملة — قابل للتصحيح لا للترقيم */
      shape: { answerTable: {
        headers: ["عنصر الإجابة", "النقطة"],
        rows: [["موقف صريح + تعليل بمورد واحد من الدرس", "1"]],
      } },
    },
  ];
}

/** مجموع نقاط الأدوار — يُستخدم للتحقق من مطابقة القاعدة الرسمية */
export function simpleRolePoints(level: string, name: string): number {
  return rolesFor(level, name).reduce((n, r) => n + r.points, 0);
}

function simpleSituationSpec(subjectKey: string, index: number, role: SimpleRole, name: string): Record<string, unknown> {
  return {
    subject: name,
    part: 1,
    points: role.points,
    bloom: role.bloom,
    type: role.type,
    text: "[معطى واحد من المكتسبات المقررة: مورد مسمّى (مفهوم/مصطلح/واقعة/تعريف/تاريخ) — لا عنوان الوضعية ولا نقاط فارغة]",
    instruction: `تعليمة واحدة: ${role.instruction}`,
    answer: role.kind === "values"
      ? "[موقف معلَّل: الموقف + موردان من مكتسبات الدرس — لا رأي مجرّد]"
      : "[عناصر الإجابة من المورد المسمّى فقط]",
    ...(role.shape ?? {}),
  };
}

function buildExamSkeleton(level: string, subject: string, includeIntegration = true): string {
  const combined = getCombinedExamStructure(level, subject);
  const questions: string[] = [];
  for (const { name, rule } of combined.subjects) {
    const subjectKey = /جغراف/.test(name) ? "الجغرافيا" : /مدني/.test(name) ? "التربية المدنية" : "التاريخ";
    const simplePts = includeIntegration ? rule.blueprint.part1Points : rule.subjectPoints;
    const roles = rolesFor(level, name);
    /* فرض بلا إدماج: أعد توزيع نقاط المادة كلها على الوضعيات البسيطة */
    const scaled = includeIntegration
      ? roles
      : roles.map((s, i, arr) => ({
          ...s,
          points: Math.floor(simplePts / arr.length) + (i < simplePts % arr.length ? 1 : 0),
        }));
    scaled.forEach((slot, i) => {
      questions.push(JSON.stringify(simpleSituationSpec(subjectKey, i, slot, name)));
    });
    if (!includeIntegration) continue;
    const intBloom = /جغراف/.test(name) ? "analyze" : /مدني/.test(name) ? "synthesize" : "synthesize";
    questions.push(JSON.stringify({
      subject: name,
      part: 2,
      points: rule.blueprint.part2Points,
      type: "integration",
      bloom: /جغراف/.test(name) && /الرابعة|4AM/.test(level) ? "evaluate" : intBloom,
      text: "اعتمادًا على السياق والسندين ومكتسباتك القبلية، أجب عن التعليمة.",
      context: "[سياق واقعي جديد للإدماج: حدث أو تقرير أو موقف من محيط المتعلَّم — لا تنسخ وضعية الدرس]",
      sources: [
        { label: "السند 1", text: "[معطى موجز من المضامين المعرفية المقررة: واقعة أو رقم أو تعريف — لا نص وثيقة الدرس ولا مقتطف مذكرة]", origin: "[الكتاب المدرسي والصفحة إن وُجدت في «مصادر مذكورة»؛ وإلا: «الكتاب المدرسي»]" },
        { label: "السند 2", text: "[معطى موجز ثانٍ من المضامين المعرفية المقررة — لا نسخ من الحزمة أو المذكرة]", origin: "[المصدر المذكور أعلاه فقط]" },
      ],
      instruction: "اعتمادًا على السندين ومكتسباتك القبلية، حرر فقرة من 6 إلى 8 أسطر.",
      answer: "[منتوج نموذجي يجيب عن التعليمة ويستند إلى السندين]",
    }));
  }
  return `## هيكل JSON يُستكمل بمحتوى صحيح من الوضعيات المتاحة — المجموع ${combined.totalPoints}/${combined.totalPoints} نقطة\n\n{ "kind": "exam", "title": "التقويم التحصيلي", "instructions": "", "durationMin": ${combined.durationMin}, "totalPoints": ${combined.totalPoints}, "questions": [\n${questions.map((q) => `    ${q}`).join(",\n")}\n] }`;
}

export function buildSemesterExamPrompt(input: {
  level: string;
  subject: string;
  semester: 1 | 2 | 3;
  situations: TaughtSituation[];
  overallWeakest?: string;
  learnerCount?: number;
  examKind?: "semester" | "quiz";
}): PromptSpec {
  const { level, subject, semester, situations } = input;
  const examKind = input.examKind === "quiz" ? "quiz" : "semester";
  const includeIntegration = examKind !== "quiz";
  const semLabel = semesterLabels[semester];
  const combined = getCombinedExamStructure(level, subject);

  // تنظيم الوضعيات حسب المادة
  const bySubject = new Map<string, TaughtSituation[]>();
  for (const s of situations) {
    const list = bySubject.get(s.subject) ?? [];
    list.push(s);
    bySubject.set(s.subject, list);
  }

  const situationsText = [...bySubject.entries()]
    .map(([subj, list]) => {
      return `### ${subj} — الوضعيات المدروسة في ${semLabel}:
${list
  .map((s) => {
    const head = `- «${s.title}» (المقطع: ${s.segment}؛ المصدر: ${s.source === "official" ? "وضعية رسمية للمقطع" : s.source === "custom" ? "مفهوم خصّصه الأستاذ" : "مذكرة الأستاذ"})${s.competency ? ` — الكفاءة: ${s.competency}` : ""}${s.weakestCriterion ? ` — تعثر القسم في: ${s.weakestCriterion}` : ""}`;
    const focus = s.focusElements?.length ? `\n  عناصر التقويم المختارة:\n${s.focusElements.map((el) => `  • ${el}`).join("\n")}` : "";
    if (!s.sourcePack) return `${head}${focus}`;
    return `${head}${focus}\n${formatExamSourcePackForPrompt(s.sourcePack)}`;
  })
  .join("\n")}`;
    })
    .join("\n\n");

  const officialSpec = buildOfficialExamSpec({
    level,
    subject,
    segment: `مقاطع ${semLabel}`,
    situations: situations.map((s) => s.title).join("، "),
  });

  /* بحث في بنوك السندات الحقيقية عن سندات ملائمة لكل وضعية — بمصدرها الصادق */
  const suggested = situations
    .map((s) => ({
      title: s.title,
      subject: s.subject,
      list: findExamSupports({ level, subject: s.subject, title: s.title, segment: s.segment }),
    }))
    .filter((x) => x.list.length > 0);
  const suggestedText = suggested.length
    ? `\n## سندات ملائمة مقترحة من بنوك السندات الحقيقية (مصدَّقة — الأولوية لها في «sources» مع originها حرفيًا):\n${suggested
        .map((x) => `- «${x.title}» (${x.subject}):\n${x.list.map((s, i) => `  ${i + 1}. ${s.text} — [${s.origin}]`).join("\n")}`)
        .join("\n")}`
    : "";

  const insights = input.overallWeakest
    ? `\n## رؤية من تصحيحاتك المحفوظة:
أضعف معيار عام عند القسم هو: **${input.overallWeakest}** — وزّع أسئلة الاختبار بحيث تُتاح للتلميذ فرصة إثبات تقدمه في هذا المعيار تحديدًا (دون تخفييف بقية المعايير).`
    : "";

  /* الورقة المشتركة: مادة بلا مذكرات → أسئلتها من موضوعات المقطع الرسمية */
  const missingSubjects = combined.isCombined
    ? ["التاريخ", "الجغرافيا"].filter((subj) => !bySubject.has(subj))
    : [];
  const missingNote =
    missingSubjects.length > 0
      ? `\n## ملاحظة مهمة:\nلا توجد مذكرات ${missingSubjects.join(" ولا ")} مسجلة في هذا الفصل — اجعل أسئلة ${missingSubjects.join(" و")} من **موضوعات ${semLabel} الرسمية للمستوى** (البرنامج الرسمي لمقطع ${semLabel}).`
      : "";

  /* الهيكل الرسمي ديناميكي: 1-3 مشترك 10+10، 4AM 13+7، والمدنية مستقلة. */
  const skeleton = buildExamSkeleton(level, subject, includeIntegration);
  const pointSummary = combined.subjects
    .map(({ name, rule }) =>
      includeIntegration
        ? `${name}: ${rule.blueprint.part1Points}ن بسيط + ${rule.blueprint.part2Points}ن إدماج`
        : `${name}: ${rule.subjectPoints}ن معارف فقط (بلا إدماج)`,
    )
    .join("؛ ");
  const structureDescription = includeIntegration
    ? combined.isCombined
      ? "ورقة واحدة مشتركة: التاريخ ثم الجغرافيا، ولكل مادة وضعيات بسيطة ووضعية إدماجية."
      : "اختبار مستقل في التربية المدنية: وضعيات بسيطة ثم وضعية إدماجية واحدة."
    : "فرض تقويم معارف: وضعيات بسيطة فقط، بلا وضعية إدماجية.";
  const paperKindLabel = includeIntegration ? `التقويم التحصيلي ${semLabel}` : `فرض معارف ${semLabel}`;

  return {
    system: PEDAGOGUE_SYSTEM,
    version: "semester-exam-v10-roles",
    user: `أنشئ **${paperKindLabel}** — من الوضعيات المختارة (قد تكون من مقاطع عدة). البنية المعتمدة: ${structureDescription}

## السياق:
- المستوى: ${level}
- المادة: ${combined.isCombined ? "التاريخ والجغرافيا (مشترك)" : subject}
- عدد المتعلمين: ${input.learnerCount ?? 32}

${officialSpec}

## الوضعيات التي دُرست فعلاً (مصدر الأسئلة — لا تخرج عنها):
${situationsText}
${suggestedText}
${missingNote}
${insights}

${skeleton}

## قواعد صارمة (مطابقة للنموذج الرسمي):
1. **صياغة الوضعيات**: كل بند «وضعية» — تبدأ بـ«الوضعية الأولى/الثانية/الثالثة:» ثم النقاط بين قوسين.
2. **الوضعيات البسيطة (الجزء الأول)**: كل بند وحدة كاملة: معطى واحد من **المكتسبات المقررة** (حقل text: مورد مسمّى — مفهوم/مصطلح/واقعة/تعريف/تاريخ) + تعليمة واحدة (instruction) + مورد مسمّى من عناصر التعلم. **الجزء الأول بلا سند إطلاقًا: لا حقل document ولا نص وثيقة.** ممنوع سؤال بلا معطى أو لصق عنوان الوضعية.
2-ب. **الأدوار التعليمية إلزامية — لا تُستبدل ولا تُدمج ولا يتغيّر ترتيبها** (هي أساس تنويع الورقة، ونقاطها من القاعدة الرسمية):
   - **معرفي** («bloom: remember», «type: short»): استرجاع/تعريف/تسمية تواريخ ومصطلحات. لا تحليل ولا رأي هنا.
   - **فهم — تصنيف في جدول** («bloom: understand», «type: matching»): **يجب أن يحمل «pairs»** (٣ إلى ٥ أزواج على الأقل ٣)، يسارها عنصر مسمّى من المكتسبات، ويمينها خاناته/فئته. **الجدول ليس زينة**: الفئات حقيقية من الدرس (تضاريس/أقاليم مناخية/أحداث/مفاهيم…). «answerTable.headers» = أسماء الفئات و«rows» = العناصر المصنَّفة. **ممنوع «pairs: []»** وممنوع أن يحمل السؤال إجابته داخل «instruction».
   - **قيمي — موقف معلَّل** («bloom: evaluate», «type: analytical»، للتاريخ 4م والمدنية): تعليمة تطلب **موقفًا** من قضية في المعطى لا مجرد شرح؛ والإجابة تُفصّل الموقف + موردين من الدرس على شبكة «answerTable». **ممنوع سؤال قيمي بصيغة «اذكر» أو «عدّد».**
2-ج. **النوع يطابق الفعل**: «matching» لا يُستعمل إلا لتصنيف/مطابقة في جدول؛ «short» للاسترجاع المباشر؛ «analytical» للتعليل والموقف؛ «integration» للإدماج وحده.
3. **الوضعية الإدماجية (الجزء الثاني)**: بنية إلزامية — املأ الحقول المنفصلة: "context" (سياق واقعي **جديد**: حدث أو تقرير أو موقف من محيط المتعلَّم — لا تنسخ وضعية الدرس) و"sources" (**سندان من المعطيات المعرفية المقررة**: واقعة أو رقم أو تعريف من مكتسبات الوضعية) و"instruction" (التعليمة). اجعل "text" جملة توجيهية غير فارغة؛ لا تضع السياق والسند كله فيه.
4. **كل وضعية من الوضعيات المدروسة فعلاً** في القائمة أعلاه — لا اختراع.
5. **مطابقة المادة**: وضعيات التاريخ من التاريخ حصرًا، والجغرافيا من الجغرافيا حصرًا.
6. **النقاط**: ${pointSummary} — المجموع ${combined.totalPoints}ن بالضبط. لا تنقل توزيع 4AM إلى المستويات 1-3، ولا بنية التاريخ والجغرافيا إلى التربية المدنية.
7. **السندات — من بنوك السندات لا من مواد الدرس**: أعط الأولوية لـ«سندات ملائمة مقترحة» أعلاه (انقل نصها وoriginها حرفيًا كما وردا)، ثم للمضامين المعرفية. **ممنوع نقل نص من «نصوص الدرس — مرجع للمضمون» أو «تعليمات المذكرة» أو أي مقتطف من وثيقة الدرس أو المذكرة إلى الورقة** — هذه مرجع لك وحدك لتعرف ما درسه القسم. لا تختلق جريدة أو موقعًا أو رقم صفحة. إن لم تجد سندًا مقترحًا فـ origin: «الكتاب المدرسي».
8. **التعليمة**: تعليمة الإدماج تبدأ بـ«اعتمادًا على السندين ومكتسباتك القبلية» وتحدد عدد الأسطر؛ وتعليمة الوضعية البسيطة فعل مباشر (حدّد/أكمل/علّل/قيّم).
8-ب. **تعليمة واحدة لكل مطلب**: لا تجمع مطلبين متناقضين في فعل واحد. حالات مرجعية (خلل ورقة 2026-11-25):
   - سؤال رسالة بولينياك 1830: «اشرح الهدف الحقيقي المباشر والهدف غير المباشر المعلن» ← مزيج ركيك (أربعة محدِّدات). الصواب: «حدّد الهدف المعلن (الظاهر) لرسالة بولينياك، ثم الهدف الخفي (الحقيقي) من احتلال الجزائر».
   - لا تسمِّ الهدف الخفي «معلنًا» في الإجابة؛ المعلن هو ما نُشر للرأي العام، والخفي هو الأطماع الاستعمارية.
   - التوازن: لا تُفرد لسؤال تذكّر (سمِّ/عدّد) وزنًا أكبر من سؤال تحليل/تقويم في السنة الرابعة.
9. **عناصر التعلم**: إن وُجدت «عناصر التقويم المختارة» فاجعل كل وضعية بسيطة تسأل عن عنصر مسمّى منها (لا نقاط «……» ولا مصطلحات عامة). وضعية الإدماج توظّف عنصرين على الأقل من القائمة في السياق والتعليمة والسند.
10. **السؤال لا يحمل إجابته**: لا تكتب تعريف المورد أو بياناته التفصيلية داخل نص السؤال أو التعليمة — المعطى اسم أو رقم موجز، والتعريف الكامل في حقل الإجابة وحده.
10. **الإجابة النموذجية**: جملة أو عناصر من محتوى العنصر نفسه — بلا قالب فارغ.
11. **بلوم — نفّذ الهيكل حرفيًا**: لا تغيّر نقاط أي بند ولا وسم bloom ولا «type» في JSON أعلاه؛ الأدوار والبصمة محسوبة من القاعدة الرسمية. صغ النص ليُطابق الوسم: تذكر=استرجاع مصطلح/تاريخ؛ فهم=شرح/تصنيف في جدول؛ تطبيق=توظيف في مثال؛ تحليل=علاقات في سند؛ تقويم=حكم معلل؛ تركيب=فقرة إدماج. **أي إبدال بين دورين يُفسد توزيع النقاط على مستويات بلوم ويُعلَّم المخرَج للمراجعة.**
12. **معيار المفتش في الصياغة لا في الزينة**: كل مطلب تعليمة واحدة؛ الإدماج يوظف موردَين **مكتسبَين** في سياق حياة جديد؛ أجب بعناصر قابلة لسلّم تصحيح؛ يسير وآخر أعلى. ليس تقسيم دليل 2018 موارد/كفاءات.`,
  };
}
