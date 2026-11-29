import { levelDifferentiationNote } from "@/data/methodology-profiles";
import { PEDAGOGUE_SYSTEM, lessonContextText, socialStudiesGuidance, noMixRuleText, type PromptSpec } from "./base";
import { ASSESSMENT_CRITERIA } from "@/data/pedagogy";
import type { LessonMeta } from "@/schemas/lesson";
import { buildOfficialExamSpec, getCombinedExamStructure } from "@/data/assessment-rules";
import { rolesPromptBlock, integrationBloom, INTEGRATION_INSTRUCTION } from "./exam-simple-roles";
import { getCompetencyData } from "@/data/competencies";
import { levelShortFromName } from "@/lib/strategies/recommend";
import { bemExamplesForTopic, BEM_STRUCTURE_GUIDE } from "@/data/bem-exams";
import { verifiedFactsPromptSection, knowledgeGrounding } from "@/data/verified-facts";
import { curriculumContentPrompt } from "@/data/curriculum-content";
import type { ActivitiesInput } from "@/schemas/activities";
import type { AssessmentInput } from "@/schemas/assessment";
import type { RubricInput } from "@/schemas/rubric";

/** الكفاءتان الرسميتان من المخطط السنوي — تُلحق بكل مولد ثانوي لضمان الترابط */
function officialCompetencyLine(meta: LessonMeta): string {
  const official = getCompetencyData(levelShortFromName(meta.level), meta.subject, meta.unit ?? "");
  if (!official.comprehensive && !official.final && !meta.domain) return "";
  const lines = [
    official.final ? `- الكفاءة الختامية للمقطع (رسمية من المخطط): ${official.final}` : "",
    !official.final && meta.domain ? `- الكفاءة الختامية للمقطع: ${meta.domain}` : "",
    official.comprehensive ? `- الكفاءة الشاملة للمادة (رسمية): ${official.comprehensive}` : "",
  ].filter(Boolean);
  return `\n## الكفاءات المرجعية (إلزامي ربط كل نشاط/سؤال بها):\n${lines.join("\n")}\n`;
}

/* ---------- بطاقة التعلم النشط ---------- */

export function buildActiveCardPrompt(input: {
  meta: LessonMeta;
  strategy: string;
  objective: string;
}): PromptSpec {
  return {
    system: PEDAGOGUE_SYSTEM,
    version: "active-card-v4",
    user: `أنشئ بطاقة تعلم نشط مستقلة قابلة للطباعة.

الدرس:
${lessonContextText(input.meta)}
${officialCompetencyLine(input.meta)}
${noMixRuleText(input.meta)}

الاستراتيجية: ${input.strategy}
الهدف من النشاط: ${input.objective || "حدّد هدفًا مناسبًا"}

أعد JSON:
{
  "strategy": "اسم الاستراتيجية بالعربية",
  "objective": "...",
  "durationMin": 30,
  "learnerCount": ${input.meta.learnerCount ?? 30},
  "grouping": "طريقة تشكيل المجموعات بدقة",
  "tools": ["..."],
  "teacherInstructions": ["تعليمات خطوة بخطوة للأستاذ"],
  "learnerInstructions": ["تعليمات واضحة للمتعلمين"],
  "steps": [{ "title": "...", "description": "...", "durationMin": 5 }],
  "promptingQuestions": ["أسئلة محفزة للتفكير"],
  "outcomes": ["نواتج التعلم المتوقعة"],
  "assessment": "طريقة تقويم النشاط",
  "whyThisLesson": "لماذا تناسب هذه الاستراتيجية هذا الدرس تحديدًا — من طبيعة وضعيته ومادته ومستوى متعلميه",
  "lessonApplication": "كيف تُطبَّق الاستراتيجية على هذا الدرس بالذات — مثال تطبيقي ملموس من مضمونه لا كلام عام",
  "watchouts": ["نقطة انتباه أو خطأ محتمل أثناء التنفيذ مع طريقة تفاديه"]
}
اجعل مجموع زمن الخطوات قريبًا من durationMin، وعدد الخطوات من 3 إلى 5.
البطاقة مرجع مستقل يعتمد وحده: whyThisLesson وlessonApplication يجب أن يذكرا اسم الدرس ومضمونه تحديدًا لا عبارات عامة.`,
  };
}

/* ---------- الخريطة الذهنية ---------- */

export function buildMindMapPrompt(input: { meta: LessonMeta }): PromptSpec {
  return {
    system: PEDAGOGUE_SYSTEM,
    version: "mind-map-v3",
    user: `أنشئ خريطة ذهنية لمفاهيم الدرس. ممنوع إرجاع HTML — بنية JSON فقط.

الدرس:
${lessonContextText(input.meta)}
${officialCompetencyLine(input.meta)}
${noMixRuleText(input.meta)}

أعد JSON:
{
  "title": "عنوان الخريطة",
  "root": "المفهوم المركزي",
  "branches": [
    { "title": "محور رئيسي", "children": ["فكرة فرعية", "فكرة فرعية", "فكرة فرعية"] }
  ]
}
اجعل عدد الفروع من 4 إلى 6، وكل فرع يحمل من 2 إلى 4 أفكار فرعية قصيرة (3-8 كلمات).`,
  };
}

/* ---------- الأنشطة ---------- */

export function buildActivitiesPrompt(input: {
  meta: LessonMeta;
  options: ActivitiesInput;
}): PromptSpec {
  return {
    system: PEDAGOGUE_SYSTEM,
    version: "activities-v3",
    user: `أنشئ ${input.options.count} أنشطة صفية.

الدرس:
${lessonContextText(input.meta)}
${officialCompetencyLine(input.meta)}
${noMixRuleText(input.meta)}

القيود: مستوى الصعوبة ${input.options.difficulty}، الزمن الكلي المتاح ${input.options.durationMin} دقيقة، عدد المتعلمين ${input.options.learnerCount}.
${input.options.types.length ? `الأنواع المطلوبة: ${input.options.types.join(", ")}` : "نوّع بين الأنواع."}
${input.options.objective ? `الهدف المستهدف: ${input.options.objective}` : ""}

أنواع النشاط المسموحة (type): individual, pair, group, oral, written, digital, research, problem_situation, document_study, map_analysis, image_analysis, table_analysis, discussion, role_play

أعد JSON:
{ "items": [{
  "type": "group",
  "title": "عنوان النشاط",
  "objective": "الهدف من النشاط",
  "difficulty": "easy|medium|hard",
  "durationMin": 15,
  "grouping": "طريقة التجميع",
  "materials": ["..."],
  "instructions": "تعليمات النشاط كاملة قابلة للتوزيع",
  "answerKey": "عناصر الإجابة أو فارغ"
}] }`,
  };
}

/* ---------- التقويم / الاختبار ---------- */

export async function buildAssessmentPrompt(input: {
  meta: LessonMeta;
  options: AssessmentInput;
}): Promise<PromptSpec> {
  const { options } = input;
  const social = socialStudiesGuidance(input.meta.subject) + "\n" + ASSESSMENT_CRITERIA;
  /* حلقة مغلقة: التقويم يُصمَّم بالمعايير الأربعة التي يصحّح بها مساعد التصحيح */
  const criterionTagging =
    "- وسِم كل سؤال بحقل criterion بأحد المعايير الرسمية الأربعة: relevance (الوجاهة) / tools (أدوات المادة) / coherence (الانسجام) / mastery (الإتقان)، ووزّع النقاط لتغطي المعايير الأربعة كلها.\n" +
    `- تمايز المستوى: ${levelDifferentiationNote(input.meta.level)}`;

  // التقويم التحصيلي (نهاية المقطع) — البنية الرسمية من دليل 2018
  if (options.kind === "exam") {
    const officialSpec = buildOfficialExamSpec({
      level: input.meta.level,
      subject: input.meta.subject,
      segment: input.meta.unit,
      situations: input.meta.sequence,
    });
    const combined = getCombinedExamStructure(input.meta.level, input.meta.subject);
    // وضع BEM: للسنة الرابعة نحقن وضعيات الشهادة الحقيقية (نفس الموضوع أولًا) والبنية الرسمية
    const isBemLevel = /الرابعة|4/.test(input.meta.level ?? "");
    const bemExamples = isBemLevel
      ? bemExamplesForTopic(input.meta.subject, input.meta.sequence || input.meta.title, 2)
      : [];
    const bemText =
      bemExamples.length > 0
        ? `\n${BEM_STRUCTURE_GUIDE}\n\n## وضعيات إدماجية حقيقية من امتحانات BEM (اقتدِ بأسلوبها وبنيتها — لا تنسخها):\n${bemExamples
            .map(
              (b) =>
                `دورة ${b.year} (${b.subject}): «${b.context}» — السندات: ${b.sources.slice(0, 160)}… — التعليمة: ${b.instruction.slice(0, 120)}`,
            )
            .join("\n")}\n`
        : "";
    const isBemLevel2 = /الرابعة|4/.test(input.meta.level ?? "");
    const examTitle = combined.isCombined
      ? "التقويم التحصيلي في مادة: التاريخ والجغرافيا"
      : "التقويم التحصيلي في مادة: التربية المدنية";
    const memoContent = curriculumContentPrompt({
      topic: input.meta.sequence || input.meta.title,
      subject: input.meta.subject,
      level: input.meta.level,
    });
    const groundingText = knowledgeGrounding({
      topic: input.meta.sequence || input.meta.title,
      subject: input.meta.subject,
      level: input.meta.level,
    });
    const factsText = verifiedFactsPromptSection(input.meta.subject);
    /* سياق الأستاذ والمواصفة البيداغوجية يُحقنهما عقد التوليد الموحد
       (generator-pipeline) بوصف exam دائمًا — قيود المستويات 1-3
       واردة في مواصفة exam نفسها، فلا حاجة لاختيار مواصفة أخرى هنا. */
    return {
      system: PEDAGOGUE_SYSTEM,
      version: "assessment-v7-pipeline",
      user: `${memoContent}\n${groundingText}\n${factsText}
${noMixRuleText(input.meta)}
أنشئ **التقويم التحصيلي** بعنوان الميدان فقط (مادة بلا مقطع وبلا عنوان درس بين علامات اقتباس).

الدرس:
${lessonContextText(input.meta)}

${officialSpec}

${isBemLevel2
  ? "السنة الرابعة: يمكنك تضمين وضعية إدماجية واحدة (تدريب BEM)."
  : "**المستويات 1-3: لا وضعية إدماجية في الفرض — أسئلة مباشرة فقط** (تحديد، تعريف، اختيار، فراغ، توصيل)."}

${rolesPromptBlock(input.meta.level, combined.subjects.map((x) => x.name))}

أعد JSON:
{ "kind": "exam", "title": "${examTitle}", "instructions": "تعليمات عامة موجزة للتلميذ", "durationMin": ${combined.durationMin}, "totalPoints": ${combined.totalPoints}, "questions": [ ... ] }

**بنية كل سؤال إلزاميًا — انسخ الأدوار أعلاه حرفيًا (النوع والنقاط وبلوم):**
- دور معرفي: { "subject": "...", "part": 1, "type": "short", "text": "المعطى المسمّى", "instruction": "التعليمة", "points": ..., "bloom": "remember", "answer": "..." }
- دور تصنيف في جدول: { "subject": "...", "part": 1, "type": "matching", "text": "...", "instruction": "...", "points": ..., "bloom": "understand", "pairs": [{"left": "...", "right": "..."} ×3 على الأقل], "answerTable": {"headers": ["الفئة","العناصر"], "rows": [["...","..."]]}, "answer": "..." }
- دور قيمي (4م): { "subject": "...", "part": 1, "type": "analytical", "text": "القضية", "instruction": "خذ موقفًا... مُعلَّلًا بمورد", "points": 1, "bloom": "evaluate", "answerTable": {"headers": ["عنصر الإجابة","النقطة"], "rows": [["موقف + تعليل بمورد","1"]]}, "answer": "..." }
${isBemLevel2 ? `- وضعية إدماج (لكل مادة، للسنة الرابعة): { "subject": "...", "part": 2, "type": "integration", "context": "سياق واقعي جديد", "sources": [{"label":"السند 1","text":"...","origin":"..."},{"label":"السند 2",...}], "instruction": "${INTEGRATION_INSTRUCTION}", "points": ..., "bloom": "${integrationBloom(input.meta.level, combined.subjects[0]!.name)}", "answer": "..." }` : ""}

**ممنوع:** سؤال تصنيف بـ"pairs": [] · سؤال قيمي بصيغة «اذكر/عدّد» · وضعية بسيطة بلا معطى مسمّى · تغيير نوع أو نقاط أي دور · حذف الدور القيمي في التاريخ للسنة الرابعة.
${combined.isCombined
  ? `الورقة واحدة تجمع المادتين: التاريخ أولًا (${combined.subjects[0]!.rule.subjectPoints} نقطة) ثم الجغرافيا (${combined.subjects[1]!.rule.subjectPoints} نقطة).`
  : `اختبار مدنية مستقل 20 نقطة.`}
اجعل مجموع points يساوي ${combined.totalPoints} بالضبط.${bemText}${social}\n${criterionTagging}`,
    };
  }

  return {
    system: PEDAGOGUE_SYSTEM,
    version: "assessment-v4-grounded",
    user: `أنشئ تقويمًا تكوينيًا في الدرس.\n${knowledgeGrounding({ topic: input.meta.sequence || input.meta.title, subject: input.meta.subject, level: input.meta.level })}\n${verifiedFactsPromptSection(input.meta.subject)}

الدرس:
${lessonContextText(input.meta)}
${noMixRuleText(input.meta)}

القيود:
- عدد الأسئلة: ${options.questionCount}
- مجموع النقاط: ${options.totalPoints} بالضبط (وزّعها على الأسئلة)
- المدة: ${options.durationMin} دقيقة
- الصعوبة العامة: ${options.difficulty}
- مستوى بلوم الأقصى المستهدف: ${options.bloom}
${options.types.length ? `- أنواع الأسئلة المطلوبة: ${options.types.join(", ")}` : "- نوّع أنواع الأسئلة."}

أنواع الأسئلة المسموحة (type): mcq, true_false, matching, ordering, fill_blank, short, analytical, integration

أعد JSON:
{ "kind": "${options.kind}", "title": "...", "instructions": "تعليمات عامة للمتعلم", "durationMin": ${options.durationMin}, "questions": [
  { "type": "short", "text": "...", "document": "نص السند/الوثيقة إن وجدت (اختياري)", ... },
  { "type": "mcq", "text": "...", "options": [{"text":"...","isCorrect":true},{"text":"...","isCorrect":false}], "answer": "الحل الصحيح مع تعليل قصير", "points": 2, "bloom": "remember", "difficulty": "easy" },
  { "type": "true_false", "text": "...", "answer": "صح/خطأ مع التعليل", "points": 1, "bloom": "understand", "difficulty": "easy" },
  { "type": "matching", "text": "...", "pairs": [{"left":"...","right":"..."}], "answer": "...", "points": 4, "bloom": "understand", "difficulty": "medium" },
  { "type": "fill_blank", "text": "نص فيه فراغ ______ ", "answer": "الكلمات الناقصة", "points": 2, "bloom": "remember", "difficulty": "easy" },
  { "type": "ordering", "text": "...", "orderItems": ["عنصر","عنصر"], "correctOrder": ["الترتيب الصحيح"], "answer": "...", "points": 2, "bloom": "understand", "difficulty": "medium" },
  { "type": "short", "text": "...", "answer": "عناصر الإجابة", "points": 2, "bloom": "apply", "difficulty": "medium" },
  { "type": "analytical", "text": "...", "answer": "...", "points": 3, "bloom": "analyze", "difficulty": "hard" },
  { "type": "integration", "text": "وضعية إدماجية كاملة...", "answer": "معايير التقويم", "points": 5, "bloom": "synthesize", "difficulty": "hard" }
] }
اجعل مجموع points يساوي ${options.totalPoints} بالضبط. لسؤال mcq ضع خيارًا صحيحًا واحدًا على الأقل. املأ فقط الحقول المناسبة لكل نوع سؤال والبقية مصفوفات فارغة.${social}\n${criterionTagging}`,
  };
}

/* ---------- شبكة التقييم ---------- */

export function buildRubricPrompt(input: RubricInput, meta?: LessonMeta): PromptSpec {
  return {
    system: PEDAGOGUE_SYSTEM,
    version: "rubric-v3-official",
    user: `أنشئ شبكة تقييم (شبكة مراقبة الوضعية الإدماجية).

المهمة المقيَّمة: ${input.task}
المستوى: ${input.level || "عام"}
الكفاءة: ${input.competency || "غير محددة"}
عدد المعايير: ${input.criteriaCount}${meta ? noMixRuleText(meta) : ""}

## المعايير الرسمية الإلزامية (ابدأ بها بالترتيب):
1. **الملاءمة مع الوضعية** — فهم التعليمة واحترام مضمونها والشكل المطلوب (أسطر/منتج)
2. **الاستعمال السليم لأدوات المادة ومفاهيمها** — توظيف المصطلحات والأدوات المنهجية للمادة
3. **الانسجام** — مقدمة، عرض مرتب، خاتمة؛ تسلسل منطقي للأفكار
4. **الإتقان** — سلامة اللغة، نظافة الورقة، مقروئية الخط، احترام الزمن
إن كان العدد المطلوب أكبر من 4 فأضف معايير تخدم هذه المادة تحديدًا (توظيف السندات، المشاركة الفاعلة...) — لكن لا تحذف ولا تعدّل أسماء المعايير الأربعة الرسمية.

أعد JSON:
{ "task": "...", "level": "...", "competency": "...", "criteria": [
  { "name": "اسم المعيار", "weight": 1, "levels": {
      "excellent": "وصف مستوى ممتاز",
      "very_good": "وصف جيد جدًا",
      "good": "وصف جيد",
      "needs_improvement": "وصف يحتاج تحسينًا"
  } }
] }
اجعل الأوصاف محددة وقابلة للملاحظة والقياس، ومتدرجة فعليًا في الجودة، ومرتبطة بمهمة الوضعية نفسها (لا أوصافًا عامة).`,
  };
}

/* ---------- الوضعية التعليمية التعلمية ---------- */

export function buildLearningSituationPrompt(input: {
  anchor: { level: string; subject: string; unit?: string; lessonTitle?: string };
  competency?: string;
  objectives?: string[];
  durationMin?: number;
  /** P8.1: سياق الجدول الأسبوعي (القسم/اليوم/الحصة) — اختياري */
  timetableContext?: { section: string; day: string; timeSlot: string } | null;
}): PromptSpec {
  const { anchor } = input;
  const objectives = input.objectives ?? [];
  return {
    system: PEDAGOGUE_SYSTEM,
    version: "learning-situation-v2",
    user: `أنشئ وضعية تعليمية تعلمية (وضعية-مشكلة) للدرس.

السياق الدراسي:
- المستوى: ${anchor.level}
- المادة: ${anchor.subject}
${anchor.unit ? `- المقطع: ${anchor.unit}\n` : ""}${anchor.lessonTitle ? `- الدرس: «${anchor.lessonTitle}»\n` : ""}${input.competency ? `- الكفاءة المستهدفة: ${input.competency}\n` : ""}${objectives.length > 0 ? `- الأهداف المرتبطة:\n${objectives.map((o) => `  - ${o}`).join("\n")}\n` : ""}${input.timetableContext ? `\nالسياق الزمني (من الجدول الأسبوعي):
- القسم: ${input.timetableContext.section}
- اليوم: ${input.timetableContext.day} — الحصة: ${input.timetableContext.timeSlot}
- صُغ الوضعية بضمير المتعلمين في هذا القسم تحديدًا\n` : ""}
قواعد صارمة:
- **العنوان = عنوان الدرس الرسمي «${anchor.lessonTitle ?? anchor.subject}»** — لا تخترع عنوانًا من السياق
- السياق من واقع المتعلم الجزائري (حياته اليومية، محيطه، ولايته) — لا قصص عامة
- ≤ 5 أسطر للسياق ثم مشكلة دافعة للتعلم
- التعليمة بفعل إجرائي واضح (حدد، قارن، علل، أنجز...)
- **عناصر المنتوج المقترح**: 2 إلى 4 عناصر قابلة للتقويم كل عنصر على حدة (جدول، فقرة، خريطة...) — لا نصًا واحدًا عامًا
- قابلة للإنجاز في ${input.durationMin ?? 30} دقيقة
- مرتبطة بالدرس تحديدًا — ليست وضعية أي درس آخر

أعد JSON:
{
  "docType": "learning_situation",
  "title": "«${anchor.lessonTitle ?? "عنوان الدرس الرسمي"}»",
  "context": "السياق الواقعي (≤ 5 أسطر)",
  "problem": "المشكلة/السند الدافع للتعلم",
  "instruction": "التعليمة الإجرائية للمتعلم",
  "expectedOutput": "الإنتاج المنتظر (خلاصة موجزة)",
  "productElements": ["عنصر منتوج 1 قابل للتقويم", "عنصر منتوج 2", "عنصر منتوج 3"],
  "objectives": [${objectives.length > 0 ? '"الأهداف المستهدفة كما وردت"' : '"الهدف الأساسي للوضعية"'}],
  "competency": "${input.competency ?? ""}",
  "durationMin": ${input.durationMin ?? 30},
  "successCriteria": ["معيار نجاح قابل للملاحظة", "معيار ثانٍ", "معيار ثالث"]
}`,
  };
}
