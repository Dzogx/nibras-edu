"use client";

import * as React from "react";
import { CheckCircle2, Circle, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import {
  assessmentContentSchema,
  assessmentKindLabels,
  questionTypeLabels,
  questionTypes,
  type AssessmentContent,
  type Question,
  type QuestionType,
} from "@/schemas/assessment";
import { bloomLevelLabels, bloomLevels, difficultyLabels, difficultyLevels } from "@/schemas/common";
import { useResourceEditor } from "./use-resource-editor";
import { legacyCriterionFor, LEGACY_TAG_RULES } from "@/services/assessment-tagging";
import type { ResourceInfo } from "./lesson-view";
import { cn } from "@/lib/utils";

/** محرر التقويم/الاختبار — تحرير كامل للأسئلة حسب النوع */
export function AssessmentEditor({ resource }: { resource: ResourceInfo }) {
  const { content, patch, dirty, saving, save } = useResourceEditor<AssessmentContent>(
    resource,
    assessmentContentSchema,
  );

  const pointsSum = content.questions.reduce((a, q) => a + q.points, 0);

  function updateQuestion(index: number, questionPatch: Partial<Question>) {
    patch((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) => (i === index ? { ...q, ...questionPatch } : q)),
    }));
  }

  function addQuestion(type: QuestionType) {
    patch((prev) => ({
      ...prev,
      questions: [
        ...prev.questions,
        {
          id: Math.random().toString(36).slice(2, 10),
          type,
          text: "",
          options: type === "mcq" ? [
            { text: "", isCorrect: true },
            { text: "", isCorrect: false },
            { text: "", isCorrect: false },
          ] : [],
          pairs: [],
          orderItems: [],
          correctOrder: [],
          answer: "",
          points: 2,
          bloom: "understand",
          difficulty: "medium",
          sources: [],
        },
      ],
    }));
  }

  return (
    <div className="space-y-5">
      <Card className="sticky top-16 z-10">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge tone="default">{assessmentKindLabels[content.kind]}</Badge>
            <span className={cn("font-bold", pointsSum === content.totalPoints ? "text-emerald-700" : "text-amber-600")}>
              النقاط: {pointsSum} / {content.totalPoints}
            </span>
            <span className="font-bold text-ink-500">المدة: {content.durationMin} دقيقة</span>
          </div>
          <Button onClick={save} loading={saving} disabled={!dirty}>
            <Save className="size-4" aria-hidden />
            {dirty ? "حفظ" : "محفوظ ✓"}
          </Button>
        </CardContent>
      </Card>

      {/* وسم المعايير للوثائق السابقة للميزة — قاعدة شفافة حتمية */}
      {content.questions.some((q) => !q.criterion) && (
        <Card className="border-gold-300 bg-gold-50">
          <CardContent className="space-y-2 p-4">
            <p className="text-sm font-black text-gold-800">
              {content.questions.filter((q) => !q.criterion).length} سؤالًا بلا وسم معيار (وثيقة سابقة لميزة المعايير)
            </p>
            <details>
              <summary className="cursor-pointer text-xs font-bold text-gold-700">القاعدة الشفافة (حتمية، بلا ذكاء)</summary>
              <ul className="mt-1 space-y-0.5 text-[11px] text-gold-800">
                {LEGACY_TAG_RULES.map((r) => (
                  <li key={r.criterion}>• {r.label} ← {r.marks}</li>
                ))}
              </ul>
            </details>
            <Button
              variant="outline"
              className="border-gold-400 text-gold-800 hover:bg-gold-100"
              onClick={() =>
                patch((p) => ({
                  ...p,
                  questions: p.questions.map((q) => (q.criterion ? q : { ...q, criterion: legacyCriterionFor(q) })),
                }))
              }
            >
              <CheckCircle2 className="size-4" aria-hidden />
              وسم الأسئلة بلا معيار بالقاعدة
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="grid gap-3 p-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label>العنوان</Label>
            <Input value={content.title} onChange={(e) => patch((p) => ({ ...p, title: e.target.value }))} />
          </div>
          <div>
            <Label>مجموع النقاط</Label>
            <Input type="number" min={1} value={content.totalPoints}
              onChange={(e) => patch((p) => ({ ...p, totalPoints: Number(e.target.value) }))} />
          </div>
          <div>
            <Label>المدة (دقيقة)</Label>
            <Input type="number" min={5} value={content.durationMin}
              onChange={(e) => patch((p) => ({ ...p, durationMin: Number(e.target.value) }))} />
          </div>
          <div className="sm:col-span-2">
            <Label>تعليمات عامة للمتعلم</Label>
            <Textarea rows={2} value={content.instructions}
              onChange={(e) => patch((p) => ({ ...p, instructions: e.target.value }))} />
          </div>
        </CardContent>
      </Card>

      {/* الأسئلة */}
      {content.questions.map((question, i) => (
        <Card key={question.id}>
          <CardContent className="p-5">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Badge tone="default">السؤال {i + 1}</Badge>
              <Select
                className="h-9 w-40"
                value={question.type}
                onChange={(e) => updateQuestion(i, { type: e.target.value as QuestionType })}
                aria-label="نوع السؤال"
              >
                {questionTypes.map((t) => (
                  <option key={t} value={t}>{questionTypeLabels[t]}</option>
                ))}
              </Select>
              <Input
                type="number"
                min={0.5}
                step={0.5}
                className="h-9 w-20"
                value={question.points}
                onChange={(e) => updateQuestion(i, { points: Number(e.target.value) })}
                aria-label="نقاط السؤال"
              />
              <span className="text-xs font-bold text-ink-500">نقطة</span>
              <div className="ms-auto flex gap-1">
                <Select
                  className="h-9 w-28"
                  value={question.bloom}
                  onChange={(e) => updateQuestion(i, { bloom: e.target.value as Question["bloom"] })}
                  aria-label="مستوى بلوم"
                >
                  {bloomLevels.map((b) => (
                    <option key={b} value={b}>{bloomLevelLabels[b]}</option>
                  ))}
                </Select>
                <Select
                  className="h-9 w-24"
                  value={question.difficulty}
                  onChange={(e) => updateQuestion(i, { difficulty: e.target.value as Question["difficulty"] })}
                  aria-label="الصعوبة"
                >
                  {difficultyLevels.map((d) => (
                    <option key={d} value={d}>{difficultyLabels[d]}</option>
                  ))}
                </Select>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-9 text-red-500 hover:bg-red-50"
                  onClick={() =>
                    patch((p) => {
                      if (p.questions.length <= 1) return p;
                      return { ...p, questions: p.questions.filter((_, j) => j !== i) };
                    })
                  }
                  aria-label={`حذف السؤال ${i + 1}`}
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <Label>نص السؤال</Label>
                <Textarea rows={2} value={question.text} onChange={(e) => updateQuestion(i, { text: e.target.value })} />
              </div>

              {/* السند/الوثيقة (أساسي في الاجتماعيات) */}
              <div>
                <Label>السند / الوثيقة (اختياري)</Label>
                <Textarea
                  rows={3}
                  placeholder="نص الوثيقة أو وصف الجدول/الخريطة/المبيان المرافق للسؤال"
                  value={question.document ?? ""}
                  onChange={(e) => updateQuestion(i, { document: e.target.value || undefined })}
                />
              </div>

              {/* خيارات QCM */}
              {question.type === "mcq" ? (
                <div>
                  <Label>الخيارات — حدّد الصحيح</Label>
                  <div className="space-y-2">
                    {question.options.map((option, j) => (
                      <div key={j} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuestion(i, {
                              options: question.options.map((o, k) => ({ ...o, isCorrect: k === j })),
                            })
                          }
                          aria-label={option.isCorrect ? "الخيار الصحيح" : "تعيين كخيار صحيح"}
                          className={cn(
                            "rounded-lg p-1.5 transition-colors",
                            option.isCorrect ? "text-emerald-600" : "text-sand-300 hover:text-emerald-400",
                          )}
                        >
                          {option.isCorrect ? (
                            <CheckCircle2 className="size-5" aria-hidden />
                          ) : (
                            <Circle className="size-5" aria-hidden />
                          )}
                        </button>
                        <Input
                          value={option.text}
                          placeholder={`الخيار ${["أ", "ب", "ج", "د", "هـ"][j] ?? j + 1}`}
                          onChange={(e) =>
                            updateQuestion(i, {
                              options: question.options.map((o, k) =>
                                k === j ? { ...o, text: e.target.value } : o,
                              ),
                            })
                          }
                          aria-label={`الخيار ${j + 1}`}
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-9 shrink-0 text-red-500 hover:bg-red-50"
                          onClick={() =>
                            updateQuestion(i, {
                              options: question.options.filter((_, k) => k !== j),
                            })
                          }
                          aria-label={`حذف الخيار ${j + 1}`}
                        >
                          <Trash2 aria-hidden />
                        </Button>
                      </div>
                    ))}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        updateQuestion(i, {
                          options: [...question.options, { text: "", isCorrect: false }],
                        })
                      }
                    >
                      <Plus className="size-3.5" aria-hidden />
                      إضافة خيار
                    </Button>
                  </div>
                </div>
              ) : null}

              {/* المطابقة */}
              {question.type === "matching" ? (
                <div>
                  <Label>أزواج المطابقة</Label>
                  <div className="space-y-2">
                    {question.pairs.map((pair, j) => (
                      <div key={j} className="flex items-center gap-2">
                        <Input
                          value={pair.left}
                          placeholder="العنصر"
                          onChange={(e) =>
                            updateQuestion(i, {
                              pairs: question.pairs.map((p, k) => (k === j ? { ...p, left: e.target.value } : p)),
                            })
                          }
                          aria-label={`عنصر ${j + 1}`}
                        />
                        <span className="text-ink-500" aria-hidden>↔</span>
                        <Input
                          value={pair.right}
                          placeholder="المقابل"
                          onChange={(e) =>
                            updateQuestion(i, {
                              pairs: question.pairs.map((p, k) => (k === j ? { ...p, right: e.target.value } : p)),
                            })
                          }
                          aria-label={`مقابل ${j + 1}`}
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-9 shrink-0 text-red-500 hover:bg-red-50"
                          onClick={() => updateQuestion(i, { pairs: question.pairs.filter((_, k) => k !== j) })}
                          aria-label={`حذف الزوج ${j + 1}`}
                        >
                          <Trash2 aria-hidden />
                        </Button>
                      </div>
                    ))}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => updateQuestion(i, { pairs: [...question.pairs, { left: "", right: "" }] })}
                    >
                      <Plus className="size-3.5" aria-hidden />
                      إضافة زوج
                    </Button>
                  </div>
                </div>
              ) : null}

              {/* الترتيب */}
              {question.type === "ordering" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label>العناصر (بالترتيب المعروض)</Label>
                    <Textarea
                      rows={3}
                      value={question.orderItems.join("\n")}
                      placeholder="كل عنصر في سطر"
                      onChange={(e) =>
                        updateQuestion(i, {
                          orderItems: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean),
                        })
                      }
                    />
                  </div>
                  <div>
                    <Label>الترتيب الصحيح</Label>
                    <Textarea
                      rows={3}
                      value={question.correctOrder.join("\n")}
                      placeholder="كل عنصر في سطر بالترتيب الصحيح"
                      onChange={(e) =>
                        updateQuestion(i, {
                          correctOrder: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean),
                        })
                      }
                    />
                  </div>
                </div>
              ) : null}

              {/* الإجابة النموذجية */}
              <div>
                <Label>الإجابة النموذجية / مفتاح التصحيح</Label>
                <Textarea rows={2} value={question.answer} onChange={(e) => updateQuestion(i, { answer: e.target.value })} />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}

      {/* إضافة سؤال */}
      <Card>
        <CardContent className="p-5">
          <Label>إضافة سؤال جديد</Label>
          <div className="flex flex-wrap gap-2">
            {questionTypes.map((type) => (
              <Button key={type} variant="outline" size="sm" onClick={() => addQuestion(type)}>
                <Plus className="size-3.5" aria-hidden />
                {questionTypeLabels[type]}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button size="lg" onClick={save} loading={saving} disabled={!dirty}>
          <Save className="size-4" aria-hidden />
          {dirty ? "حفظ التعديلات" : "محفوظ ✓"}
        </Button>
      </div>
    </div>
  );
}
