"use client";

import * as React from "react";
import { Plus, Trash2, FileDown, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { rubricLevelLabels, type RubricLevel } from "@/schemas/rubric";

/* ============================================================
 * مولّد شبكات المراقبة — الأستاذ يكتب المعايير والمنصة تولّد
 * جدولاً رسميًا جاهزًا للطبع (شبكة إدماج بمعايير وأوزان)
 * ============================================================ */

interface Criterion {
  name: string;
  weight: number;
  levels: Record<RubricLevel, string>;
}

const LEVELS: RubricLevel[] = ["excellent", "very_good", "good", "needs_improvement"];

const DEFAULT_CRITERIA: Criterion[] = [
  {
    name: "الملاءمة",
    weight: 4,
    levels: {
      excellent: "يوظف المعرفة الملائمة توظيفًا صحيحًا كاملًا",
      very_good: "يوظف المعرفة الملائمة مع سهو بسيط",
      good: "يوظف معرفة ملائمة جزئيًا",
      needs_improvement: "لا يوظف المعرفة الملائمة",
    },
  },
  {
    name: "الاستعمال السليم لأدوات المادة",
    weight: 3,
    levels: {
      excellent: "يستعمل أدوات المادة استعمالًا سليمًا ومنهجيًا",
      very_good: "يستعمل الأدوات مع أخطاء طفيفة",
      good: "يستعمل بعض الأدوات بصفة غير دقيقة",
      needs_improvement: "لا يستعمل أدوات المادة",
    },
  },
  {
    name: "الانسجام",
    weight: 2,
    levels: {
      excellent: "الإنتاج منظم ومنسجم ومتكامل",
      very_good: "الإنتاج منظم مع بعض الانقطاعات",
      good: "الإنتاج متقطع وغير منسجم",
      needs_improvement: "الإنتاج غير منظم",
    },
  },
  {
    name: "الإتقان",
    weight: 1,
    levels: {
      excellent: "إتقان اللغة والعرض الخالي من الأخطاء",
      very_good: "لغة سليمة مع أخطاء قليلة",
      good: "أخطاء لغوية تؤثر على الوضوح",
      needs_improvement: "أخطاء كثيرة تعيق الفهم",
    },
  },
];

export function RubricGenerator() {
  const { push } = useToast();
  const [task, setTask] = React.useState("");
  const [level, setLevel] = React.useState("");
  const [competency, setCompetency] = React.useState("");
  const [criteria, setCriteria] = React.useState<Criterion[]>(DEFAULT_CRITERIA);
  const [generating] = React.useState(false);

  const addCriterion = () => {
    setCriteria((prev) => [
      ...prev,
      {
        name: "",
        weight: 1,
        levels: { excellent: "", very_good: "", good: "", needs_improvement: "" },
      },
    ]);
  };

  const removeCriterion = (i: number) => {
    setCriteria((prev) => prev.filter((_, idx) => idx !== i));
  };

  const updateCriterion = (i: number, patch: Partial<Criterion>) => {
    setCriteria((prev) => prev.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));
  };

  const updateLevel = (i: number, lvl: RubricLevel, value: string) => {
    setCriteria((prev) =>
      prev.map((c, idx) => (idx === i ? { ...c, levels: { ...c.levels, [lvl]: value } } : c)),
    );
  };

  const printRubric = () => {
    // افتح نافذة طباعة بجدول رسمي
    const totalWeight = criteria.reduce((a, c) => a + c.weight, 0);
    const html = `
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<title>شبكة تقييم - ${task || "وضعية إدماجية"}${level ? ` - ${level}` : ""}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Segoe UI', Tahoma, sans-serif; padding: 20px; color: #12302b; }
  h1 { text-align: center; color: #0d9488; font-size: 18px; margin-bottom: 4px; }
  .info { text-align: center; font-size: 11px; color: #666; margin-bottom: 16px; }
  .meta { display: flex; justify-content: space-between; margin-bottom: 14px; font-size: 11px; }
  .meta span { border: 1px solid #ddd; padding: 6px 12px; border-radius: 6px; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th, td { border: 1px solid #0d9488; padding: 8px 6px; text-align: center; vertical-align: middle; }
  th { background: #e6f5f3; color: #0d9488; font-weight: 700; font-size: 12px; }
  td.crit { font-weight: 700; background: #fafafa; white-space: nowrap; }
  td.weight { font-weight: 700; color: #b45309; }
  .total { margin-top: 12px; text-align: center; font-size: 12px; font-weight: 700; color: #0d9488; }
  .sig { margin-top: 24px; display: flex; justify-content: space-around; font-size: 11px; color: #666; }
  .sig span { border-top: 1px solid #999; padding-top: 6px; width: 180px; text-align: center; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
  <h1>شبكة مراقبة الوضعية الإدماجية</h1>
  <div class="info">${task ? task : "وضعية إدماجية"} ${level ? `— ${level}` : ""}</div>
  ${competency ? `<div class="info" style="font-size:10px;color:#0d9488;">${competency}</div>` : ""}
  <div class="meta">
    <span>السنة الدراسية: …………</span>
    <span>القسم: …………</span>
    <span>التاريخ: …………</span>
  </div>
  <table>
    <tr>
      <th style="width:12%">المعيار</th>
      <th style="width:6%">النقطة</th>
      ${LEVELS.map((l) => `<th>${rubricLevelLabels[l]}</th>`).join("")}
    </tr>
    ${criteria
      .map(
        (c) => `
    <tr>
      <td class="crit">${c.name}</td>
      <td class="weight">/${c.weight}</td>
      ${LEVELS.map((l) => `<td>${c.levels[l] || "—"}</td>`).join("")}
    </tr>`,
      )
      .join("")}
  </table>
  <div class="total">المجموع: /${totalWeight} — النقطة النهائية: ………… / 20</div>
  <div class="sig">
    <span>توقيع الأستاذ(ة)</span>
    <span>توقيع الولي</span>
  </div>
  <script>window.onload = () => window.print()</script>
</body>
</html>`;
    const w = window.open("", "_blank");
    if (w) {
      w.document.write(html);
      w.document.close();
      push({ tone: "success", title: "الشبكة جاهزة", description: "نافذة الطباعة فُتحت — اختر «حفظ PDF» أو اطبع مباشرة" });
    }
  };

  return (
    <Card>
      <CardContent className="space-y-5 p-6">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-black text-ink-900">
            <Wand2 className="size-5 text-brand-700" aria-hidden />
            مولّد شبكة المراقبة
          </h2>
          <p className="mt-1 text-sm text-ink-500">
            اكتب المعايير وأوزانها — والمنصة تولّد جدولاً رسميًا جاهزًا للطبع
          </p>
        </div>

        {/* المعلومات العامة */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>المهمة / الوضعية</Label>
            <Input
              placeholder="مثال: تحليل وثيقة تاريخية حول..."
              value={task}
              onChange={(e) => setTask(e.target.value)}
            />
          </div>
          <div>
            <Label>المستوى</Label>
            <Input
              placeholder="مثال: السنة الثانية متوسط"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
            />
          </div>
        </div>
        <div>
          <Label>الكفاءة المستهدفة</Label>
          <Input
            placeholder="مثال: توظيف الوثائق في وضعيات دالة"
            value={competency}
            onChange={(e) => setCompetency(e.target.value)}
          />
        </div>

        {/* المعايير */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label>المعايير ({criteria.length})</Label>
            <Button type="button" variant="outline" size="sm" onClick={addCriterion}>
              <Plus className="size-4" aria-hidden />
              إضافة معيار
            </Button>
          </div>

          {criteria.map((c, i) => (
            <div key={i} className="rounded-xl border border-sand-200 bg-sand-50 p-3">
              <div className="flex items-center gap-2">
                <Input
                  className="flex-1"
                  placeholder={`المعيار ${i + 1}`}
                  value={c.name}
                  onChange={(e) => updateCriterion(i, { name: e.target.value })}
                />
                <Input
                  className="w-20 text-center"
                  aria-label="وزن المعيار"
                  type="number"
                  min={1}
                  max={10}
                  value={c.weight}
                  onChange={(e) => updateCriterion(i, { weight: Number(e.target.value) || 1 })}
                />
                <span className="text-xs font-bold text-amber-700">/{c.weight}</span>
                {criteria.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeCriterion(i)}
                    className="flex size-11 items-center justify-center rounded-lg text-red-500 hover:bg-red-50 hover:text-red-600 active:scale-90 transition-transform"
                    aria-label="حذف المعيار"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                )}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {LEVELS.map((lvl) => (
                  <div key={lvl}>
                    <span className="text-[10px] font-bold text-ink-500">
                      {rubricLevelLabels[lvl]}
                    </span>
                    <Input
                      className="mt-0.5 text-xs"
                      placeholder="الوصف الإجرائي…"
                      value={c.levels[lvl]}
                      onChange={(e) => updateLevel(i, lvl, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* أزرار */}
        <div className="flex items-center gap-3">
          <Button onClick={printRubric} disabled={generating} className="btn-shimmer">
            <FileDown className="size-4" aria-hidden />
            توليد الشبكة وطباعتها
          </Button>
          <span className="text-xs text-ink-400">
            المجموع: /{criteria.reduce((a, c) => a + c.weight, 0)} نقطة
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
