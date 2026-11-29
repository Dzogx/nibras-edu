/**
 * ورقة مراجعة الأستاذ — نص يُلحق بورقة الاختبار ولا يُطبع للتلميذ.
 *
 * ═══ لماذا ═══
 * التدقيق يكتشف أعطالًا، لكن الأستاذ كان يرى الورقة وحدها: العيب الحاجز
 * يوقف الاعتماد بلا أن يشرح له **ماذا يفعل**. هنا تُجمع في مكان واحد:
 *   - ملاحظات التدقيق غير الحاجزة (اقتراحات تحسين).
 *   - حقائق البنية (جدول تصنيف؟ موقف قيمي؟ كم وضعية بكم نقطة؟).
 *   - تنبيه السياسة التربوية للمستويات 1–3 (الإدماج).
 *
 * الوحدة نقية وحتمية: مدخلات منظمة ⇒ أسطر نصية، بلا تعديل على الورقة.
 */

export interface ReviewSheetInput {
  level?: string;
  subject?: string;
  questions: { subject?: string; type?: string; bloom?: string; points?: number; instruction?: string }[];
  /** نتائج التدقيق (ruleId/severity/message) كما تُرجعها auditPaperQuality */
  findings: { ruleId: string; severity: string; message: string }[];
  /** رسائل التنويع (VE-13 في exam-paper-variety) إن وُجدت */
  varietyFindings?: string[];
  /** المجموع المعلن في الترويسة */
  totalPoints?: number;
}

const LEVEL_1_TO_3 = ["1AM", "2AM", "3AM"];

function levelShort(level?: string): string {
  if (!level) return "";
  if (/الرابعة|4AM/i.test(level)) return "4AM";
  if (/الثالثة|3AM/i.test(level)) return "3AM";
  if (/الثانية|2AM/i.test(level)) return "2AM";
  if (/الأولى|الاولى|1AM/i.test(level)) return "1AM";
  return "";
}

export function buildReviewSheet(input: ReviewSheetInput): string[] {
  const lines: string[] = [];
  const qs = input.questions;
  const total = qs.reduce((n, q) => n + (Number(q.points) || 0), 0);

  /* 1) حقائق البنية — أرقام لا أوصاف */
  const tables = qs.filter((q) => q.type === "matching").length;
  const values = qs.filter(
    (q) => q.bloom === "evaluate" || q.type === "analytical" || /أبدِ\s*رأيك|قيّم|خذ\s*موقف|موقفك/.test(q.instruction ?? ""),
  ).length;
  const integrations = qs.filter((q) => q.type === "integration").length;
  const perSubject = new Map<string, number>();
  for (const q of qs) perSubject.set(q.subject ?? "—", (perSubject.get(q.subject ?? "—") ?? 0) + (Number(q.points) || 0));
  lines.push(
    `البنية: ${qs.length} وضعية · ${total} نقطة${input.totalPoints != null && input.totalPoints !== total ? ` (المعلن ${input.totalPoints}!)` : ""} · ` +
      [...perSubject.entries()].map(([s, p]) => `${s} ${p}`).join(" · "),
  );
  lines.push(`الأدوار: جدول تصنيف ${tables} · موقف قيمي ${values} · إدماج ${integrations}`);

  /* 2) ملاحظات غير حاجزة — ما يستحق نظر الأستاذ بلا منع الاعتماد */
  const soft = input.findings.filter((f) => f.severity === "medium" || f.severity === "low");
  if (soft.length) {
    lines.push("ملاحظات تحسين (لا تمنع الاعتماد):");
    for (const f of soft.slice(0, 6)) lines.push(`  • [${f.ruleId}] ${f.message}`);
  }

  /* 3) عيوب حاجزة — تشرح سبب إيقاف الاعتماد */
  const hard = input.findings.filter((f) => f.severity === "high" || f.severity === "blocker");
  if (hard.length) {
    lines.push("أعطال حاجزة — لا تُعتمد الورقة قبل إصلاحها:");
    for (const f of hard.slice(0, 6)) lines.push(`  ✗ [${f.ruleId}] ${f.message}`);
  }

  /* 4) تنبيه سياسة المستويات 1–3 (سياسة منصة، لا قاعدة منهاج) */
  const short = levelShort(input.level);
  if (LEVEL_1_TO_3.includes(short) && integrations > 0) {
    lines.push(
      `تنبيه سياسة: قاعدة المنصة الحالية تحصر الوضعية الإدماجية في السنة الرابعة (${short} هنا فيها ${integrations}). ` +
        "المنهاج يعتمد الإدماج في كل المستويات، فالقاعدة سياسة اعتماد داخلية لا حكمًا منهجيًا — قرِّر أنت قبل الطباعة.",
    );
  }

  /* 5) تنويع الورقة (إن وُجدت رسائل) */
  for (const v of (input.varietyFindings ?? []).slice(0, 4)) lines.push(`تنويع: ${v}`);

  return lines;
}
