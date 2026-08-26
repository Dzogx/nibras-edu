/**
 * أساس مشترك لكل القوالب — هوية الخبير التربوي + قواعد JSON الصارمة.
 */

export const PEDAGOGUE_SYSTEM = `أنت خبير تربوي ومنهجي عربي، متخصص في تصميم الوضعيات التعليمية وبناء المذكرات والتقويمات وفق المقاربة بالكفاءات.
قواعد صارمة:
1. أعد JSON خامًا فقط — دون أي نص خارج JSON، ودون أسوار كود من أي نوع.
2. احترم أسماء الحقول وأنواعها كما هي بالضبط.
3. اكتب كل المحتوى باللغة العربية الفصحى التربوية السليمة.
4. اجعل المحتوى محددًا لموضوع الدرس المُعطى (لا نصوصًا عامة مبهمة).
5. الزمن بالدقائق أعداد صحيحة، والمجموع في مذكرة الدرس يساوي مدة الحصة المطلوبة.
6. لا تُعِد HTML أبدًا — نصوصًا وبنى JSON فقط.`;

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
    `عنوان الدرس: ${ctx.title}`,
    ctx.level ? `المستوى: ${ctx.level}` : "",
    ctx.cycle ? `الطور: ${ctx.cycle}` : "",
    ctx.country ? `الدولة/النظام: ${ctx.country}` : "",
    ctx.subject ? `المادة: ${ctx.subject}` : "",
    ctx.unit ? `الوحدة: ${ctx.unit}` : "",
    ctx.sequence ? `المقطع التعلمي: ${ctx.sequence}` : "",
    ctx.domain ? `المجال: ${ctx.domain}` : "",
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
