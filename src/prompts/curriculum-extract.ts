import { PEDAGOGUE_SYSTEM, type PromptSpec } from "./base";

const VERSION = "curriculum-extract-v1";

/** مطالبة هيكلة المناهج من نص خام مستخرج من وثيقة رسمية */
export function buildCurriculumExtractPrompt(input: {
  text: string;
  country: string;
  cycle?: string;
  level?: string;
  subject?: string;
}): PromptSpec {
  const hints = [
    input.cycle ? `الطور: ${input.cycle}` : "",
    input.level ? `المستوى: ${input.level}` : "",
    input.subject ? `المادة: ${input.subject}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  // نقصّ النص إلى ~90 ألف حرف ليبقى الطلب ضمن حدود معقولة
  const clipped = input.text.slice(0, 90_000);

  return {
    system: `${PEDAGOGUE_SYSTEM}\nمهمتك الآن: استخراج بنية الوحدات التعلمية من نص وثيقة منهاج رسمي، بدقة أمينة دون اختراع أي وحدة غير موجودة في النص.`,
    version: VERSION,
    user: `النص التالي مستخرج من وثيقة منهاج رسمية (قد يحتوي أخطاء ترتيب حروف عربية مثل «املنهاج» بدل «المنهاج» — صحّحها).

${hints || "لم تُحدد المستوى والمادة — استنتجهما من النص إن أمكن."}

استخرج قائمة الوحدات التعلمية وأعد JSON:
{
  "system": { "name": "اسم النظام", "country": "${input.country}" },
  "units": [
    { "cycle": "الطور", "level": "المستوى", "subject": "المادة", "title": "عنوان الوحدة كما في الوثيقة", "domain": "المجال إن ذُكر", "sequence": "المقطع إن ذُكر" }
  ]
}

قواعد صارمة:
- كل وحدة يجب أن يكون لها أصل صريح في النص — ممنوع الاختراع أو التخمين.
- وحّد أسماء الطور/المستوى/المادة عبر كل الوحدات.
- صحّح أخطاء قلب الأحرف الشائعة (امل → الم) في العناوين.
- إن لم يُعثر على وحدات، أعد مصفوفة فارغة.

--- بداية النص ---
${clipped}
--- نهاية النص ---`,
  };
}
