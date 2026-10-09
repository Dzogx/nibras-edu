"use client";

import * as React from "react";
import { CalendarDays, Printer } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label, Select } from "@/components/ui/form-controls";
import { getSituations, getAvailableSegments } from "@/data/situations";
import { getAssessmentRule } from "@/data/assessment-rules";

/* ============================================================
 * التوزيع السنوي الرسمي — الوثيقة الأولى التي تُطلب كل سبتمبر
 * توليد حتمي من بيانات المخططات السنوية الرسمية (بلا AI)
 * ============================================================ */

const LEVELS = [
  { id: "1AM", name: "السنة الأولى متوسط" },
  { id: "2AM", name: "السنة الثانية متوسط" },
  { id: "3AM", name: "السنة الثالثة متوسط" },
  { id: "4AM", name: "السنة الرابعة متوسط" },
];

const SUBJECTS = [
  { id: "sub-hist", name: "التاريخ" },
  { id: "sub-geo", name: "الجغرافيا" },
  { id: "sub-civ", name: "التربية المدنية" },
];

const HOURS: Record<string, Record<string, number[]>> = {
  "1AM": { "sub-hist": [8, 12, 7], "sub-geo": [10, 10, 7], "sub-civ": [10, 10, 7] },
  "2AM": { "sub-hist": [8, 10, 7], "sub-geo": [10, 10, 7], "sub-civ": [10, 9, 8] },
  "3AM": { "sub-hist": [8, 12, 7], "sub-geo": [10, 10, 7], "sub-civ": [10, 9, 8] },
  "4AM": { "sub-hist": [10, 10, 10], "sub-geo": [10, 10, 7], "sub-civ": [10, 9, 8] },
};

const TERM = ["الفصل الأول", "الفصل الثاني", "الفصل الثالث"];

export default function SchedulePage() {
  const [level, setLevel] = React.useState("1AM");
  const [subject, setSubject] = React.useState("sub-hist");

  const rows = React.useMemo(() => {
    const segments = getAvailableSegments(level, subject);
    const hours = HOURS[level]?.[subject] ?? [10, 10, 10];
    let week = 1;
    return segments.map((segName, i) => {
      const situations = getSituations(level, subject, segName);
      const rule = getAssessmentRule(LEVELS.find((l) => l.id === level)!.name, SUBJECTS.find((s) => s.id === subject)!.name);
      const seg = {
        name: segName,
        term: TERM[i] ?? "الفصل الثالث",
        hours: hours[i] ?? 10,
        situations: situations.map((s) => s.title),
        // أسبوع الانطلاق والتقدير: توزيع تقديري على أساس 32 أسبوعًا دراسيًا
        startWeek: week,
        weeks: Math.max(3, Math.round((hours[i] ?? 10) / 1.5)),
        examNote:
          i === 0
            ? "اختبار الفصل الأول (تقويم تشخيصي قبله)"
            : i === 1
              ? "اختبار الفصل الثاني"
              : "اختبار الفصل الثالث + مراجعة شاملة",
        rulePoints: `${rule.subjectPoints} ن`,
      };
      week += seg.weeks + 1; // + أسبوع للإدماج والاختبار
      return seg;
    });
  }, [level, subject]);

  const totalHours = rows.reduce((a, r) => a + r.hours, 0);
  const levelName = LEVELS.find((l) => l.id === level)!.name;
  const subjectName = SUBJECTS.find((s) => s.id === subject)!.name;
  const totalSituations = rows.reduce((a, r) => a + r.situations.length, 0);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <h1 className="flex items-center gap-2 text-xl font-black text-ink-900">
          <CalendarDays className="size-6 text-brand-700" aria-hidden />
          التوزيع السنوي الرسمي
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-600">
          وثيقة سبتمبر التي تُطلب منك أول شيء — مولّدة حتميًا من المخططات السنوية الرسمية 2022:
          المقاطع الثلاثة، وضعياتها الرسمية، الأحجام الساعية، التوزيع الأسبوعي التقديري، ومواعيد
          الاختبارات. اطبعها وقدّمها للإدارة كما هي.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-sand-300 bg-white p-4 print:hidden">
        <div className="min-w-44">
          <Label>المستوى</Label>
          <Select aria-label="المستوى" value={level} onChange={(e) => setLevel(e.target.value)}>
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </Select>
        </div>
        <div className="min-w-44">
          <Label>المادة</Label>
          <Select aria-label="المادة" value={subject} onChange={(e) => setSubject(e.target.value)}>
            {SUBJECTS.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </Select>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            /* احتياط حجب النوافذ: نفتح تبويبًا، وإن حُجب ننقل في نفس الصفحة */
            const url = `/api/schedule/print?level=${level}&subject=${subject}`;
            const win = window.open(url, "_blank");
            if (!win) window.location.href = url;
          }}
        >
          <Printer className="size-4" aria-hidden />
          طباعة / PDF
        </Button>
      </div>

      {/* الوثيقة القابلة للطباعة */}
      <Card>
        <CardContent className="p-6">
          <div className="mb-4 border-b-2 border-gray-800 pb-3 text-center">
            <p className="text-[11px] font-bold text-gray-500">الجمهورية الجزائرية الديمقراطية الشعبية — وزارة التربية الوطنية</p>
            <h1 className="mt-1 text-xl font-black text-gray-900">
              التوزيع السنوي لمادة {subjectName} — {levelName}
            </h1>
            <p className="mt-1 text-xs text-gray-600">
              السنة الدراسية 20…/20… • وفق المخططات السنوية الرسمية 2022 • المجموع: {totalHours} ساعة • {totalSituations} وضعية
            </p>
          </div>

          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr>
                {["الفصل", "المقطع", "الوضعيات التعليمية (بالترتيب الرسمي)", "الحجم الساعي", "الأسابيع (تقديري)", "التقويم"].map((h) => (
                  <th key={h} className="border border-gray-400 bg-gray-100 p-2 text-start font-black">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((seg, i) => (
                <tr key={i} className="align-top">
                  <td className="border border-gray-300 p-2 font-bold">{seg.term}</td>
                  <td className="border border-gray-300 p-2 font-bold text-teal-800">{seg.name}</td>
                  <td className="border border-gray-300 p-2 leading-relaxed">
                    <ol className="list-decimal ms-4 space-y-0.5">
                      {seg.situations.map((s, j) => (
                        <li key={j} className={s === "إدماج كلي" ? "font-black text-amber-800" : ""}>
                          {s === "إدماج كلي" ? "★ وضعية الإدماج الكلي" : s}
                        </li>
                      ))}
                    </ol>
                  </td>
                  <td className="border border-gray-300 p-2 text-center font-bold">{seg.hours} سا</td>
                  <td className="border border-gray-300 p-2 text-center">
                    {seg.startWeek} ← {seg.startWeek + seg.weeks - 1}
                  </td>
                  <td className="border border-gray-300 p-2 text-[11px] leading-relaxed">{seg.examNote}</td>
                </tr>
              ))}
              <tr className="bg-gray-50 font-black">
                <td className="border border-gray-300 p-2 text-center" colSpan={3}>المجموع السنوي</td>
                <td className="border border-gray-300 p-2 text-center">{totalHours} سا</td>
                <td className="border border-gray-300 p-2 text-center">≈ 32 أسبوعًا</td>
                <td className="border border-gray-300 p-2 text-center">{rows.length} اختبارات</td>
              </tr>
            </tbody>
          </table>

          <p className="mt-3 text-[11px] leading-relaxed text-gray-500">
            ملاحظات: ★ الوضعية الإدماجية تُنجز خلال الأسبوع الذي يسبق كل اختبار • التوزيع الأسبوعي
            تقديري وقابل للتكييف وفق الموقف الرسمي للسنة الدراسية • الاختبارات: {rows[0]?.rulePoints} لمادة
            {" "}{subjectName} حسب التنظيم الرسمي (مشترك تاريخ/جغرافيا أو مستقل للمدنية).
          </p>

          <div className="mt-8 grid grid-cols-2 border-t border-dashed border-gray-300 pt-5 text-center text-xs font-bold text-gray-600">
            <div>
              <p>توقيع الأستاذ(ة)</p>
              <p className="mt-10 border-t border-gray-400 pt-1 mx-8" aria-hidden />
            </div>
            <div>
              <p>تأشير المفتش(ة)</p>
              <p className="mt-10 border-t border-gray-400 pt-1 mx-8" aria-hidden />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
