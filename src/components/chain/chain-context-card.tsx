"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, Link2, RefreshCw } from "lucide-react";
import { api } from "@/lib/api-client";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form-controls";
import type { ChainContext } from "@/schemas/chain";

/* ============================================================
 * بطاقة السياق المتسلسل — تعرض ما ورثه المولد التالي من الوثيقة
 * المصدر (مستوى/مادة/درس/كفاءة/أهداف/مصدر)، وتسمح للأستاذ بتعديل
 * المستوى/المادة/الدرس فيُعاد بناء السياق على الخادم — لا يبقى
 * سياق قديم فوق تعديل جديد.
 * ============================================================ */

const LEVELS = [
  "السنة الأولى متوسط",
  "السنة الثانية متوسط",
  "السنة الثالثة متوسط",
  "السنة الرابعة متوسط",
];
const SUBJECTS = ["التاريخ", "الجغرافيا", "التربية المدنية"];

const matchingLabels: Record<string, string> = {
  confirmed: "مطابقة مؤكدة",
  probable_needs_review: "تحتاج مراجعة",
  unmatched: "غير مطابقة",
};

export function ChainContextCard({
  context,
  onContextUpdate,
}: {
  context: ChainContext;
  onContextUpdate: (ctx: ChainContext) => void;
}) {
  const [editing, setEditing] = React.useState(false);
  const [level, setLevel] = React.useState(context.anchor.level);
  const [subject, setSubject] = React.useState(context.anchor.subject);
  const [lessonTitle, setLessonTitle] = React.useState(context.anchor.lessonTitle);
  const [rebuilding, setRebuilding] = React.useState(false);
  const [error, setError] = React.useState("");

  const dirty =
    level !== context.anchor.level ||
    subject !== context.anchor.subject ||
    lessonTitle !== context.anchor.lessonTitle;

  async function rebuild() {
    if (!dirty || rebuilding) return;
    setRebuilding(true);
    setError("");
    try {
      const result = await api<{ context: ChainContext }>("/api/chain/resolve", {
        method: "POST",
        body: JSON.stringify({
          from: context.source.type,
          id: context.source.id,
          target: context.target,
          overrides: {
            ...(level !== context.anchor.level ? { level } : {}),
            ...(subject !== context.anchor.subject ? { subject } : {}),
            ...(lessonTitle !== context.anchor.lessonTitle ? { lessonTitle } : {}),
          },
        }),
      });
      onContextUpdate(result.context);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر إعادة بناء السياق.");
    } finally {
      setRebuilding(false);
    }
  }

  const snap = context.contextSnapshot;

  return (
    <Card>
      <CardContent className="space-y-3 p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-black text-ink-900">
            <Link2 className="size-4 text-brand-700" aria-hidden />
            سياق موروث من: {context.source.title || "وثيقة مصدر"}
          </div>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="text-xs font-bold text-brand-700 underline-offset-2 hover:underline"
          >
            {editing ? "إغلاق التعديل" : "تعديل المستوى/المادة/الدرس"}
          </button>
        </div>

        <div className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <ContextRow label="المستوى" value={context.anchor.level} />
          <ContextRow label="المادة" value={context.anchor.subject} />
          {context.anchor.unit ? <ContextRow label="المقطع" value={context.anchor.unit} /> : null}
          {context.anchor.lessonTitle ? <ContextRow label="الدرس" value={context.anchor.lessonTitle} /> : null}
          {context.competency ? (
            <ContextRow label="الكفاءة" value={context.competency.slice(0, 90)} />
          ) : null}
          {context.durationMin ? <ContextRow label="المدة" value={`${context.durationMin} دقيقة`} /> : null}
          {context.objectives.length > 0 ? (
            <ContextRow label="الأهداف" value={`${context.objectives.length} هدفًا موروثًا`} />
          ) : null}
          {context.weakestCriterion ? (
            <ContextRow label="أضعف معيار (تشخيص)" value={context.weakestCriterion} />
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge tone={snap.isOfficialLesson ? "default" : "sand"}>
            {snap.isOfficialLesson ? "درس رسمي في البرنامج" : "خارج البرنامج الرسمي"}
          </Badge>
          {snap.memoAvailable ? <Badge tone="blue">📚 مذكرة مرجعية متاحة</Badge> : null}
          {snap.segment ? <Badge tone="sand">{snap.segment}</Badge> : null}
          <Badge tone={snap.matchingStatus === "confirmed" ? "default" : "sand"}>
            مصدر الوثيقة: {matchingLabels[snap.matchingStatus] ?? snap.matchingStatus} ({Math.round(snap.confidence * 100)}%)
          </Badge>
        </div>

        {context.warnings.length > 0 ? (
          <ul className="space-y-1 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
            {context.warnings.map((w, i) => (
              <li key={i} className="flex items-start gap-1.5">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                <span>{w}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex items-center gap-1.5 text-xs text-emerald-700">
            <CheckCircle2 className="size-3.5" aria-hidden />
            السياق سليم — لا تحذيرات.
          </p>
        )}

        {editing ? (
          <div className="space-y-3 rounded-xl border border-sand-200 bg-sand-50 p-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label>المستوى</Label>
                <select
                  className="w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                >
                  {LEVELS.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label>المادة</Label>
                <select
                  className="w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                >
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label>الدرس</Label>
                <Input value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)} />
              </div>
            </div>
            {error ? <p className="text-xs text-red-700">{error}</p> : null}
            <div className="flex justify-end">
              <Button size="sm" loading={rebuilding} disabled={!dirty} onClick={rebuild}>
                <RefreshCw className="size-3.5" aria-hidden />
                أعد بناء السياق من المصادر الرسمية
              </Button>
            </div>
            <p className="text-[11px] text-ink-500">
              التعديل يعيد بناء TeacherContext على الخادم — إن صار الدرس خارج البرنامج الرسمي ظهر تحذير المراجعة، ولا يُحتفظ بسياق قديم.
            </p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function ContextRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-sand-50 px-3 py-2">
      <span className="block text-[11px] font-bold text-ink-400">{label}</span>
      <span className="block font-semibold text-ink-800">{value}</span>
    </div>
  );
}
