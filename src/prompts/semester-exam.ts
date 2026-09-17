import { PEDAGOGUE_SYSTEM, type PromptSpec } from "./base";
import { buildOfficialExamSpec, getCombinedExamStructure, semesterLabels } from "@/data/assessment-rules";

/* ============================================================
 * مولّد التقويم التحصيلي التلقائي
 * يجمع من مذكرات الأستاذ المعتمدة + تصحيحاته المحفوظة
 * الوضعيات المدروسة فعلاً ويولّد منها اختباراً رسمياً كاملاً
 * ============================================================ */

export interface TaughtSituation {
  title: string;
  segment: string;
  subject: string;
  competency?: string;
  /** أضعف معيار عند القسم في هذه الوضعية (من التصحيحات) */
  weakestCriterion?: string;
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
  .map(
    (s) =>
      `- «${s.title}» (المقطع: ${s.segment})${s.competency ? ` — الكفاءة: ${s.competency}` : ""}${s.weakestCriterion ? ` — تعثر القسم في: ${s.weakestCriterion}` : ""}`,
  )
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

  /* الهيكل الرسمي — مطابق للوثيقة الوزارية حرفيًا */
  const skeleton = `## صيغة JSON (مطابقة للنموذج الرسمي — بلا أي نص خارج JSON):

{ "kind": "exam", "title": "التقويم التحصيلي ${semLabel} في مادة: ${combined.isCombined ? "التاريخ والجغرافيا" : subject}", "instructions": "", "durationMin": ${combined.durationMin}, "totalPoints": ${combined.totalPoints}, "questions": [

{"subject": "التاريخ", "part": 1, "points": 2, "type": "short", "text": "الوضعية الأولى: حدد أحداث التواريخ التالية: [4 تواريخ من الوضعيات المدروسة]", "answer": "الحدث 1... الحدث 2..."},
{"subject": "التاريخ", "part": 1, "points": 4, "type": "table", "text": "الوضعية الثانية: أكمل الجدول بما يناسب:", "document": "جدول بأعمدة (الشخصية | المطالب | رد فعل فرنسا) — 3 صفوف فارغة جزئيًا", "answer": "إكمال الجدول"},
{"subject": "التاريخ", "part": 1, "points": 3, "type": "short", "text": "الوضعية الثالثة: [نص سياقي قصير]. المطلوب: [تقييم/تعليل/استنتاج]؟", "answer": "الإجابة النموذجية"},

{"subject": "التاريخ", "part": 2, "points": ${combined.isCombined ? "4" : "8"}, "type": "integration", "text": "",
 "context": "[فقرة سياق واقعية من 2-3 أسطر — حدث أو خبر مرتبط بموضوع الدرس]",
 "sources": [
   {"label": "السند 1", "text": "[نص وثائقي حقيقي أو شبه حقيقي من الكتاب المدرسي]", "origin": "[الكتاب المدرسي ص XX أو جريدة/موقع]"},
   {"label": "السند 2", "text": "[نص وثائقي ثانٍ]", "origin": "[المصدر]"}
 ],
 "instruction": "اعتمادًا على السندات ومكتسباتك القبلية، حرر فقرة من [عدد] أسطر [المطلوب]؟",
 "answer": "المنتوج المنتظر: مقدمة + عرض (استعمال السندات + المفاهيم) + خاتمة. شبكة التقويم: الوجاهة Xن، أدوات المادة Xن، الانسجام Xن، الإتقان Xن"}
${combined.isCombined ? `,
{"subject": "الجغرافيا", "part": 1, "points": 2, "type": "short", "text": "الوضعية الأولى: عرف مصطلحين فقط مما يلي: [4 مصطلحات من الوضعيات المدروسة]", "answer": "التعريفان"},
{"subject": "الجغرافيا", "part": 1, "points": 2, "type": "chart", "text": "الوضعية الثانية: [تعليمة التعليق على جدول/مبيان]", "document": "[جدول أو مبيان بمعطيات حقيقية]", "answer": "التعليق والتحليل"},

{"subject": "الجغرافيا", "part": 2, "points": 3, "type": "integration", "text": "",
 "context": "[فقرة سياق من تقرير أو خبر اقتصادي/اجتماعي]",
 "sources": [
   {"label": "السند 1", "text": "[معطى رقمي أو نصي حقيقي]", "origin": "[المصدر]"},
   {"label": "السند 2", "text": "[معطى إضافي]", "origin": "[المصدر]"}
 ],
 "instruction": "اعتمادًا على السندات ومكتسباتك القبلية، اكتب فقرة من [عدد] أسطر [المطلوب]؟",
 "answer": "المنتوج المنتظر + شبكة التقويم"}` : ""} ] }

**ترتيب المصفوفة: كل وضعيات التاريخ (جزء 1 ثم جزء 2) ثم كل وضعيات الجغرافيا (جزء 1 ثم جزء 2).**`;

  return {
    system: PEDAGOGUE_SYSTEM,
    version: "semester-exam-v2",
    user: `أنشئ **التقويم التحصيلي ${semLabel}** الرسمي — من وضعيات دُرست فعلاً في أقسام هذا الأستاذ. البنية: **الجزء الأول: التاريخ** (وضعيات بسيطة + وضعية إدماجية) ثم **الجزء الثاني: الجغرافيا** (وضعيات بسيطة + وضعية إدماجية).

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
3. **الوضعية الإدماجية (الجزء الثاني)**: بنية إلزامية — املأ الحقول المنفصلة: "context" (السياق: فقرة واقعية) و"sources" (مصفوفة سندود) و"instruction" (التعليمة: بفعل إجرائي وعدد أسطر). لا تضع كل شيء في `text` — اتركه فارغًا.
4. **كل وضعية من الوضعيات المدروسة فعلاً** في القائمة أعلاه — لا اختراع.
5. **مطابقة المادة**: وضعيات التاريخ من التاريخ حصرًا، والجغرافيا من الجغرافيا حصرًا.
6. **النقاط**: تاريخ جزء أول ${combined.isCombined ? "9ن" : "12ن"} + تاريخ جزء ثانٍ ${combined.isCombined ? "4ن" : "8ن"}${combined.isCombined ? " + جغرافيا جزء أول 4ن + جغرافيا جزء ثانٍ 3ن" : ""} = ${combined.totalPoints}ن.
7. **المصادر**: كل سند يُذكر مصدره (اسم الجريدة/الموقع/الكتاب المدرسي مع رقم الصفحة).
8. **التعليمة**: تبدأ بـ«اعتمادًا على السندات ومكتسباتك القبلية» وتحدد عدد الأسطر.`, 
  };
}
