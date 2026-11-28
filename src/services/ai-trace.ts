import type { ChainTrace } from "@/lib/ai/providers/chain";

/* ============================================================
 * وصف مضغوط لمحاولات السلسلة يُخزَّن في ai_generations.error_message.
 * الغرض: تشخيص «من استهلك الوقت ولماذا انتقلنا» بعد الحدث.
 * لا يحتوي مفتاحًا ولا سرًّا — أسماء مزودين ونماذج وأزمنة وأسباب.
 * ============================================================ */

export function describeTrace(trace: ChainTrace | null, isSuccess: boolean): string {
  if (!trace) return "";
  const steps = trace.attempts
    .map((a) => `${a.provider}/${a.outcome}(${a.durationMs}ms,g${a.grantedMs})`)
    .join(" › ");
  const head = isSuccess
    ? ` [chain v:${trace.producedBy}${trace.usedSafetyNet ? "+safety" : ""} t:${trace.totalDurationMs} b:${trace.budgetLeftMs}]`
    : ` [chain fail t:${trace.totalDurationMs} b:${trace.budgetLeftMs}]`;
  return `${head} ${steps}`.slice(0, 480);
}

/** للاختبارات فقط — نفس الدالة بلا غلاف */
export const describeTraceForTest = describeTrace;
