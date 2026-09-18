"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";
import type { ChainContext, ChainTarget } from "@/schemas/chain";

/* ============================================================
 * أزرار التسلسل السياقية — من وثيقة قائمة إلى المولد التالي
 *
 * لا تمرر بيانات في URL: الزر يحل السياق على الخادم (مخطط+
 * TeacherContext طازج) ويخزنه في sessionStorage، والمولد الهدف
 * يقرؤه معبأ مسبقًا مع إمكانية تعديل الأستاذ قبل التوليد.
 * ============================================================ */

/** مفتاح جلسة تخزين السياق المتسلسل */
export const CHAIN_STORAGE_KEY = "nibras.chain.context";

export interface ChainActionDef {
  target: ChainTarget;
  label: string;
}

/** الأهداف التي تفتح صفحة التوليد المنفرد (SingleGenerator) */
const GENERATOR_TARGETS: ChainTarget[] = [
  "active_card",
  "activities",
  "assessment",
  "mind_map",
  "learning_situation",
  "reassessment",
];

export function ChainActions({
  source,
  actions,
  compact = false,
}: {
  source: { type: string; id: string; lessonId?: string | null; title?: string };
  actions: ChainActionDef[];
  compact?: boolean;
}) {
  const router = useRouter();
  const { push } = useToast();
  const [loadingTarget, setLoadingTarget] = React.useState<string | null>(null);

  async function runChain(target: ChainTarget) {
    if (loadingTarget) return;
    setLoadingTarget(target);
    try {
      const result = await api<{ context: ChainContext }>("/api/chain/resolve", {
        method: "POST",
        body: JSON.stringify({ from: source.type, id: source.id, target }),
      });
      /* السياق المُتحقق منه يُخزَّن للمولد الهدف — URL يحمل مؤشرًا فقط */
      sessionStorage.setItem(
        CHAIN_STORAGE_KEY,
        JSON.stringify({ ...result.context, source: { ...result.context.source, lessonId: source.lessonId ?? result.context.source.lessonId } }),
      );

      if (target === "correction" || target === "results_analysis") {
        /* التصحيح وتحليل النتائج: صفحة مساعد التصحيح مع التقويم المحدد سلفًا */
        const lessonId = result.context.source.lessonId ?? source.lessonId;
        if (!lessonId) throw new Error("التقويم غير مرتبط بدرس.");
        router.push(`/correct/${lessonId}?assessment=${source.id}${target === "results_analysis" ? "&view=dashboard" : ""}`);
        return;
      }
      if (target === "remediation") {
        /* المعالجة: من التشخيص — مسارها القائم في صفحة التصحيح */
        const lessonId = result.context.source.lessonId ?? source.lessonId;
        if (!lessonId) throw new Error("النتائج غير مرتبطة بدرس.");
        router.push(`/correct/${lessonId}?view=dashboard`);
        return;
      }
      if (GENERATOR_TARGETS.includes(target)) {
        const resource =
          target === "reassessment" ? "assessment" : target;
        const kind = target === "reassessment" ? "formative" : undefined;
        router.push(`/generate?resource=${resource}${kind ? `&kind=${kind}` : ""}&chain=1`);
        return;
      }
      throw new Error("هدف تسلسل غير مدعوم.");
    } catch (err) {
      push({
        tone: "error",
        title: "تعذّر تهيئة السياق",
        description: err instanceof Error ? err.message : "أعد المحاولة.",
      });
    } finally {
      setLoadingTarget(null);
    }
  }

  if (actions.length === 0) return null;

  return (
    <div className={compact ? "flex flex-wrap items-center gap-1.5" : "flex flex-wrap items-center gap-2"}>
      {!compact && (
        <span className="text-xs font-bold text-ink-500">↗ أنشئ من هذه الوثيقة:</span>
      )}
      {actions.map((action) => (
        <button
          key={action.target}
          type="button"
          onClick={() => runChain(action.target)}
          disabled={loadingTarget !== null}
          className="inline-flex items-center gap-1 rounded-xl border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-bold text-brand-800 transition-colors hover:bg-brand-100 disabled:opacity-50"
          title={`سياق جاهز من: ${source.title ?? ""}`}
        >
          {loadingTarget === action.target ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
          ) : (
            <ArrowLeft className="size-3.5" aria-hidden />
          )}
          {action.label}
        </button>
      ))}
    </div>
  );
}
