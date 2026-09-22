"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  BookOpenCheck,
  ClipboardList,
  FileText,
  GitBranch,
  HeartPulse,
  Info,
  Lightbulb,
  ListChecks,
  Map,
  Plus,
  Table2,
  Heart,
  Sparkles,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ArabicSpeech } from "@/components/lesson/arabic-speech";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Tabs } from "@/components/ui/tabs";
import { LessonPlanEditor } from "./lesson-plan-editor";
import { ActiveCardEditor } from "./active-card-editor";
import { MindMapEditor } from "@/components/mindmap/mind-map-editor";
import { ActivitiesEditor } from "./activities-editor";
import { AssessmentEditor } from "./assessment-editor";
import { RubricEditor } from "./rubric-editor";
import { DemoBanner, ResourceToolbar } from "./resource-toolbar";
import { ChainActions } from "@/components/chain/chain-actions";
import { CHAIN_ACTIONS } from "@/schemas/chain";
import { SituationCorrector } from "./situation-corrector";
import { LearningSituationEditor } from "./learning-situation-editor";
import { TimelinePanel, ChallengePanel } from "./timeline-challenge";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { strategyDisplayName } from "@/data/strategy-labels";
import type { LessonMeta, ObjectivesSet } from "@/schemas/lesson";
import type { ResourceType } from "@/schemas/common";

export interface LessonInfo {
  id: string;
  title: string;
  meta: LessonMeta;
  objectives: ObjectivesSet | null;
  strategy: string | null;
  status: string;
  updatedAt: string;
}

export interface ResourceInfo {
  id: string;
  type: ResourceType;
  kind: string | null;
  title: string;
  content: unknown;
  isFavorite: boolean;
  tags: string[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface LessonDocumentInfo {
  id: string;
  fileName: string;
  characters: number;
}

export function LessonView({
  lesson,
  resources,
  documents = [],
  initialTab,
  initialResourceId,
}: {
  lesson: LessonInfo;
  resources: ResourceInfo[];
  documents?: LessonDocumentInfo[];
  initialTab?: string;
  initialResourceId?: string;
}) {
  const queryClient = useQueryClient();
  const { push } = useToast();

  const [tab, setTab] = React.useState<string>(() => {
    if (initialTab) return initialTab;
    return "lesson_plan";
  });
  /* P4.3: فتح مورد محدد (?rid=) — يُفتح المورد نفسه لا أول مورد من النوع */
  const [focusRid, setFocusRid] = React.useState<string | null>(null);

  const plan = resources.find((r) => r.type === "lesson_plan") ?? null;
  const card = resources.find((r) => r.type === "active_card") ?? null;
  const map = resources.find((r) => r.type === "mind_map") ?? null;
  // الفروق الفردية: الوسم داخل المحتوى (compatibility مع قيود قاعدة البيانات)
  const diffVariant = (r: (typeof resources)[number]) =>
    (r.content as { differentiation?: { variant?: string } })?.differentiation?.variant;
  const isPlain = (r: (typeof resources)[number]) => !diffVariant(r);
  const formative =
    (focusRid
      ? resources.find(
          (r) =>
            r.id === focusRid &&
            r.type === "assessment" &&
            r.kind === "formative" &&
            isPlain(r),
        )
      : null) ??
    resources.find((r) => r.type === "assessment" && r.kind === "formative" && isPlain(r)) ??
    null;
  const exam =
    (focusRid
      ? resources.find(
          (r) => r.id === focusRid && r.type === "assessment" && r.kind === "exam" && isPlain(r),
        )
      : null) ??
    resources.find((r) => r.type === "assessment" && r.kind === "exam" && isPlain(r)) ??
    null;
  const rubric = resources.find((r) => r.type === "rubric" && isPlain(r)) ?? null;
  const plainActivities = resources.find((r) => r.type === "activities" && isPlain(r)) ?? null;
  const activities = plainActivities;
  /* الوضعية التعليمية: مورد أنشطة بوسم docType داخلي (بلا تغيير قاعدة بيانات) */
  const learningSituation =
    resources.find(
      (r) => r.type === "activities" && (r.content as { docType?: string })?.docType === "learning_situation",
    ) ?? null;
  /* مذكرة المعالجة: مورد مذكرة بوسم kind/meta */
  const remediationPlan =
    resources.find(
      (r) =>
        r.type === "lesson_plan" &&
        ((r.content as { meta?: { sequence?: string; title?: string } })?.meta?.sequence === "مذكرة معالجة" ||
          String((r.content as { meta?: { title?: string } })?.meta?.title ?? "").startsWith("معالجة")),
    ) ?? null;
  // نسخ الدعم والإثراء (على التقويمات والأنشطة)
  const support = resources.find((r) => diffVariant(r) === "support") ?? null;
  const enrichment = resources.find((r) => diffVariant(r) === "enrichment") ?? null;

  /* تبويبات مجمّعة في 3 مجموعات منطقية — راحة العين والإدراك */
  interface TabItem { value: string; label: string; icon: React.ReactNode; badge: string }
  const tabGroups: { label: string; tabs: TabItem[] }[] = [
    {
      label: "الوثائق التعليمية",
      tabs: [
        { value: "lesson_plan", label: "المذكرة", icon: <FileText className="size-4" aria-hidden />, badge: plan ? "" : "!" },
        { value: "active_card", label: "بطاقة النشط", icon: <BookOpen className="size-4" aria-hidden />, badge: card ? "" : "!" },
        { value: "mind_map", label: "الخريطة", icon: <GitBranch className="size-4" aria-hidden />, badge: map ? "" : "!" },
        { value: "activities", label: "الأنشطة", icon: <Lightbulb className="size-4" aria-hidden />, badge: activities ? "" : "!" },
      ],
    },
    {
      label: "التقويم والتصحيح",
      tabs: [
        { value: "formative", label: "التكويني", icon: <ClipboardList className="size-4" aria-hidden />, badge: formative ? "" : "!" },
        { value: "exam", label: "الاختبار", icon: <ListChecks className="size-4" aria-hidden />, badge: exam ? "" : "!" },
        { value: "rubric", label: "الشبكة", icon: <Table2 className="size-4" aria-hidden />, badge: rubric ? "" : "!" },
        { value: "correct", label: "✂️ المصحّح", icon: <BookOpenCheck className="size-4" aria-hidden />, badge: "" },
      ],
    },
    {
      label: "التفاعل والتحدي",
      tabs: [
        { value: "timeline", label: "🗺️ الخط الزمني", icon: <Map className="size-4" aria-hidden />, badge: "" },
        { value: "challenge", label: "⚡ التحدي", icon: <Zap className="size-4" aria-hidden />, badge: "" },
      ],
    },
  ];

  /* التبويبات الشرطية (الدعم/الإثراء) — قبل tabs لأنها تُدمج فيها */
  const conditionalTabs = [
    ...(support
      ? [{ value: "support", label: `🧡 ${support.type === "assessment" ? "نسخة الدعم" : "دعم الأنشطة"}`, icon: <Heart className="size-4" aria-hidden />, badge: "" }]
      : []),
    ...(enrichment
      ? [{ value: "enrichment", label: `💜 ${enrichment.type === "assessment" ? "نسخة الإثراء" : "إثراء الأنشطة"}`, icon: <Sparkles className="size-4" aria-hidden />, badge: "" }]
      : []),
  ];

  const extraTabs: TabItem[] = [
    ...(learningSituation
      ? [{ value: "learning_situation", label: "🎯 وضعية تعليمية", icon: <Sparkles className="size-4" aria-hidden />, badge: "" }]
      : []),
    ...(remediationPlan
      ? [{ value: "remediation", label: "🩺 المعالجة", icon: <HeartPulse className="size-4" aria-hidden />, badge: "" }]
      : []),
  ];

  const tabs = [...tabGroups.flatMap((g) => g.tabs), ...extraTabs, ...conditionalTabs];

  async function generateMissing(type: string) {
    const kind = type === "formative" || type === "exam" ? type : undefined;
    const routeType = type === "formative" || type === "exam" ? "assessment" : type;
    try {
      const result = await api<{ resourceId: string }>(`/api/generate/${routeType}`, {
        method: "POST",
        body: JSON.stringify({
          lessonId: lesson.id,
          options: kind ? { kind } : {},
        }),
      });
      push({ tone: "success", title: "تم التوليد 🎉" });
      await queryClient.invalidateQueries();
      window.location.reload();
      void result;
    } catch (err) {
      push({
        tone: "error",
        title: "تعذّر التوليد",
        description: err instanceof Error ? err.message : "أعد المحاولة.",
      });
    }
  }

  const currentResource = React.useMemo(() => {
    switch (tab) {
      case "lesson_plan": return plan;
      case "active_card": return card;
      case "mind_map": return map;
      case "activities": return activities;
      case "formative": return formative;
      case "exam": return exam;
      case "rubric": return rubric;
      default: return null;
    }
  }, [tab, plan, card, map, activities, formative, exam, rubric]);

  // إذا طُلب مورد محدد نفتح تبويبه والمورد نفسه (P4.3: لا أول مورد من النوع)
  React.useEffect(() => {
    if (initialResourceId) {
      const target = resources.find((r) => r.id === initialResourceId);
      if (target) {
        setTab(target.type === "assessment" ? (target.kind ?? "formative") : target.type);
        setFocusRid(target.id);
      }
    }
  }, [initialResourceId, resources]);

  return (
    <div className="space-y-5">
      {/* رأس الدرس */}
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-black text-ink-900">{lesson.title}</h1>
                <Badge tone={lesson.status === "complete" ? "default" : "sand"}>
                  {lesson.status === "complete" ? "مكتمل" : "مسودة"}
                </Badge>
                {plan && (
                  <a
                    href={`/present/${lesson.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-3 py-1.5 text-xs font-black text-white shadow-soft transition-colors hover:bg-brand-800"
                    title="رفيق الحصة: الوضعية ← المراحل بمؤقت ← المفاهيم ← بطاقة الخروج"
                  >
                    ▶ شغّل الحصة
                  </a>
                )}
                {plan && (
                  <ArabicSpeech
                    text={
                      (plan.content as { dailyMemo?: { entrySituation?: string } })?.dailyMemo
                        ?.entrySituation ??
                      (plan.content as { competency?: { target?: string } })?.competency?.target ??
                      lesson.title
                    }
                    label="استمع"
                  />
                )}
                {documents.map((doc) => (
                  <Badge key={doc.id} tone="blue" title={`وثيقة مرجعية — ${doc.characters.toLocaleString("ar-DZ")} حرفًا`}>
                    📎 {doc.fileName}
                  </Badge>
                ))}
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-500">
                <span>{lesson.meta.subject}</span>
                <span aria-hidden>•</span>
                <span>{lesson.meta.level}</span>
                <span aria-hidden>•</span>
                <span>{lesson.meta.unit}</span>
                <span aria-hidden>•</span>
                <span>{lesson.meta.durationMin} دقيقة</span>
                {lesson.strategy ? (
                  <>
                    <span aria-hidden>•</span>
                    <span className="font-semibold text-brand-700">
                      {strategyDisplayName(lesson.strategy) || lesson.strategy}
                    </span>
                  </>
                ) : null}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs tabs={tabs} value={tab} onValueChange={setTab} />

      {/* أزرار التسلسل السياقية — من الوثيقة الحالية إلى المولدات التالية */}
      {tab === "lesson_plan" && plan ? (
        <ChainActions
          source={{ type: "lesson_plan", id: plan.id, lessonId: lesson.id, title: plan.title }}
          actions={CHAIN_ACTIONS.lesson_plan!}
        />
      ) : null}
      {(tab === "formative" || tab === "exam") && (formative || exam) ? (
        <ChainActions
          source={{
            type: "assessment",
            id: (tab === "formative" ? formative : exam)!.id,
            lessonId: lesson.id,
            title: (tab === "formative" ? formative : exam)!.title,
          }}
          actions={CHAIN_ACTIONS.assessment!}
        />
      ) : null}
      {tab === "remediation" && remediationPlan ? (
        <ChainActions
          source={{ type: "lesson_plan", id: remediationPlan.id, lessonId: lesson.id, title: remediationPlan.title }}
          actions={CHAIN_ACTIONS.remediation!}
        />
      ) : null}

      {/* شريط أدوات المورد الحالي */}
      {currentResource ? (
        <ResourceToolbar resource={currentResource} lessonId={lesson.id} lessonMeta={lesson.meta} />
      ) : null}

      {/* محتوى التبويب */}
      <div>
        {tab === "lesson_plan" ? (
          plan ? <LessonPlanEditor resource={plan} /> : <MissingResource type="lesson_plan" onGenerate={() => generateMissing("lesson_plan")} />
        ) : null}
        {tab === "active_card" ? (
          card ? <ActiveCardEditor resource={card} /> : <MissingResource type="active_card" onGenerate={() => generateMissing("active_card")} />
        ) : null}
        {tab === "mind_map" ? (
          map ? <MindMapEditor resource={map} /> : <MissingResource type="mind_map" onGenerate={() => generateMissing("mind_map")} />
        ) : null}
        {tab === "activities" ? (
          activities ? <ActivitiesEditor resource={activities} /> : <MissingResource type="activities" onGenerate={() => generateMissing("activities")} />
        ) : null}
        {tab === "formative" ? (
          formative ? (
            <div>
              <ReassessmentBadge resource={formative} />
              <AssessmentEditor resource={formative} />
            </div>
          ) : (
            <MissingResource type="formative" onGenerate={() => generateMissing("formative")} />
          )
        ) : null}
        {tab === "exam" ? (
          exam ? (
            <div>
              <ReassessmentBadge resource={exam} />
              <AssessmentEditor resource={exam} />
            </div>
          ) : (
            <MissingResource type="exam" onGenerate={() => generateMissing("exam")} />
          )
        ) : null}
        {tab === "correct" ? (
          <SituationCorrector lessonId={lesson.id} />
        ) : null}
        {tab === "timeline" ? (
          <TimelinePanel
            level={levelShortFromName(lesson.meta.level)}
            subjectKey={subjectKeyFromName(lesson.meta.subject)}
          />
        ) : null}
        {tab === "challenge" ? (
          <ChallengePanel lessonId={lesson.id} />
        ) : null}
        {tab === "rubric" ? (
          rubric ? <RubricEditor resource={rubric} /> : <MissingResource type="rubric" onGenerate={() => generateMissing("rubric")} />
        ) : null}
        {tab === "learning_situation" && learningSituation ? (
          <div className="space-y-3">
            <ResourceToolbar resource={learningSituation} lessonId={lesson.id} lessonMeta={lesson.meta} />
            <LearningSituationEditor resource={learningSituation} />
          </div>
        ) : null}
        {tab === "remediation" && remediationPlan ? (
          <div className="space-y-3">
            <ResourceToolbar resource={remediationPlan} lessonId={lesson.id} lessonMeta={lesson.meta} />
            <LessonPlanEditor resource={remediationPlan} />
          </div>
        ) : null}
        {tab === "support" && support ? (
          support.type === "assessment" ? <AssessmentEditor resource={support} /> : <ActivitiesEditor resource={support} />
        ) : null}
        {tab === "enrichment" && enrichment ? (
          enrichment.type === "assessment" ? <AssessmentEditor resource={enrichment} /> : <ActivitiesEditor resource={enrichment} />
        ) : null}
      </div>

      {/* معلومات */}
      <Card>
        <CardContent className="flex items-start gap-3 p-4 text-xs text-ink-500">
          <Info className="size-4 shrink-0 text-brand-700" aria-hidden />
          <p>
            كل تعديل يُحفظ كإصدار جديد — يمكنك استرجاع أي نسخة سابقة من «تاريخ النسخ» في شريط الأدوات أعلاه.
            التصدير متاح PDF للطباعة وملف Word لكل مورد.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

/* P4.3: شارة «تقويم تحقق من المعالجة» — تظهر فقط بختم سلسلة صحيح */
function ReassessmentBadge({ resource }: { resource: { content: unknown } }) {
  const chain = (resource.content as {
    chain?: { target?: string; weakestCriterion?: string };
  })?.chain;
  if (chain?.target !== "reassessment") return null;
  return (
    <div
      className="mb-3 rounded-xl border border-violet-300 bg-violet-50 px-3 py-2 text-xs font-bold text-violet-800"
      title={`مرتبط بمذكرة معالجة — يستهدف: ${chain.weakestCriterion ?? "غير محدد"}`}
    >
      ✓ تقويم تحقق من المعالجة — يستهدف: {chain.weakestCriterion ?? "غير محدد"}
    </div>
  );
}

function MissingResource({ type, onGenerate }: { type: string; onGenerate: () => void }) {
  const labels: Record<string, string> = {
    lesson_plan: "مذكرة درس",
    active_card: "بطاقة تعلم نشط",
    mind_map: "خريطة ذهنية",
    activities: "أنشطة",
    formative: "تقويم تكويني",
    exam: "اختبار",
    rubric: "شبكة تقييم",
  };
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-sand-300 bg-white px-6 py-14 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
        <Plus className="size-7" aria-hidden />
      </div>
      <div>
        <h3 className="text-base font-bold text-ink-900">لا يوجد {labels[type]} لهذا الدرس بعد</h3>
        <p className="mt-1 text-sm text-ink-500">ولّده الآن اعتمادًا على معلومات الدرس</p>
      </div>
      <Button onClick={onGenerate}>
        <Plus className="size-4" aria-hidden />
        توليد {labels[type]}
      </Button>
    </div>
  );
}

export { DemoBanner };

function levelShortFromName(name: string): string {
  if (name.includes("الأولى")) return "1AM";
  if (name.includes("الثانية")) return "2AM";
  if (name.includes("الثالثة")) return "3AM";
  return "4AM";
}

function subjectKeyFromName(name: string): string {
  if (name.includes("جغراف")) return "sub-geo";
  if (name.includes("مدني")) return "sub-civ";
  return "sub-hist";
}
