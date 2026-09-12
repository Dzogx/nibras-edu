"use client";

import * as React from "react";
import { FileText, Move, CheckCircle2, XCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";

/* ============================================================
 * معمل الوثائق التفاعلي — التلميذ يسحب ويفلت الوثائق التاريخية
 * على الخط الزمني، والمعلم يرى النتيجة فورًا
 * ============================================================ */

interface TimelineEvent {
  id: string;
  year: number;
  label: string;
  description: string;
}

interface DraggableDoc {
  id: string;
  label: string;
  correctYear: number;
}

const SAMPLE_EVENTS: { events: TimelineEvent[]; docs: DraggableDoc[] } = {
  events: [
    { id: "e1", year: 622, label: "الهجرة النبوية", description: "بداية التقويم الهجري" },
    { id: "e2", year: 632, label: "وفاة الرسول ﷺ", description: "بداية عهد الخلفاء الراشدين" },
    { id: "e3", year: 661, label: "قيام الدولة الأموية", description: "انتقال الخلافة إلى دمشق" },
    { id: "e4", year: 750, label: "قيام الدولة العباسية", description: "انتقال مركز الخلافة إلى بغداد" },
    { id: "e5", year: 909, label: "قيام الدولة الفاطمية", description: "في إفريقية ثم مصر" },
  ],
  docs: [
    { id: "d1", label: "صحيفة المدينة", correctYear: 622 },
    { id: "d2", label: "فتح الأندلس", correctYear: 711 },
    { id: "d3", label: "بيعة العقبة", correctYear: 620 },
    { id: "d4", label: "معركة بلاط الشهداء", correctYear: 732 },
  ],
};

export function DocumentLab() {
  const { push } = useToast();
  const [placed, setPlaced] = React.useState<Record<string, number>>({});
  const [dragging, setDragging] = React.useState<string | null>(null);
  const [showResults, setShowResults] = React.useState(false);

  const events = SAMPLE_EVENTS.events;
  const docs = SAMPLE_EVENTS.docs;

  const handleDrop = (docId: string, year: number) => {
    setPlaced((prev) => ({ ...prev, [docId]: year }));
    setShowResults(false);
  };

  const checkAnswers = () => {
    setShowResults(true);
    const correct = docs.filter((d) => placed[d.id] === d.correctYear).length;
    push({
      tone: correct === docs.length ? "success" : "info",
      title: `${correct} من ${docs.length} صحيحة`,
      description: correct === docs.length ? "ممتاز! كل الوثائق في موضعها الصحيح" : "راجع الوثائق غير الصحيحة وحاول مجددًا",
    });
  };

  const reset = () => {
    setPlaced({});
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
            اسحب كل وثيقة وضعها في المكان الصحيح على الخط الزمني
          </p>
        </div>

        {/* الوثائق القابلة للسحب */}
        <div className="flex flex-wrap gap-2">
          {docs
            .filter((d) => !placed[d.id])
            .map((d) => (
              <div
                key={d.id}
                draggable
                onDragStart={() => setDragging(d.id)}
                onDragEnd={() => setDragging(null)}
                className={`cursor-grab rounded-xl border-2 border-brand-300 bg-brand-50 px-3 py-2 text-sm font-bold text-brand-800 transition-all active:cursor-grabbing ${
                  dragging === d.id ? "opacity-50 scale-95" : "hover:scale-105"
                }`}
              >
                <Move className="me-1 inline size-3.5" aria-hidden />
                {d.label}
              </div>
            ))}
          {docs.every((d) => placed[d.id]) && (
            <p className="text-sm font-bold text-emerald-600">كل الوثائق وُضعت ✓</p>
          )}
        </div>

        {/* الخط الزمني */}
        <div className="relative overflow-x-auto rounded-xl border border-sand-200 bg-gradient-to-b from-sand-50 to-white p-4">
          <div className="relative min-w-[600px]">
            {/* الخط */}
            <div className="absolute top-1/2 h-1 w-full -translate-y-1/2 rounded-full bg-gradient-to-l from-brand-500 to-amber-400" />

            {/* الأحداث */}
            <div className="relative flex justify-between">
              {events.map((e) => (
                <div key={e.id} className="relative flex flex-col items-center" style={{ width: 110 }}>
                  {/* نقطة */}
                  <span className="z-10 flex size-4 items-center justify-center rounded-full border-2 border-brand-600 bg-white" />

                  {/* منتصف الخط — منطقة الإفلات */}
                  <div
                    onDragOver={(ev) => ev.preventDefault()}
                    onDrop={(ev) => {
                      ev.preventDefault();
                      if (dragging) handleDrop(dragging, e.year);
                    }}
                    className="absolute top-1/2 -translate-y-1/2 transform"
                  >
                    <div className="flex min-h-[36px] min-w-[90px] items-center justify-center rounded-lg border-2 border-dashed border-brand-300 bg-white/60 p-1 transition-colors hover:border-brand-500 hover:bg-brand-50">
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
                    <p className="text-[11px] font-black text-ink-900">{e.year}</p>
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
      </CardContent>
    </Card>
  );
}
