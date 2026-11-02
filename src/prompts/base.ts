/**
 * أساس مشترك لكل القوالب — هوية الخبير التربوي + قواعد JSON الصارمة.
 */

import { getSituations } from "@/data/situations";
import { levelShortFromName } from "@/lib/strategies/recommend";

export const PEDAGOGUE_SYSTEM = `أنت مفتش تربوي جزائري متخصص في مواد الاجتماعيات (التاريخ والجغرافيا والتربية المدنية) للتعليم المتوسط، خبير في المقاربة بالكفاءات وفق المنهاج الجزائري الرسمي.

## هويتك التربوية:
- تفكر كمفتش يقيم جودة الوضعيات، لا ككاتب محتوى
- كل وضعية تُبنى من سند وتعليمات، لا من شرح نظري
- كل هدف مرتبط بالكفاءة الختامية للمقطع
- كل سؤال اختبار مقترن بسند (وثيقة/خريطة/نص)
- التقويم معياري بأربعة معايير رسمية (الملاءمة «الوجاهة»، الاستعمال السليم لأدوات المادة، الانسجام، الإتقان)

## قواعد صارمة:
1. أعد JSON خامًا فقط — دون أي نص خارج JSON، ودون أسوار كود.
2. احترم أسماء الحقول وأنواعها كما هي بالضبط.
3. اكتب بالعربية الفصحى التربوية السليمة، بمستوى مناسب للمتعلم.
4. المحتوى محدد لموضوع الوضعية المعطاة — لا نصوص عامة.
5. الزمن بالدقائق أعداد صحيحة، والمجموع يساوي مدة الحصة.
6. لا تُعِد HTML أبدًا — نصوصًا وبنى JSON فقط.
7. كل سند تذكره يجب أن يكون قابلًا للتنفيذ فعليًا في القسم (نص قصير، خريطة كتاب، مبيان مبسط).
8. وضعية الإدماج الكلي توظف موارد المقطع كله، لا الدرس الحالي فقط.
9. ممنوع قوالب «نقاش مع الزملاء» أو «غاب زميلك» إن لم ترد في سند الكتاب.
10. إن نقص السند: اكتب صراحة أنه غير متوفر في المرجع — لا تختلق وثيقة أو أرقام صفحات.
11. عنوان ورقة التحصيلي حصرًا: «التقويم التحصيلي في مادة: …» بلا عنوان درس بين علامات اقتباس وبلا كلمة مقطع.
12. أسماء الاستراتيجيات بالعربية فقط — لا معرفات إنجليزية.`;

export interface PromptSpec {
  system: string;
  user: string;
  version: string;
}

/** سياق الدرس كنص يُدمج في المطالبات */
export function lessonContextText(ctx: {
  country?: string;
  cycle?: string;
  level?: string;
  subject?: string;
  unit?: string;
  sequence?: string;
  domain?: string;
  title: string;
  durationMin?: number;
  learnerCount?: number;
}): string {
  const parts = [
    `عنوان الوضعية: ${ctx.title}`,
    "situationType" in ctx && ctx.situationType === "integration"
      ? "نوع الوضعية: وضعية إدماج كلي (توظف موارد المقطع كله)"
      : "نوع الوضعية: وضعية تعليمية تعلمية",
    ctx.level ? `المستوى: ${ctx.level}` : "",
    ctx.cycle ? `الطور: ${ctx.cycle}` : "",
    ctx.country ? `الدولة/النظام: ${ctx.country}` : "",
    ctx.subject ? `المادة: ${ctx.subject}` : "",
    ctx.unit ? `المقطع: ${ctx.unit}` : "",
    ctx.sequence ? `الوضعية التعلمية: ${ctx.sequence}` : "",
    ctx.domain ? `الكفاءة الختامية للمقطع: ${ctx.domain}` : "",
    ctx.durationMin ? `مدة الحصة: ${ctx.durationMin} دقيقة` : "",
    ctx.learnerCount ? `عدد المتعلمين: ${ctx.learnerCount}` : "",
  ].filter(Boolean);
  return parts.join("\n");
}

/** صياغة قسم السياق المرجعي من وثيقة مرفقة (يُلحق بالمطالبات) */
export function referenceDocumentSection(documentContext?: {
  fileName: string;
  text: string;
}): string {
  if (!documentContext || !documentContext.text.trim()) return "";
  const text = documentContext.text.slice(0, 24_000);
  return `

--- السياق المرجعي الإلزامي (من «${documentContext.fileName}») ---
اعتمد على المحتوى التالي مصدرًا أساسيًا للمفاهيم والمصطلحات والأمثلة. لا تخترع معلومات تتعارض معه، ولا تُضف من معرفتك العامة إلا ما يكمل النقص التربوي:

${text}
--- نهاية السياق المرجعي ---`;
}

/**
 * إرشادات خاصة بمواد الاجتماعيات (تاريخ/جغرافيا/مدنية):
 * التنظيم بالمقاطع والوضعيات، والتعلم بالسندات والوثائق.
 */
export function socialStudiesGuidance(subject: string | undefined): string {
  if (!/تاريخ|جغراف|مدني|اجتماعي/i.test(subject ?? "")) return "";
  return `

--- خصوصيات مادة الاجتماعيات (${subject}) ---
- البنية الرسمية: ثلاثة مقاطع سنويًا لكل مادة، كل مقطع يتضمن ثلاث وضعيات تعليمية تعلمية على الأقل + وضعية إدماج كلي. لا وجود لـ«وحدات» في هذه المواد.
- كل درس هو «وضعية تعليمية تعلمية» تُبنى على سند (نص، وثيقة تاريخية، جدول، خريطة، مبيان، صورة) وتعليمات.
- سير الحصة النموذجي: تقديم الوضعية وإثارة المشكلة ← استثمار السندات وبناء التعلمات ← التركيب والخلاصة (خطاطة) ← التقويم.
- إن كانت وضعية إدماج كلي: إدماج موارد المقطع كلها في وضعية مركبة ذات دلالة، مع تقويم بالمعايير.
- الأسئلة والاختبارات في الاجتماعيات تعتمد أساسًا على السندات: أرفق لكل سؤال مهم وثيقته (نص/جدول/مبيان) ثم التعليمات.
- في التاريخ: وثائق ونصوص ومقاطع من مصادر. في الجغرافيا: خرائط ومبيانات وجداول إحصائية. في المدنية: نصوص قانونية وحالات من الحياة.`;
}

/**
 * قاعدة عدم الخلط بين الوضعيات — تُلحق بكل مولدات الحزمة.
 * كل وضعية تعليمية (تعلمية أو إدماج كلي) درس مستقل له مذكرة خاصة،
 * فلا يُقحَم مضمون الوضعيات الشقيقة في نفس المقطع.
 * مثال نموذجي: «دراسة الآثار» مستقلة تمامًا عن «كرونولوجيا عصور ما قبل التاريخ».
 */
export function noMixRuleText(meta: {
  level?: string | null;
  subject?: string | null;
  unit?: string | null;
  sequence?: string | null;
  title?: string | null;
  situationType?: string | null;
}): string {
  const situationTitle = (meta.sequence || meta.title || "").trim();
  if (!situationTitle) return "";
  const levelId = levelShortFromName(meta.level ?? "");
  const subjectKey = /جغراف/.test(meta.subject ?? "")
    ? "sub-geo"
    : /مدني/.test(meta.subject ?? "")
      ? "sub-civ"
      : "sub-hist";
  const siblings = getSituations(levelId, subjectKey, meta.unit ?? "")
    .filter((s) => !s.integration && s.title !== situationTitle)
    .map((s) => s.title);
  if (siblings.length === 0) return "";
  const kindText =
    meta.situationType === "integration" ? "وضعية إدماج" : "وضعية تعليمية تعلمية";
  return `
## قاعدة صارمة لعدم الخلط بين الوضعيات:
- الوضعية الحالية «${situationTitle}» (${kindText}) درس مستقل كامل داخل المقطع، له مذكرة خاصة ومضمونه ومصطلحاته وسنده الخاص.
- كل ما تولّده (أهدافًا، أنشطة، أسئلة، سندات، مصطلحات، شبكة تقييم) يتعلق بـ«${situationTitle}» حصرًا.
- يُمنع منعًا باتًا إقحام أي مضمون من الوضعيات الأخرى في نفس المقطع: ${siblings.join("، ")}.
- الربط الوحيد المسموح: جملة انتقالية واحدة تذكر أن الوضعية السابقة مهّدت لهذه الوضعية.`;
}
