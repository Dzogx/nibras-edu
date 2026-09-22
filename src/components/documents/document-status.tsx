"use client";

import * as React from "react";
import { AlertTriangle, BadgeCheck, BookMarked, ShieldCheck, ChevronDown, ChevronUp } from "lucide-react";
import { deriveDocumentStatus, MAX_VISIBLE_ISSUES } from "@/lib/document-lifecycle";

/* ============================================================
 * حالة الوثيقة (P2.1-C) — عرض صريح لا لبس فيه:
 *   ⚠ يحتاج مراجعة / ✓ متحقق آليًا / ✎ بانتظار اعتماد الأستاذ
 * + المصدر (Provenance): confirmed / probable / unmatched
 *   الوثيقة غير المستندة لا تُعرض كمستندة إلى مرجع رسمي.
 * التحذيرات المهمة فقط (بحد أقصى) مع عدّاد للبقية.
 * ============================================================ */

export function DocumentStatus({ content }: { content: unknown }) {
  const [open, setOpen] = React.useState(false);
  const status = React.useMemo(() => deriveDocumentStatus(content), [content]);

  const tone =
    status.status === "needs_review"
      ? "border-amber-300 bg-amber-50 text-amber-900"
      : status.status === "approved"
        ? "border-emerald-300 bg-emerald-50 text-emerald-900"
        : status.status === "validated"
          ? "border-sky-300 bg-sky-50 text-sky-900"
          : "border-sand-300 bg-sand-50 text-ink-700";

  const icon =
    status.status === "needs_review" ? (
      <AlertTriangle className="size-3.5" aria-hidden />
    ) : status.status === "approved" ? (
      <BadgeCheck className="size-3.5" aria-hidden />
    ) : status.status === "validated" ? (
      <ShieldCheck className="size-3.5" aria-hidden />
    ) : (
      <BookMarked className="size-3.5" aria-hidden />
    );

  const provTone =
    status.provenance?.tone === "confirmed"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : status.provenance?.tone === "probable"
        ? "border-amber-200 bg-amber-50 text-amber-900"
        : status.provenance?.tone === "unmatched"
          ? "border-red-200 bg-red-50 text-red-900"
          : "";

  const hasDetails =
    status.status === "needs_review" ||
    (status.issues.length > 0 && status.status !== "approved") ||
    (status.validation?.bloomAudit?.some((b) => b.verdict !== "match") ?? false);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-black ${tone}`}
        title={status.hint}
      >
        {icon}
        {status.label}
      </span>

      {status.provenance ? (
        <span
          className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-bold ${provTone}`}
          title={
            status.provenance.tone === "confirmed"
              ? `المصدر: ${status.provenance.sourceTitle} (ثقة ${Math.round(status.provenance.confidence * 100)}%)`
              : status.provenance.tone === "probable"
                ? `مرجع محتمل: ${status.provenance.sourceTitle} — تحقق منه قبل الاعتماد`
                : "لا مرجع رسمي مطابق — المحتوى مولَّد ويحتاج تدقيق الأستاذ"
          }
        >
          {status.provenance.label}
        </span>
      ) : null}

      {status.exportedAt ? (
        <span className="rounded-xl border border-sand-200 bg-white px-2 py-1 text-[11px] font-bold text-ink-500">
          ⬇ صُدِّرت في {new Date(status.exportedAt).toLocaleDateString("ar-DZ")}
        </span>
      ) : null}

      {hasDetails ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-0.5 text-[11px] font-bold text-brand-700 underline-offset-2 hover:underline"
        >
          {open ? <ChevronUp className="size-3" aria-hidden /> : <ChevronDown className="size-3" aria-hidden />}
          التفاصيل {status.moreIssues > 0 ? `(+${status.moreIssues})` : ""}
        </button>
      ) : null}

      {open ? (
        <div className="w-full rounded-2xl border border-sand-200 bg-white p-3 text-xs text-ink-700">
          <p className="mb-1.5 font-black text-ink-900">{status.hint}</p>
          {status.issues.length > 0 ? (
            <ul className="mb-2 list-inside list-disc space-y-1">
              {status.issues.map((issue, i) => (
                <li key={i}>{issue}</li>
              ))}
              {status.moreIssues > 0 ? (
                <li className="text-ink-500">+ {status.moreIssues} إشكالات أخرى — تُعرض كلها عند فتح الوثيقة للتحرير</li>
              ) : null}
            </ul>
          ) : null}
          {status.validation?.bloomAudit?.some((b) => b.verdict !== "match") ? (
            <div className="rounded-xl bg-sand-50 p-2">
              <p className="mb-1 font-bold">تدقيق بلوم المستقل:</p>
              <ul className="list-inside list-disc space-y-0.5">
                {status.validation.bloomAudit
                  .filter((b) => b.verdict !== "match")
                  .map((b, i) => (
                    <li key={i}>
                      الوضعية {b.questionIndex + 1}: {b.note}
                    </li>
                  ))}
              </ul>
              <p className="mt-1 text-[10px] text-ink-500">
                هذا التدقيق استدلالي (heuristic) على صياغة الأسئلة — ليس إثباتًا مطلقًا، والحكم النهائي للأستاذ.
              </p>
            </div>
          ) : null}
          <p className="mt-1.5 text-[10px] text-ink-500">
            «متحققة آليًا» تعني اجتياز الاختبارات الآلية فقط — اعتماد الوثيقة قرار الأستاذ وحده.
          </p>
        </div>
      ) : null}
    </div>
  );
}

export { MAX_VISIBLE_ISSUES };
