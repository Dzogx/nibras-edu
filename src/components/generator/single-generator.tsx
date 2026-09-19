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
import { CHAIN_STORAGE_KEY } from "@/components/chain/chain-actions";
import { ChainContextCard } from "@/components/chain/chain-context-card";
import type { ChainContext } from "@/schemas/chain";

interface LessonItem {
  id: string;
  title: string;
  level: string;
  subject: string;
}

/** توليد مورد منفرد (بطاقة/خريطة/أنشطة/تقويم/اختبار/شبكة تقييم/وضعية تعليمية) */
export function SingleGenerator({
  defaultType,
  defaultKind,
  chain = false,
}: {
  defaultType: string;
  defaultKind?: string;
  /** جاء المستخدم من زر تسلسل — اقرأ السياق الموروث وعبّئ مسبقًا */
  chain?: boolean;
}) {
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

  /* ═══ السياق المتسلسل: يُقرأ مرة واحدة عند الفتح ═══ */
  const [chainContext, setChainContext] = React.useState<ChainContext | null>(null);
  React.useEffect(() => {
    if (!chain) return;
    try {
      const raw = sessionStorage.getItem(CHAIN_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as ChainContext;
      /* السياق صالح فقط إذا كان هدفُه نوع هذه الصفحة */
      const expectedTarget =
        defaultType === "assessment" ? (defaultKind === "exam" ? "assessment" : "assessment") : defaultType;
      if (parsed.target === "reassessment" || parsed.target === expectedTarget || parsed.target === defaultType) {
        setChainContext(parsed);
      }
    } catch {
      /* سياق تالف — نتجاهله ونفتح النموذج العادي */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chain]);

  const lessons = lessonsData?.lessons ?? [];
  const type = defaultType;

  /* ═══ التعبئة المسبقية من السياق الموروث ═══ */
  React.useEffect(() => {
    if (!chainContext) return;
    /* 1) الدرس: من معرف الدرس المصدر، أو بمطابقة العنوان/المستوى/المادة */
    const byId = chainContext.source.lessonId
      ? lessons.find((l) => l.id === chainContext.source.lessonId)
      : undefined;
    const byMatch = lessons.find(
      (l) =>
        chainContext.anchor.lessonTitle &&
        (l.title === chainContext.anchor.lessonTitle ||
          l.title.includes(chainContext.anchor.lessonTitle)) &&
        (!chainContext.anchor.level || l.level === chainContext.anchor.level) &&
        (!chainContext.anchor.subject || l.subject === chainContext.anchor.subject),
    );
    const target = byId ?? byMatch;
    if (target) {
      setLessonId(target.id);
    } else if (!chainContext.source.lessonId && chainContext.anchor.lessonTitle) {
      /* لا درس مطابق — عنوان مستقل معبأ من الدرس */
      setStandaloneTitle(chainContext.anchor.lessonTitle);
    }
    /* 2) الخيارات من التعبئة المسبقة للمحرك */
    const pre = chainContext.prefill as Record<string, unknown>;
    if (typeof pre.kind === "string") setKind(pre.kind);
    if (typeof pre.questionCount === "number") setQuestionCount(pre.questionCount);
    if (typeof pre.totalPoints === "number") setPoints(pre.totalPoints);
    if (typeof pre.durationMin === "number") setDuration(pre.durationMin);
    if (typeof pre.count === "number") setCount(pre.count);
    if (typeof pre.difficulty === "string") setDifficulty(pre.difficulty as typeof difficulty);
    if (typeof pre.objective === "string" && pre.objective && !lessonId) {
      setStandaloneTitle((t) => t || (pre.objective as string));
    }
    if (typeof pre.lessonContext === "string" && pre.lessonContext && !chainContext.source.lessonId) {
      setStandaloneTitle((t) => t || (pre.lessonContext as string));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chainContext, lessons.length]);

  const typeLabels: Record<string, string> = {
    active_card: "بطاقة تعلم نشط",
    mind_map: "خريطة ذهنية",
    activities: "أنشطة صفية",
    assessment: "تقويم / اختبار",
    rubric: "شبكة تقييم",
    learning_situation: "وضعية تعليمية تعلمية",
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
    if (type === "learning_situation") {
      if (chainContext?.competency) options.competency = chainContext.competency;
      if (chainContext?.objectives.length) options.objectives = chainContext.objectives;
      options.durationMin = duration <= 5 ? 30 : Math.min(45, duration);
    }
    if (type === "activities") {
      options.difficulty = difficulty;
      options.count = count;
      if (chainContext?.prefill.objective) options.objective = chainContext.prefill.objective;
    }
    if (type === "assessment") {
      options.kind = kind;
      options.difficulty = difficulty;
      options.questionCount = questionCount;
      options.totalPoints = points;
      options.durationMin = duration;
      if (chainContext?.prefill.lessonContext) options.lessonContext = chainContext.prefill.lessonContext;
    }
    if (type === "rubric") {
      options.task = standaloneTitle.trim() || `تقويم منتجات نشاط ${lessons.find((l) => l.id === lessonId)?.title ?? ""}`;
      options.criteriaCount = 4;
    }
    /* ختم السلسلة: نسب الوثيقة إلى مصدرها
       P4.3: تقويم التحقق يحمل أيضًا التقويم المصدر وأضعف معيار
       من لقطة المعالجة — لضمان سلامة الربط والتتبع */
    if (chainContext) {
      options.chain = {
        sourceType: chainContext.source.type,
        sourceId: chainContext.source.id,
        lessonId: chainContext.source.lessonId,
        target: chainContext.target,
        ...(chainContext.prefill.sourceAssessmentId
          ? { sourceAssessmentId: String(chainContext.prefill.sourceAssessmentId) }
          : {}),
        ...(chainContext.weakestCriterion
          ? { weakestCriterion: chainContext.weakestCriterion }
          : {}),
      };
    }
    try {
      const result = await api<{ resourceId: string }>(`/api/generate/${type}`, {
        method: "POST",
        body: JSON.stringify({ lessonId: lessonId || undefined, options }),
      });
      push({ tone: "success", title: "تم التوليد بنجاح 🎉" });
      sessionStorage.removeItem(CHAIN_STORAGE_KEY);
      if (lessonId) {
        const tab =
          type === "learning_situation" ? "learning_situation" : type === "assessment" ? kind : type;
        router.push(`/lessons/${lessonId}?tab=${tab}&rid=${result.resourceId}`);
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
          {chainContext ? "توليد من سياق موروث" : `توليد ${typeLabels[type] ?? "مورد"} جديد`}
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          {chainContext
            ? "البيانات أدناه معبأة مسبقًا من الوثيقة المصدر — عدّل ما تشاء ثم ولّد"
            : "اربطه بدرس موجود لتغذيته بمعلومات الدرس، أو أنشئه مستقلًا"}
        </p>
      </div>

      {chainContext ? (
        <ChainContextCard context={chainContext} onContextUpdate={setChainContext} />
      ) : null}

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

          {type === "activities" || type === "learning_situation" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>مستوى الصعوبة</Label>
                <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}>
                  {difficultyLevels.map((d) => (
                    <option key={d} value={d}>{difficultyLabels[d]}</option>
                  ))}
                </Select>
              </div>
              {type === "activities" ? (
                <div>
                  <Label htmlFor="count">عدد الأنشطة</Label>
                  <Input id="count" type="number" min={1} max={6} value={count}
                    onChange={(e) => setCount(Number(e.target.value))} />
                </div>
              ) : (
                <div>
                  <Label htmlFor="ls-duration">زمن الوضعية (دقيقة)</Label>
                  <Input id="ls-duration" type="number" min={5} max={60} value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))} />
                </div>
              )}
            </div>
          ) : null}

          {type === "activities" ? (
            <p className="text-xs text-ink-500">
              الأنواع: {activityTypes.map((t) => activityTypeLabels[t]).join("، ")}
            </p>
          ) : null}

          {type === "learning_situation" ? (
            <p className="text-xs text-ink-500">
              وضعية-مشكلة من واقع المتعلم: سياق قصير + مشكلة + تعليمة إجرائية + إنتاج منتظر — وفق المواصفة البيداغوجية للوضعيات التعليمية.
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
