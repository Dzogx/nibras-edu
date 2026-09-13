"use client";

import * as React from "react";
import { FileText, Move, CheckCircle2, XCircle, RotateCcw, ExternalLink, MousePointerClick } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { LAB_SETS, labYearLabel, labDocBankUrl, type LabLevel } from "@/data/lab-documents";

/* ============================================================
 * معمل الوثائق التفاعلي — التلميذ يرتّب الوثائق التاريخية المعلمية
 * على الخط الزمني (سحب على الحاسوب، نقر على الهاتف)،
 * وكل وثيقة مرتبطة بسندها الحقيقي في بنك سندات الزملاء.
 * ============================================================ */

export function DocumentLab() {
  const { push } = useToast();
  const [level, setLevel] = React.useState<LabLevel>("1AM");
  const [placed, setPlaced] = React.useState<Record<string, number>>({});
  const [dragging, setDragging] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [showResults, setShowResults] = React.useState(false);

  const set = LAB_SETS.find((s) => s.level === level) ?? LAB_SETS[0]!;
  const events = set.events;
  const docs = set.docs;

  const switchLevel = (next: LabLevel) => {
    setLevel(next);
    setPlaced({});
    setSelected(null);
    setShowResults(false);
  };

  const placeDoc = (docId: string, year: number) => {
    setPlaced((prev) => ({ ...prev, [docId]: year }));
    setSelected(null);
    setShowResults(false);
  };

  const checkAnswers = () => {
    setShowResults(true);
    const correct = docs.filter((d) => placed[d.id] === d.correctYear).length;
    const answered = docs.filter((d) => placed[d.id] !== undefined).length;
    push({
      tone: correct === docs.length ? "success" : "info",
      title: `${correct} من ${docs.length} صحيحة`,
      description:
        correct === docs.length
          ? "ممتاز! كل الوثائق في موضعها الصحيح"
          : answered < docs.length
            ? "بقيت وثائق غير موضوعة — أكمل الترتيب ثم تحقق مجددًا"
            : "راجع الوثائق غير الصحيحة: قرأ بطاقة كل وثيقة أدناه ثم أعد المحاولة",
    });
  };

  const reset = () => {
    setPlaced({});
    setSelected(null);
    setShowResults(false);
  };

  return (
    <Card>
      <CardContent className="space-y-5 p-6">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-black text-ink-900">
            <FileText className="size-5 text-brand-700" aria-hidden />
            معمل الوثائق التفاعلي
          </h2>
          <p className="mt-1 text-sm text-ink-500">
            اسحب كل وثيقة إلى الحدث الذي تعود إليه على الخط الزمني — أو انقر الوثيقة ثم انقر الموضع (للهاتف)
          </p>
        </div>

        {/* تبويبات المستويات */}
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="اختيار المستوى">
          {LAB_SETS.map((s) => (
            <button
              key={s.level}
              type="button"
              role="tab"
              aria-selected={s.level === level}
              onClick={() => switchLevel(s.level)}
              className={`rounded-xl border px-4 py-2.5 text-sm font-bold transition-colors ${
                s.level === level
                  ? "border-brand-700 bg-brand-700 text-white shadow-soft"
                  : "border-sand-300 bg-white text-ink-700 hover:bg-sand-100"
              }`}
            >
              {s.levelName}
            </button>
          ))}
        </div>

        {/* عنوان المجموعة */}
        <div className="rounded-xl border border-brand-200 bg-brand-50/60 px-4 py-3">
          <p className="text-sm font-black text-brand-900">{set.title}</p>
          <p className="mt-0.5 text-[11px] font-bold text-brand-700">{set.segment}</p>
        </div>

        {/* الوثائق القابلة للسحب / النقر */}
        <div className="flex flex-wrap items-center gap-2">
          {docs
            .filter((d) => !placed[d.id])
            .map((d) => (
              <div
                key={d.id}
                draggable
                onDragStart={() => setDragging(d.id)}
                onDragEnd={() => setDragging(null)}
                onClick={() => setSelected(selected === d.id ? null : d.id)}
                title={d.description}
                className={`cursor-grab rounded-xl border-2 px-3 py-2 text-sm font-bold transition-all active:cursor-grabbing ${
                  selected === d.id || dragging === d.id
                    ? "scale-105 border-amber-500 bg-amber-100 text-amber-900"
                    : "border-brand-300 bg-brand-50 text-brand-800 hover:scale-105"
                }`}
              >
                <Move className="me-1 inline size-3.5" aria-hidden />
                {d.label}
              </div>
            ))}
          {docs.every((d) => placed[d.id]) && (
            <p className="text-sm font-bold text-emerald-600">كل الوثائق وُضعت ✓</p>
          )}
          {selected ? (
            <p className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
              <MousePointerClick className="size-3.5" aria-hidden />
              انقر الآن الموضع الصحيح على الخط
            </p>
          ) : null}
        </div>

        {/* الخط الزمني */}
        <div className="relative overflow-x-auto rounded-xl border border-sand-200 bg-gradient-to-b from-sand-50 to-white p-4">
          <div className="relative min-w-[640px]">
            {/* الخط */}
            <div className="absolute top-1/2 h-1 w-full -translate-y-1/2 rounded-full bg-gradient-to-l from-brand-500 to-amber-400" />

            {/* الأحداث */}
            <div className="relative flex justify-between">
              {events.map((e) => (
                <div key={e.id} className="relative flex flex-col items-center" style={{ width: 110 }}>
                  {/* نقطة */}
                  <span className="z-10 flex size-4 items-center justify-center rounded-full border-2 border-brand-600 bg-white" />

                  {/* منتصف الخط — منطقة الإفلات والنقر */}
                  <div
                    onDragOver={(ev) => ev.preventDefault()}
                    onDrop={(ev) => {
                      ev.preventDefault();
                      if (dragging) placeDoc(dragging, e.year);
                    }}
                    onClick={() => {
                      if (selected) placeDoc(selected, e.year);
                    }}
                    title={e.description}
                    className="absolute top-1/2 -translate-y-1/2 transform"
                  >
                    <div
                      className={`flex min-h-[36px] min-w-[90px] items-center justify-center rounded-lg border-2 border-dashed p-1 transition-colors ${
                        selected
                          ? "animate-pulse border-amber-500 bg-amber-50"
                          : "border-brand-300 bg-white/60 hover:border-brand-500 hover:bg-brand-50"
                      }`}
                    >
                      {docs
                        .filter((d) => placed[d.id] === e.year)
                        .map((d) => (
                          <span
                            key={d.id}
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                              showResults
                                ? placed[d.id] === d.correctYear
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-red-100 text-red-800"
                                : "bg-brand-100 text-brand-800"
                            }`}
                          >
                            {d.label}
                            {showResults && (
                              placed[d.id] === d.correctYear ? (
                                <CheckCircle2 className="ms-0.5 inline size-3 text-emerald-600" aria-hidden />
                              ) : (
                                <XCircle className="ms-0.5 inline size-3 text-red-500" aria-hidden />
                              )
                            )}
                          </span>
                        ))}
                    </div>
                  </div>

                  {/* التسمية */}
                  <div className="mt-3 text-center">
                    <p className="text-[11px] font-black text-ink-900">{labYearLabel(e.year)}</p>
                    <p className="text-[10px] leading-tight text-ink-500">{e.label}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* أزرار */}
        <div className="flex gap-3">
          <Button
            onClick={checkAnswers}
            disabled={Object.keys(placed).length === 0}
            className="btn-shimmer"
          >
            تحقق من الإجابات
          </Button>
          <Button variant="outline" onClick={reset}>
            <RotateCcw className="size-4" aria-hidden />
            إعادة
          </Button>
        </div>

        {/* بطاقات الوثائق + روابط البنك */}
        <div className="rounded-xl border border-sand-200 bg-sand-50/60 p-4">
          <p className="text-sm font-black text-ink-900">بطاقات الوثائق — السندات الحقيقية من بنك الزملاء</p>
          <p className="mt-0.5 text-[11px] text-ink-500">
            اعرضها على التلاميذ قبل النشاط أو اطبعها — كل وثيقة بسندها الأصلي
          </p>
          <ul className="mt-3 space-y-2">
            {docs.map((d) => {
              const bank = labDocBankUrl(d);
              return (
                <li key={d.id} className="rounded-lg border border-sand-200 bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13px] font-black text-ink-900">
                      {d.label}
                      <span className="ms-2 rounded-md bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-700">
                        {labYearLabel(d.correctYear)}
                      </span>
                    </p>
                    {bank ? (
                      <a
                        href={bank.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-brand-300 bg-brand-50 px-3 py-2 text-[11.5px] font-bold text-brand-800 hover:bg-brand-100 active:scale-95 transition-transform"
                      >
                        <ExternalLink className="size-3.5" aria-hidden />
                        السند في البنك
                      </a>
                    ) : (
                      <span className="text-[10px] text-ink-400">من الكتاب المدرسي</span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-ink-600">{d.description}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
