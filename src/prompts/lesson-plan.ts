import { PEDAGOGUE_SYSTEM, lessonContextText, socialStudiesGuidance, noMixRuleText, type PromptSpec } from "./base";
import { buildPedagogicalPrompt } from "@/data/pedagogy";
import { getCompetencyData } from "@/data/competencies";
import { levelShortFromName } from "@/lib/strategies/recommend";
import { referenceSituationExamples } from "@/data/reference-situations";
import { verifiedFactsPromptSection, knowledgeGrounding } from "@/data/verified-facts";
import { curriculumContentPrompt } from "@/data/curriculum-content";
import { regionPromptText } from "@/data/regions";
import { suggestedBankResources } from "@/data/resource-bank";
import type { Competency, LessonMeta, ObjectivesSet } from "@/schemas/lesson";
import { memoBodyPromptSection } from "@/services/kit-content";
import { teacherContextPromptSection, buildTeacherContext } from "@/services/teacher-context";
import { specPromptSection, DOCUMENT_SPECS } from "@/services/pedagogical-spec";

const VERSION = "lesson-plan-v4";

export async function buildLessonPlanPrompt(input: {
  meta: LessonMeta;
  objectives: ObjectivesSet;
  competency: Competency;
  strategy: string;
  methodology?: { methodologyTitle: string; steps: string[]; terms: string[]; values: string[]; supports: string[]; realityLink: string } | null;
  levelNote?: string;
}): Promise<PromptSpec> {
  const { meta, objectives, competency, strategy, methodology, levelNote } = input;
  const objText = [
    ...objectives.cognitive.map((o) => `- (معرفي/${o.bloom}) ${o.text}`),
    ...objectives.skill.map((o) => `- (مهاري/${o.bloom}) ${o.text}`),
    ...objectives.affective.map((o) => `- (وجداني/${o.bloom}) ${o.text}`),
  ].join("\n");

  const social = socialStudiesGuidance(meta.subject);
  const situationTitle = meta.sequence || meta.title;

  // الكفاءتان الرسميتان من المخططات السنوية — مصدر الحقيقة الدائم (لا يعتمد على حالة المعالج)
  const official = getCompetencyData(levelShortFromName(meta.level), meta.subject, meta.unit ?? "");

  // السياق البيداغوجي الكامل — العقل التربوي
  const pedagogical = buildPedagogicalPrompt({
    subject: meta.subject,
    level: meta.level,
    segment: meta.unit,
    situation: situationTitle,
    situationType: meta.situationType === "integration" ? "integration" : "learning",
    situationKind: meta.situationKind,
    comprehensiveCompetency: official.comprehensive,
    finalCompetency: official.final || meta.domain || "",
  });

  // قاعدة عدم الخلط: الوضعيات الشقيقة في نفس المقطع دروس مستقلة
  const noMixText = noMixRuleText(meta);

  // وضعيات-مشكلات حقيقية من مذكرات الأساتذة — لنفس الدرس تحديدًا إن توفرت
  const styleExamples = referenceSituationExamples({
    subject: meta.subject,
    level: levelShortFromName(meta.level),
    topic: situationTitle,
    count: 2,
  });
  // سندات حقيقية متاحة في بنك الزملاء (أسماء فقط — الروابط تُرفقها المنصة)
  const bankList = suggestedBankResources({
    level: levelShortFromName(meta.level),
    subject: meta.subject,
    title: meta.sequence || meta.title,
    count: 4,
  });
  const bankText =
    bankList.length > 0
      ? `\n## سندات حقيقية متاحة لهذه الوضعية في بنك السندات (يمكنك الإشارة إليها بالاسم في السندات والوسائل):\n${bankList.map((b) => `- ${b.title}`).join("\n")}\n`
      : "";

  // واقع المتعلمين المحلي — المصدر الأول لمحتوى الوضعيات
  const regionText = regionPromptText(meta.region, meta.regionNotes);

  // البنية المرجعية فقط (لا المحتوى): سياق قصير + طلب مساعدة
  const styleText =
    styleExamples.length > 0
      ? `\n## وضعيات-مشكلات مرجعية حقيقية لنفس الدرس «${situationTitle}» (من مذكرات الأساتذة — نفس المستوى والمادة):\n${styleExamples
          .map((s, i) => `نموذج ${i + 1}: «${s.slice(0, 150)}…»`)
          .join("\n")}\nاستئناسًا بأسلوبها وبنيتها (موقف حياتي جزائري ينتهي بطلب مساعدة)، ولّد وضعية جديدة بنفس المضمون التعليمي لـ«${situationTitle}» — من واقع متعلمي الولاية المذكورة أعلاه (أو من المحيط الجزائري إن لم تذكر)، دون نسخ حرفي.\n`
      : "";

  /* المحتوى المعرفي الكامل من مذكرات الأستاذ الأصلية — الأولوية القصوى */
  const memoContent = curriculumContentPrompt({
    topic: situationTitle,
    subject: meta.subject,
    level: meta.level,
  });
  /* الأساس المعرفي: من وضعيات BEM والمذكرات المرجعية المطابقة للوضعية — لا اختراع خارجها */
  const groundingText = knowledgeGrounding({
    topic: situationTitle,
    subject: meta.subject,
    level: meta.level,
  });
  const factsText = verifiedFactsPromptSection(meta.subject);
  /* بنية المذكرة الأصلية المطابقة: السندات والتعليمات والمضامين الحقيقية —
     مصدر إلزامي للوضعية الانطلاقية والتعليمات الجزئية (لا قوالب عامة) */
  const memoBodyText = memoBodyPromptSection({
    topic: situationTitle,
    subject: meta.subject,
    level: meta.level,
    segment: meta.unit,
  });

  /* سياق الأستاذ الموحد — يستنتج كل شيء من المنهاج والمذكرات */
  let teacherCtxText = "";
  let specText = "";
  try {
    const teacherCtx = await buildTeacherContext("system", {
      level: meta.level,
      subject: meta.subject,
      lessonTitle: situationTitle,
      segment: meta.unit,
    });
    teacherCtxText = teacherContextPromptSection(teacherCtx);
    specText = specPromptSection(DOCUMENT_SPECS.lesson_plan, teacherCtx);
  } catch {
    /* بيئة اختبار بلا قاعدة بيانات — السياق اختياري */
    specText = specPromptSection(DOCUMENT_SPECS.lesson_plan);
  }

  return {
    system: PEDAGOGUE_SYSTEM,
    version: VERSION,
    user: `${pedagogical}
${teacherCtxText}
${specText}
${memoContent}
${memoBodyText}
${groundingText}
${factsText}
${regionText}
${noMixText}
${styleText}
${bankText}
أنشئ مذكرة درس كاملة.

سياق الدرس:
${lessonContextText(meta)}${social}

الكفاءة المستهدفة: ${competency.target || "استنتجها من الدرس"}

الأهداف:
${objText || "استنتجها من الدرس"}

الاستراتيجية البيداغوجية المعتمدة: ${strategy}
(P7 «الدرس أولًا»: شرح الاستراتيجية وخطواتها الكاملة في بطاقة مستقلة — ليس هنا. وظّفها عمليًا في صياغة الأنشطة فحسب، ولا تخصص لها أي شرح أو خطوات في المذكرة.)

أعد JSON بهذه الحقول حرفيًا (الأعداد أعدادًا صحيحة، وbloom من: remember/understand/apply/analyze/synthesize/evaluate):
- meta: نسخ من سياق الدرس أعلاه (country, cycle, level, subject, unit, sequence, domain, title, durationMin=${meta.durationMin}, learnerCount=${meta.learnerCount ?? 30})
- objectives: { cognitive: [{text, bloom}], skill: [...], affective: [...] }
- competency: { target, finals[], components[], knowledgeResources[], methodologicalResources[] }
- prerequisites[], materials[]
- teachingMethods: أدرج فيها "${strategy}"
- strategyProfile: { name: "${strategy}" } فقط — بلا شرح ولا خطوات (تفاصيلها في بطاقة الاستراتيجية المستقلة)
- dailyMemo (المذكرة اليومية الرسمية — إلزامي): { competencyComponent: مركب الكفاءة المستهدف، product: المنتوج المتوقع (الأثر الكتابي)، entrySituation: نص الوضعية المشكلة الانطلاقية كاملًا بأسلوب المثالين أعلاه (موقف حياتي جزائري ينتهي بطلب مساعدة أو حل مشكل)، partialSituations: [وضعيات مشكلة جزئية]، instructions: [{ text: التعليمة بفعل إجرائي، sources: السندات ومراجع صفحات الكتاب (مثل: صور ص 10-11-12)، knowledge: درس مكتوب كامل لكل تعليمة (تعريف المفهوم المركزي + عناصر مرقمة + مثال أو أرقام رسمية) لا يقل عن سطرين — يُمنع السطر اليتيم والفقرة المصمتة، concepts: [المفاهيم الأساسية]، indicators: مؤشر الكفاءة }] من 3 إلى 4 تعليمات متدرجة، integrationSituation: وضعية الإدماج الجزئي }
- phases[]: كل مرحلة { title, durationMin, teacherRole, learnerRole, activity, tools[], assessment, promptingQuestions: [سؤالان إلى ثلاثة موجهة للمتعلمين في هذه المرحلة بفعل إجرائي], expectedOutput: "المنتوج/الإجابة المنتظرة من هذه المرحلة", remediationTips: "كيف يتدخل الأستاذ إذا تعثر المتعلمون" } — رتّبها: مرحلة الانطلاق (تقديم الوضعية المشكلة ومحاولة الحل) ← مرحلة بناء التعلمات (معالجة التعليمات والسندات بمراجعها) ← مرحلة التركيب/الخلاصة ← مرحلة التقويم
- assessment: خطة التقويم نصًّا (سلسلة نصية فقط — ليس كائنًا)، summary: فقرة نصية، keyTerms: [{term, definition: تعريف رسمي كامل من الكتاب أو مصدر موثوق — يُمنع التعريف الفارغ}]

معيار المفتش (إلزامي — أقسام المذكرة النموذجية المتكاملة):
- segmentLaunchSituation: الوضعية المشكلة الانطلاقية للمقطع ككل — تُذكر مرة واحدة هنا بنص شامل محفز وسياق جزائري، مع جملة إشارة أنها تُطرح بداية المقطع وتُحل تدريجيًا عبر الوضعيات التعلمية.
- dailyMemo.entrySituation: الوضعية المشكلة الجزئية لهذا الدرس — مشتقة صراحةً من الانطلاقية أعلاه (جملة ربط: «ومن الإشكالية الكبرى…») وتُطرح بداية سير الحصة.
- competencyGlobal: الكفاءة الشاملة المرتبطة بالمقطع. competencyFinal: الكفاءة الختامية المرتبطة بالوضعية التعلمية الحالية.
${methodology ? `- methodologyTable: انقل حرفيًا الجدول المنهجي المرجعي: عنوانه «${methodology.methodologyTitle}» وخطواته:\n${methodology.steps.map((x) => "  " + x).join("\n")}\n- وظّف مصطلحات المادة: ${methodology.terms.slice(0, 6).join("، ")}، والسندات: ${methodology.supports.slice(0, 4).join("، ")}، و${methodology.realityLink}.` : ""}
- summaryDiagram: خطاطة التركيب نصيًا بصناديق وأسهم (سطر لكل عقدة، الأسهم بـ ←).
- homework: نشاط منزلي مقترح مرتبط بالوضعية. transversalCompetency: القيم والمواقف المستخلصة${methodology ? ` (منها: ${methodology.values.slice(0, 4).join("، ")})` : ""}.
- evaluation: { formative: سؤالان إلى ثلاثة مرحلية أثناء الحصة، summative: سؤالان ختامية أحدهما تركيبياً }.
- writtenProduct (إلزامي — المنتوج الكتابي): أقسام الدرس الكامل الذي ينسخه المتعلم في كراسه: [{title:"المفاهيم وتعريفاتها", body: أسطر مرقمة «1. المصطلح: تعريفه»}, {title:"المضامين المعرفية", body: مضمون كل تعليمة كاملًا بعنوان فرعي}, {title:"الخلاصة", body: خلاصة معرفية جامعة + الخطاطة}].
${levelNote ? `- تمايز المستوى: ${levelNote}` : ""}
- لا تختصر المضامين المعرفية: يخرج المتعلم بدرس كامل مكتوب في الكراس.

ملاحظات:
- اجعل مجموع "durationMin" في phases يساوي ${meta.durationMin} بالضبط.
- كل مرحلة تحمل الحقول (title, durationMin, teacherRole, learnerRole, activity, tools, assessment, promptingQuestions, expectedOutput, remediationTips) كاملة دون استثناء.
- رتّب المراحل تربويًا (وضعية الانطلاق، بناء التعلمات، الاستثمار، التقويم، الخلاصة...) بما يناسب النظام التعليمي المذكور.
- P7 «الدرس أولًا»: اجعل أنشطة كل مرحلة وحقلي teacherRole وlearnerRole مستمدين من طبيعة الدرس ومضمونه تحديدًا (الوضعية، السندات، المفاهيم، المنتوج) — لا من شرح الاستراتيجية.
- keyTerms: من 4 إلى 8 مصطلحات بتعاريفها الرسمية الكاملة كما في الكتاب — يُمنع التعريف الفارغ منعًا باتًا.
- entrySituation بأسلوب المذكرات الحقيقية: زيارة متحف، شريط وثائقي، رسالة صديق، نقاش في القسم… ينتهي بطلب مساعدة أو حل مشكل — وبنفس لهجة المثالين المعطيين.
- كل تعليمة في instructions تبدأ بفعل إجرائي (استنادًا إلى… صنّف… استنتج…) وسندها بأرقام صفحات كتاب المستوى.
- أدخل نص الوضعية الانطلاقية نفسها في نشاط مرحلة الانطلاق، واربط التعليمات بمرحلة بناء التعلمات.`,
  };
}
