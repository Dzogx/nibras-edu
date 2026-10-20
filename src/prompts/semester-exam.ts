import { PEDAGOGUE_SYSTEM, type PromptSpec } from "./base";
import { buildOfficialExamSpec, getCombinedExamStructure, semesterLabels, SIMPLE_QUESTION_PATTERNS } from "@/data/assessment-rules";

/* ============================================================
 * مولّد التقويم التحصيلي التلقائي
 * يجمع من مذكرات الأستاذ المعتمدة + تصحيحاته المحفوظة
 * الوضعيات المدروسة فعلاً ويولّد منها اختباراً رسمياً كاملاً
 * ============================================================ */

import type { ExamSourcePack } from "@/services/exam-source-pack";
import { formatExamSourcePackForPrompt } from "@/services/exam-source-pack";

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

/** هيكل أمثلة الموجّه يُشتق من القاعدة الفعلية للمستوى/المادة؛
 * يمنع تسرب بنية 4AM (13+7) إلى 1-3AM أو بنية التاريخ إلى المدنية. */
function distributeIntegerPoints(total: number, count: number): number[] {
  const base = Math.floor(total / count);
  const remainder = total % count;
  return Array.from({ length: count }, (_, i) => base + (i < remainder ? 1 : 0));
}

function bloomForPattern(subjectKey: string, index: number): string {
  const pats = SIMPLE_QUESTION_PATTERNS[subjectKey] ?? [];
  return pats[Math.min(index, Math.max(0, pats.length - 1))]?.bloom ?? "understand";
}

function simpleSituationSpec(subjectKey: string, index: number, points: number, name: string): Record<string, unknown> {
  const base = { subject: name, part: 1, points, bloom: bloomForPattern(subjectKey, index), answer: "[إجابة نموذجية من محتوى الوضعية المدروسة فقط]" };
  if (subjectKey === "التاريخ") {
    if (index === 0) {
      return { ...base, type: "short", text: "حدد أحداث التواريخ التالية (من الوضعية المدروسة، بلا اختراع تاريخ): …… – …… – ……" };
    }
    if (index === 1) {
      return {
        ...base,
        type: "short",
        text: "أكمل الجدول بما يناسب:",
        answerTable: {
          headers: ["العنصر", "……", "……"],
          rows: [["……", "........................", "........................"], ["……", "........................", "........................"]],
        },
      };
    }
    return {
      ...base,
      type: "analytical",
      text: "نص قصير من الوضعية المدروسة (واقعة/مقاومة/حدث).",
      instruction: "المطلوب: ما تقييمك لذلك، معللا إجابتك؟",
    };
  }
  if (subjectKey === "الجغرافيا") {
    if (index === 0) {
      return { ...base, type: "short", text: "عرّف مصطلحين فقط مما يلي (من مفاهيم الوضعية): …… – …… – ……" };
    }
    return {
      ...base,
      type: "analytical",
      text: "إليك جدولا/مبيانا يمثل تطورا مرتبطا بالوضعية المدروسة.",
      answerTable: { headers: ["السنة", "……", "……"], rows: [["……", "……", "……"]] },
      instruction: "المطلوب: علّق على الجدول ووضّح أسباب هذا التطور.",
    };
  }
  if (index === 0) return { ...base, type: "short", text: "عرّف المصطلحين الآتيين من الوضعية المدروسة." };
  if (index === 1) {
    return {
      ...base,
      type: "short",
      text: "أكمل الجدول بما يناسب:",
      answerTable: { headers: ["المفهوم", "التعريف"], rows: [["……", "........................"]] },
    };
  }
  return { ...base, type: "analytical", text: "موقف قصير من محيط المتعلم له صلة بالوضعية.", instruction: "المطلوب: بيّن الإجراء المناسب معللا." };
}

function buildExamSkeleton(level: string, subject: string): string {
  const combined = getCombinedExamStructure(level, subject);
  const questions: string[] = [];
  for (const { name, rule } of combined.subjects) {
    const isBEM = /الرابعة|4AM/.test(level);
    const simpleCount = combined.isCombined
      ? isBEM
        ? rule.blueprint.part1MinQuestions
        : Math.min(3, rule.blueprint.part1MaxQuestions)
      : 4; // المدنية: أربع وضعيات بسيطة
    const simplePoints = distributeIntegerPoints(rule.blueprint.part1Points, simpleCount);
    const subjectKey = /جغراف/.test(name) ? "الجغرافيا" : /مدني/.test(name) ? "التربية المدنية" : "التاريخ";
    simplePoints.forEach((points, i) => {
      questions.push(JSON.stringify(simpleSituationSpec(subjectKey, i, points, name)));
    });
    questions.push(JSON.stringify({
      subject: name,
      part: 2,
      points: rule.blueprint.part2Points,
      type: "integration",
      bloom: "synthesize",
      text: "اعتمادًا على السياق والسندات، أجب عن التعليمة.",
      context: "[سياق واقعي مربوط بوضعية مدروسة؛ لا تختلق واقعة]",
      sources: [
        { label: "السند 1", text: "[نص موثّق من الحزمة/الكتاب]", origin: "[الكتاب والصفحة إن وُجدت؛ وإلا: غير متوفر في المرجع المستخدم]" },
        { label: "السند 2", text: "[سند ثانٍ موثّق من نفس الحزمة]", origin: "[المصدر المذكور أعلاه فقط]" },
      ],
      instruction: "اعتمادًا على السندات ومكتسباتك القبلية، حرر فقرة من 6 إلى 8 أسطر.",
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
  /** متوسط أضعف معيار عام (من لوحة القسم) */
  overallWeakest?: string;
  /** عدد المتعلمين */
  learnerCount?: number;
}): PromptSpec {
  const { level, subject, semester, situations } = input;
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
  const skeleton = buildExamSkeleton(level, subject);
  const pointSummary = combined.subjects
    .map(({ name, rule }) => `${name}: ${rule.blueprint.part1Points}ن بسيط + ${rule.blueprint.part2Points}ن إدماج`)
    .join("؛ ");
  const structureDescription = combined.isCombined
    ? "ورقة واحدة مشتركة: التاريخ ثم الجغرافيا، ولكل مادة وضعيات بسيطة ووضعية إدماجية."
    : "اختبار مستقل في التربية المدنية: وضعيات بسيطة ثم وضعية إدماجية واحدة.";

  return {
    system: PEDAGOGUE_SYSTEM,
    version: "semester-exam-v6-plan-bloom",
    user: `أنشئ **التقويم التحصيلي ${semLabel}** الرسمي — من وضعيات دُرست فعلاً في أقسام هذا الأستاذ. البنية المعتمدة: ${structureDescription}

## السياق:
- المستوى: ${level}
- المادة: ${combined.isCombined ? "التاريخ والجغرافيا (مشترك)" : subject}
- عدد المتعلمين: ${input.learnerCount ?? 32}

${officialSpec}

## الوضعيات التي دُرست فعلاً (مصدر الأسئلة — لا تخرج عنها):
${situationsText}
${missingNote}
${insights}

${skeleton}

## قواعد صارمة (مطابقة للنموذج الرسمي):
1. **صياغة الوضعيات**: كل بند «وضعية» — تبدأ بـ«الوضعية الأولى/الثانية/الثالثة:» ثم النقاط بين قوسين.
2. **الوضعيات البسيطة (الجزء الأول)**: أنواع متنوعة — تحديد أحداث تواريخ، إكمال جدول، تقييم معلل، تعريف مصطلحات، التعليق على مبيان. لا تقتصر على نوع واحد.
3. **الوضعية الإدماجية (الجزء الثاني)**: بنية إلزامية — املأ الحقول المنفصلة: "context" (السياق) و"sources" (مصفوفة السندات) و"instruction" (التعليمة). اجعل "text" جملة توجيهية غير فارغة؛ لا تضع السياق والسند كله فيه.
4. **كل وضعية من الوضعيات المدروسة فعلاً** في القائمة أعلاه — لا اختراع.
5. **مطابقة المادة**: وضعيات التاريخ من التاريخ حصرًا، والجغرافيا من الجغرافيا حصرًا.
6. **النقاط**: ${pointSummary} — المجموع ${combined.totalPoints}ن بالضبط. لا تنقل توزيع 4AM إلى المستويات 1-3، ولا بنية التاريخ والجغرافيا إلى التربية المدنية.
7. **المصادر**: لا تختلق جريدة أو موقعًا أو رقم صفحة. انقل السند من «سندات/وثائق» و«مصادر مذكورة» أعلاه حرفيًا أو باختصار أمين، وضع origin من المصدر المذكور (مثل الكتاب المدرسي والصفحة). إن لم يوجد نص موثّق اترك origin: «غير متوفر في المرجع المستخدم» ولا تخترع محتوى.
8. **التعليمة**: تبدأ بـ«اعتمادًا على السندات ومكتسباتك القبلية» وتحدد عدد الأسطر.
9. **عناصر التعلم**: إن وُجدت «عناصر التقويم المختارة» فاجعل كل وضعية بسيطة تسأل عن عنصر مسمّى منها (لا نقاط «……» ولا مصطلحات عامة). وضعية الإدماج توظّف عنصرين على الأقل من القائمة في السياق والتعليمة والسند.
10. **الإجابة النموذجية**: جملة أو عناصر من محتوى العنصر نفسه — بلا قالب فارغ.
11. **بلوم ودليل 2018**: كل سؤال يحمل حقل "bloom" حسب العملية العقلية الفعلية لا فعل الأمر وحده. شبكة العمل هنا: 12ن للمستويات الدنيا (تذكر/فهم/تطبيق) و8ن للعليا (تحليل/تقويم/تركيب) من أصل 20. الإدماج من العليا. لا تختبر كفاءة غير الواردة في الحزمة.
12. **معيار المفتش**: صدق الارتباط بالتعلّمات، تدرج معرفي، فروق فردية (سهل ومتفوق)، تعليمة واحدة واضحة، سلم عناصر إجابة، إدماج يوظف موارد لا استظهارًا. هذا غير تقسيم دليل 2018 «موارد 40٪ / كفاءات 60٪».`,
  };
}
