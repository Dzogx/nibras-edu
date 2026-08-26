"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Rocket } from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { activityTypeLabels, activityTypes } from "@/schemas/activities";
import { difficultyLabels, difficultyLevels } from "@/schemas/common";
import { questionTypeLabels, questionTypes } from "@/schemas/assessment";

interface LessonItem {
  id: string;
  title: string;
  level: string;
  subject: string;
}

/** توليد مورد منفرد (بطاقة/خريطة/أنشطة/تقويم/اختبار/شبكة تقييم) */
export function SingleGenerator({ defaultType, defaultKind }: { defaultType: string; defaultKind?: string }) {
  const router = useRouter();
  const { push } = useToast();
  const { data: lessonsData } = useQuery({
    queryKey: ["lessons"],
    queryFn: () => api<{ lessons: LessonItem[] }>("/api/lessons"),
  });

  const [lessonId, setLessonId] = React.useState("");
  const [standaloneTitle, setStandaloneTitle] = React.useState("");
  const [difficulty, setDifficulty] = React.useState<"easy" | "medium" | "hard">("medium");
  const [count, setCount] = React.useState(4);
  const [questionCount, setQuestionCount] = React.useState(6);
  const [points, setPoints] = React.useState(20);
  const [duration, setDuration] = React.useState(45);
  const [kind, setKind] = React.useState(defaultKind ?? "formative");
  const [loading, setLoading] = React.useState(false);

  const lessons = lessonsData?.lessons ?? [];
  const type = defaultType;

  const typeLabels: Record<string, string> = {
    active_card: "بطاقة تعلم نشط",
    mind_map: "خريطة ذهنية",
    activities: "أنشطة صفية",
    assessment: "تقويم / اختبار",
    rubric: "شبكة تقييم",
  };

  async function generate() {
    if (!lessonId && standaloneTitle.trim().length < 3) {
      push({
        tone: "warning",
        title: "اختر درسًا موجودًا أو أدخل عنوانًا للمورد المستقل (3 أحرف على الأقل).",
      });
      return;
    }
    setLoading(true);
    const options: Record<string, unknown> = {};
    if (!lessonId) options.title = standaloneTitle;
    if (type === "activities") {
      options.difficulty = difficulty;
      options.count = count;
    }
    if (type === "assessment") {
      options.kind = kind;
      options.difficulty = difficulty;
      options.questionCount = questionCount;
      options.totalPoints = points;
      options.durationMin = duration;
    }
    if (type === "rubric") {
      options.task = standaloneTitle.trim() || `تقويم منتجات نشاط ${lessons.find((l) => l.id === lessonId)?.title ?? ""}`;
      options.criteriaCount = 4;
    }
    try {
      const result = await api<{ resourceId: string }>(`/api/generate/${type}`, {
        method: "POST",
        body: JSON.stringify({ lessonId: lessonId || undefined, options }),
      });
      push({ tone: "success", title: "تم التوليد بنجاح 🎉" });
      if (lessonId) {
        router.push(`/lessons/${lessonId}?tab=${type}&rid=${result.resourceId}`);
      } else {
        router.push(`/library?open=${type}:${result.resourceId}`);
      }
      router.refresh();
    } catch (err) {
      push({
        tone: "error",
        title: "تعذّر التوليد",
        description: err instanceof Error ? err.message : "أعد المحاولة.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-ink-900">
          توليد {typeLabels[type] ?? "مورد"} جديد
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          اربطه بدرس موجود لتغذيته بمعلومات الدرس، أو أنشئه مستقلًا
        </p>
      </div>

      <Card>
        <CardContent className="space-y-4 p-5 md:p-6">
          <div>
            <Label>الدرس المرتبط</Label>
            <Select value={lessonId} onChange={(e) => setLessonId(e.target.value)}>
              <option value="">— مورد مستقل (بدون درس) —</option>
              {lessons.map((lesson) => (
                <option key={lesson.id} value={lesson.id}>
                  {lesson.title} — {lesson.subject} ({lesson.level})
                </option>
              ))}
            </Select>
          </div>

          {!lessonId ? (
            <div>
              <Label htmlFor="standalone" required={type === "rubric"}>
                {type === "rubric" ? "المهمة المقيَّمة" : "عنوان / موضوع المورد"}
              </Label>
              <Input
                id="standalone"
                placeholder={
                  type === "rubric"
                    ? "مثال: إنجاز وضعية إدماجية حول التلوث المائي"
                    : "مثال: نشاط حول التلوث المائي"
                }
                value={standaloneTitle}
                onChange={(e) => setStandaloneTitle(e.target.value)}
              />
            </div>
          ) : null}

          {type === "assessment" ? (
            <>
              <div>
                <Label>النوع</Label>
                <Select value={kind} onChange={(e) => setKind(e.target.value)}>
                  <option value="formative">تقويم تكويني</option>
                  <option value="exam">اختبار</option>
                </Select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="qcount">عدد الأسئلة</Label>
                  <Input id="qcount" type="number" min={1} max={20} value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))} />
                </div>
                <div>
                  <Label htmlFor="points">مجموع النقاط</Label>
                  <Input id="points" type="number" min={1} max={100} value={points}
                    onChange={(e) => setPoints(Number(e.target.value))} />
                </div>
                <div>
                  <Label htmlFor="duration">المدة (دقيقة)</Label>
                  <Input id="duration" type="number" min={5} max={120} value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))} />
                </div>
                <div>
                  <Label>مستوى الصعوبة</Label>
                  <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}>
                    {difficultyLevels.map((d) => (
                      <option key={d} value={d}>{difficultyLabels[d]}</option>
                    ))}
                  </Select>
                </div>
              </div>
              <p className="text-xs text-ink-500">
                أنواع الأسئلة المدعومة: {questionTypes.map((t) => questionTypeLabels[t]).join("، ")}
              </p>
            </>
          ) : null}

          {type === "activities" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>مستوى الصعوبة</Label>
                <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}>
                  {difficultyLevels.map((d) => (
                    <option key={d} value={d}>{difficultyLabels[d]}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="count">عدد الأنشطة</Label>
                <Input id="count" type="number" min={1} max={6} value={count}
                  onChange={(e) => setCount(Number(e.target.value))} />
              </div>
            </div>
          ) : null}

          {type === "activities" ? (
            <p className="text-xs text-ink-500">
              الأنواع: {activityTypes.map((t) => activityTypeLabels[t]).join("، ")}
            </p>
          ) : null}

          <div className="flex justify-end border-t border-sand-200 pt-4">
            <Button size="lg" loading={loading} onClick={generate}>
              <Rocket className="size-4" aria-hidden />
              توليد الآن
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
