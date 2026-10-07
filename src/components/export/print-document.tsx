"use client";

import * as React from "react";
import { lessonPlanContentSchema, type LessonPlanContent } from "@/schemas/lesson";
import { activeCardContentSchema, type ActiveCardContent } from "@/schemas/active-learning";
import { mindMapContentSchema, type MindMapContent } from "@/schemas/mind-map";
import { activitiesContentSchema, type ActivitiesContent } from "@/schemas/activities";
import { assessmentContentSchema, type AssessmentContent } from "@/schemas/assessment";
import { rubricContentSchema, type RubricContent } from "@/schemas/rubric";
import { bloomLevelLabels, type ResourceType } from "@/schemas/common";
import { KnowledgeBlocks, TruncationBadge } from "@/components/lesson/knowledge-blocks";
import { activityTypeLabels } from "@/schemas/activities";
import { difficultyLabels } from "@/schemas/common";
import { questionTypeLabels } from "@/schemas/assessment";
import {
  DOC_THEMES,
  themeForResource,
  type DocTheme,
  DocumentShell,
  DocumentHeader,
  DocumentMeta,
  DocumentSection,
  DocumentTable,
  DocumentCallout,
  DocumentTimeline,
  DocumentSource,
  DocumentFooter,
  DocumentSignature,
  DocBadge,
} from "@/components/documents";

/* ============================================================
 * NIBRAS DOCUMENT RENDERER — عائلة وثائق موحدة التصميم
 * كل نوع يرث من نفس نظام التصميم مع شخصية بصرية مناسبة
 * ============================================================ */

export interface PrintTeacher {
  name?: string;
  wilaya?: string;
  school?: string;
}
export type LessonMetaInfo = Pick<
  import("@/schemas/lesson").LessonMeta,
  "subject" | "level" | "unit" | "sequence" | "title" | "durationMin"
> | null;

const CRITERION_LABELS: Record<string, string> = {
  relevance: "الوجاهة",
  tools: "أدوات المادة",
  coherence: "الانسجام",
  mastery: "الإتقان",
};

export function PrintDocument({
  type,
  content,
  teacher,
  lessonMeta,
  draft,
}: {
  type: ResourceType | "learning_situation";
  content: unknown;
  teacher?: PrintTeacher;
  lessonMeta?: LessonMetaInfo | null;
  draft?: boolean;
}) {
  const themeName = themeForResource(type);
  const theme = DOC_THEMES[themeName]!;

  const shell = (children: React.ReactNode) => (
    <DocumentShell theme={theme}>
      {draft && (
        <div
          className="no-print mb-3 rounded border-2 border-dashed border-amber-400 bg-amber-50 px-3 py-1.5 text-center text-[10pt] font-bold text-amber-800"
        >
          ⚠ مسودة — لم تُعتمد بعد
        </div>
      )}
      {children}
    </DocumentShell>
  );

  switch (type) {
    case "lesson_plan":
      return shell(
        <LessonPlanDoc content={lessonPlanContentSchema.parse(content)} teacher={teacher} theme={theme} />,
      );
    case "active_card":
      return shell(
        <ActiveCardDoc
          content={activeCardContentSchema.parse(content)}
          teacher={teacher}
          lessonMeta={lessonMeta}
          theme={theme}
        />,
      );
    case "mind_map":
      return shell(
        <MindMapDoc
          content={mindMapContentSchema.parse(content)}
          teacher={teacher}
          lessonMeta={lessonMeta}
          theme={theme}
        />,
      );
    case "activities":
      return shell(
        <ActivitiesDoc
          content={activitiesContentSchema.parse(content)}
          teacher={teacher}
          lessonMeta={lessonMeta}
          theme={theme}
        />,
      );
    case "assessment":
      return shell(
        <AssessmentDoc
          content={assessmentContentSchema.parse(content)}
          teacher={teacher}
          lessonMeta={lessonMeta}
          theme={theme}
        />,
      );
    case "rubric":
      return shell(
        <RubricDoc
          content={rubricContentSchema.parse(content)}
          teacher={teacher}
          lessonMeta={lessonMeta}
          theme={theme}
        />,
      );
    default:
      return shell(
        <div className="p-8 text-center text-sm text-gray-500">نوع وثيقة غير مدعوم.</div>,
      );
  }
}

/* ═══════════════════════════════════════════════
 * 1) مذكرة الدرس — ACADEMIC theme
 * ═══════════════════════════════════════════════ */

function LessonPlanDoc({
  content,
  teacher,
  theme,
}: {
  content: LessonPlanContent;
  teacher?: PrintTeacher;
  theme: DocTheme;
}) {
  const m = content.meta;
  let sec = 0;
  const next = () => ++sec;

  return (
    <>
      <DocumentHeader
        info={{
          docType: "مذكرة درس",
          title: m.sequence || m.title || "مذكرة",
          teacher,
        }}
        theme={theme}
      />
      <DocumentMeta
        theme={theme}
        rows={[
          { label: "المادة", value: m.subject },
          { label: "المستوى", value: m.level },
          { label: "المقطع", value: m.unit },
          { label: "المدة", value: m.durationMin ? `${m.durationMin} دقيقة` : "" },
          { label: "الوضعية", value: m.sequence },
          { label: "عدد المتعلمين", value: m.learnerCount },
        ]}
      />

      {/* الكفاءة */}
      {(content.competency?.target || content.competencyGlobal || content.competencyFinal) && (
        <DocumentSection number={next()} title="الكفاءة المستهدفة" theme={theme}>
          {content.competency?.target ? (
            <DocumentCallout label="الكفاءة" theme={theme}>
              {content.competency.target}
            </DocumentCallout>
          ) : null}
          {content.competencyGlobal && (
            <p className="mt-2 text-[9.5pt] leading-relaxed">
              <span className="font-bold" style={{ color: theme.primary }}>الكفاءة الشاملة (للمقطع): </span>
              {content.competencyGlobal}
            </p>
          )}
          {content.competencyFinal && (
            <p className="mt-1 text-[9.5pt] leading-relaxed">
              <span className="font-bold" style={{ color: theme.primary }}>الكفاءة الختامية (للوضعية): </span>
              {content.competencyFinal}
            </p>
          )}
          {content.competency.components.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {content.competency.components.map((c, i) => (
                <DocBadge key={i} text={c} theme={theme} tone="accent" />
              ))}
            </div>
          )}
        </DocumentSection>
      )}

      {/* الأهداف */}
      {content.objectives &&
        (content.objectives.cognitive.length > 0 ||
          content.objectives.skill.length > 0 ||
          content.objectives.affective.length > 0) && (
          <DocumentSection number={next()} title="الأهداف التعليمية" theme={theme}>
            <DocumentTable
              theme={theme}
              headers={["المجال", "الهدف", "المستوى المعرفي"]}
              rows={[
                ...content.objectives.cognitive.map((o) => ["معرفي", o.text, bloomLevelLabels[o.bloom] ?? o.bloom]),
                ...content.objectives.skill.map((o) => ["مهاري", o.text, bloomLevelLabels[o.bloom] ?? o.bloom]),
                ...content.objectives.affective.map((o) => ["وجداني", o.text, bloomLevelLabels[o.bloom] ?? o.bloom]),
              ]}
              widths={["15%", "65%", "20%"]}
            />
          </DocumentSection>
        )}

      {/* الجدول المنهجي المرجعي (خصوصية المادة) */}
      {content.methodologyTable?.steps?.length ? (
        <DocumentSection number={next()} title={content.methodologyTable.title || "الجدول المنهجي المرجعي"} theme={theme}>
          <ol className="space-y-0.5 text-[9.5pt] leading-relaxed">
            {content.methodologyTable.steps.map((st, i) => (
              <li key={i}>{st}</li>
            ))}
          </ol>
        </DocumentSection>
      ) : null}

      {/* المذكرة اليومية */}
      {content.segmentLaunchSituation && (
        <DocumentSection number={next()} title="الوضعية المشكلة الانطلاقية (للمقطع ككل — تُحل تدريجيًا)" theme={theme}>
          <DocumentCallout label="إشكالية المقطع الكبرى" theme={theme} tone="info">
            {content.segmentLaunchSituation}
          </DocumentCallout>
        </DocumentSection>
      )}
      {content.dailyMemo?.entrySituation && (
        <DocumentSection number={next()} title="الوضعية المشكلة الجزئية (لهذا الدرس)" theme={theme}>
          <DocumentCallout label="السياق" theme={theme} tone="info">
            {content.dailyMemo.entrySituation}
          </DocumentCallout>
          {content.dailyMemo.product && (
            <p className="mt-2 text-[10pt]">
              <span className="font-bold" style={{ color: theme.primary }}>المنتوج المتوقع: </span>
              {content.dailyMemo.product}
            </p>
          )}
        </DocumentSection>
      )}

      {/* تعليمات بناء التعلمات */}
      {content.dailyMemo?.instructions && content.dailyMemo.instructions.length > 0 && (
        <DocumentSection number={next()} title="تعليمات بناء التعلمات" theme={theme}>
          <DocumentTable
            theme={theme}
            headers={["التعليمة", "السندات", "المضامين المعرفية"]}
            rows={content.dailyMemo.instructions.map((inst) => [
              <span key={inst.text} className="font-semibold">{inst.text}</span>,
              inst.sources || "—",
              <span key={inst.knowledge ?? "k"}>
                <TruncationBadge text={inst.knowledge} print />
                <KnowledgeBlocks text={inst.knowledge} compact />
              </span>,
            ])}
            widths={["35%", "25%", "40%"]}
          />
        </DocumentSection>
      )}

      {/* سير الحصة */}
      {content.phases && content.phases.length > 0 && (
        <DocumentSection number={next()} title="سير الحصة" theme={theme}>
          <div className="space-y-3">
            {content.phases.map((phase, i) => (
              <div
                key={phase.id || i}
                className="avoid-break rounded-lg border p-3"
                style={{ borderColor: theme.border, background: i % 2 === 0 ? "#fff" : "#fafafa" }}
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <p className="text-[10.5pt] font-bold" style={{ color: theme.primary }}>
                    {i + 1}. {phase.title}
                  </p>
                  <DocBadge text={`${phase.durationMin} د`} theme={theme} tone="accent" />
                </div>
                <div className="grid grid-cols-2 gap-2 text-[9.5pt]">
                  <p>
                    <span className="font-bold">🎓 الأستاذ:</span> {phase.teacherRole || "—"}
                  </p>
                  <p>
                    <span className="font-bold">🎒 المتعلم:</span> {phase.learnerRole || "—"}
                  </p>
                </div>
                <p className="mt-1 text-[9.5pt] leading-relaxed">
                  <span className="font-bold">النشاط:</span> {phase.activity || "—"}
                </p>
                {(phase.promptingQuestions ?? []).length > 0 && (
                  <p className="mt-1 text-[9pt]" style={{ color: theme.muted }}>
                    <span className="font-bold">الأسئلة الموجهة:</span>{" "}
                    {phase.promptingQuestions.join(" · ")}
                  </p>
                )}
                {phase.expectedOutput && (
                  <p className="mt-0.5 text-[9pt]" style={{ color: theme.muted }}>
                    <span className="font-bold">المنتوج المنتظر:</span> {phase.expectedOutput}
                  </p>
                )}
                {phase.remediationTips && (
                  <p className="mt-0.5 text-[9pt]" style={{ color: "#d97706" }}>
                    <span className="font-bold">تدخل التعثر:</span> {phase.remediationTips}
                  </p>
                )}
                {phase.tools.length > 0 && (
                  <p className="mt-0.5 text-[8.5pt]" style={{ color: theme.muted }}>
                    <span className="font-bold">الوسائل:</span> {phase.tools.join("، ")}
                  </p>
                )}
              </div>
            ))}
          </div>
        </DocumentSection>
      )}

      {/* المحتوى المعرفي */}
      {(content.prerequisites ?? []).length > 0 && (
        <DocumentSection number={next()} title="المكتسبات القبلية" theme={theme}>
          <ul className="list-inside list-disc text-[10pt]">
            {content.prerequisites.map((p, i) => <li key={i}>{p}</li>)}
          </ul>
        </DocumentSection>
      )}

      {(content.keyTerms ?? []).length > 0 && (
        <DocumentSection number={next()} title="المصطلحات والمفاهيم" theme={theme}>
          <div className="grid grid-cols-2 gap-2">
            {content.keyTerms.map((t, i) => (
              <div
                key={i}
                className="rounded border px-2.5 py-1.5 text-[9.5pt]"
                style={{ borderColor: theme.border }}
              >
                <span className="font-bold" style={{ color: theme.primary }}>{t.term}</span>
                {t.definition ? `: ${t.definition}` : ""}
              </div>
            ))}
          </div>
        </DocumentSection>
      )}

      {/* المنتوج الكتابي — الدرس الكامل للكراس */}
      {(content.writtenProduct ?? []).length > 0 && (
        <DocumentSection number={next()} title="المنتوج الكتابي — الدرس الكامل للكراس" theme={theme}>
          {(content.writtenProduct ?? []).map((sec, i) => (
            <div key={i} style={{ marginBottom: "1.5mm", breakInside: "avoid" }}>
              <p style={{ fontSize: "9.5pt", fontWeight: 800 }}>{sec.title}</p>
              <pre style={{ whiteSpace: "pre-wrap", fontSize: "9.5pt", lineHeight: 1.5 }}>{sec.body}</pre>
            </div>
          ))}
        </DocumentSection>
      )}

      {/* التقويم */}
      {content.assessment && (
        <DocumentSection number={next()} title="التقويم" theme={theme}>
          <p className="text-[10pt] leading-relaxed">{content.assessment}</p>
          {content.evaluation?.formative?.length ? (
            <p className="mt-2 text-[9.5pt]">
              <span className="font-bold" style={{ color: theme.primary }}>مرحلي: </span>
              {content.evaluation.formative.join(" · ")}
            </p>
          ) : null}
          {content.evaluation?.summative?.length ? (
            <p className="mt-1 text-[9.5pt]">
              <span className="font-bold" style={{ color: theme.primary }}>ختامي: </span>
              {content.evaluation.summative.join(" · ")}
            </p>
          ) : null}
        </DocumentSection>
      )}

      {/* الواجب */}
      {(content as { homework?: string }).homework && (
        <DocumentSection number={next()} title="النشاط المنزلي" theme={theme}>
          <DocumentCallout label="الواجب" theme={theme} tone="success">
            {(content as { homework?: string }).homework}
          </DocumentCallout>
        </DocumentSection>
      )}

      {/* خطاطة التركيب والقيم وتركيز الشهادة */}
      {content.summaryDiagram && (
        <DocumentSection number={next()} title="خطاطة التركيب" theme={theme}>
          <pre className="whitespace-pre-wrap text-[9.5pt] leading-relaxed">{content.summaryDiagram}</pre>
        </DocumentSection>
      )}
      {content.transversalCompetency && (
        <DocumentSection number={next()} title="الكفاءة العرضية (القيم والمواقف)" theme={theme}>
          <p className="text-[10pt]">{content.transversalCompetency}</p>
        </DocumentSection>
      )}
      {content.bemFocus && (
        <DocumentSection number={next()} title="تركيز شهادة التعليم المتوسط" theme={theme}>
          <DocumentCallout label="BEM" theme={theme} tone="warning">
            {content.bemFocus}
          </DocumentCallout>
        </DocumentSection>
      )}

      {/* المصدر */}
      <DocumentSource source={(content as unknown as { provenance?: { sourceTitle?: string; matchingStatus?: string; confidence?: number } }).provenance} theme={theme} />
      <p style={{ fontSize: "7.5pt", color: "#666", marginTop: "1.5mm" }}>
        يُصحَّح هذا التقويم بمعايير نبراس الرسمية الأربعة: الوجاهة · أدوات المادة · الانسجام · الإتقان — وهي نفسها معايير مساعد التصحيح.
      </p>
      <DocumentSignature theme={theme} teacher={teacher} />
      <DocumentFooter theme={theme} />
    </>
  );
}

/* ═══════════════════════════════════════════════
 * 2) بطاقة الاستراتيجية — LEARNING theme
 * ═══════════════════════════════════════════════ */

function ActiveCardDoc({
  content,
  teacher,
  lessonMeta,
  theme,
}: {
  content: ActiveCardContent;
  teacher?: PrintTeacher;
  lessonMeta?: LessonMetaInfo;
  theme: DocTheme;
}) {
  let sec = 0;
  const next = () => ++sec;

  return (
    <>
      <DocumentHeader
        info={{
          docType: "بطاقة استراتيجية تعلم نشط",
          title: content.strategy || "استراتيجية",
          teacher,
        }}
        theme={theme}
      />
      <DocumentMeta
        theme={theme}
        rows={[
          { label: "الاستراتيجية", value: content.strategy },
          { label: "الهدف", value: content.objective },
          { label: "المدة", value: `${content.durationMin} دقيقة` },
          { label: "القسم", value: lessonMeta?.level },
          { label: "المادة", value: lessonMeta?.subject },
          { label: "الحجم", value: `${content.learnerCount} متعلمًا` },
        ]}
      />

      {/* لماذا وكيف مع هذا الدرس */}
      {content.whyThisLesson && (
        <DocumentSection number={next()} title="لماذا تناسب هذا الدرس؟" theme={theme}>
          <DocumentCallout label="الملاءمة" theme={theme} tone="info">
            {content.whyThisLesson}
          </DocumentCallout>
        </DocumentSection>
      )}
      {content.lessonApplication && (
        <DocumentSection number={next()} title="كيف تُطبَّق على هذا الدرس" theme={theme}>
          <p className="text-[10pt] leading-relaxed">{content.lessonApplication}</p>
        </DocumentSection>
      )}

      {/* التعليمات */}
      {content.teacherInstructions.length > 0 && (
        <DocumentSection number={next()} title="تعليمات الأستاذ" theme={theme}>
          <ol className="list-inside list-decimal space-y-1 text-[10pt]">
            {content.teacherInstructions.map((t, i) => <li key={i}>{t}</li>)}
          </ol>
        </DocumentSection>
      )}
      {content.learnerInstructions.length > 0 && (
        <DocumentSection number={next()} title="تعليمات المتعلمين" theme={theme}>
          <ul className="list-inside list-disc space-y-1 text-[10pt]">
            {content.learnerInstructions.map((t, i) => <li key={i}>{t}</li>)}
          </ul>
        </DocumentSection>
      )}

      {/* الخطوات — Timeline */}
      {content.steps.length > 0 && (
        <DocumentSection number={next()} title="خطوات التنفيذ" theme={theme}>
          <DocumentTimeline
            theme={theme}
            steps={content.steps.map((s) => ({
              title: s.title,
              description: s.description,
              duration: s.durationMin ? `${s.durationMin} د` : undefined,
            }))}
          />
        </DocumentSection>
      )}

      {/* الأسئلة المحفزة */}
      {content.promptingQuestions.length > 0 && (
        <DocumentSection number={next()} title="أسئلة محفزة للتفكير" theme={theme}>
          <ul className="list-inside list-disc space-y-0.5 text-[10pt]">
            {content.promptingQuestions.map((q, i) => <li key={i}>{q}</li>)}
          </ul>
        </DocumentSection>
      )}

      {/* نقاط الانتباه */}
      {(content.watchouts ?? []).length > 0 && (
        <DocumentSection number={next()} title="نقاط الانتباه" theme={theme}>
          <DocumentCallout label="تنبيه" theme={theme} tone="warning">
            <ul className="list-inside list-disc">
              {content.watchouts.map((w, i) => <li key={i}>{w}</li>)}
            </ul>
          </DocumentCallout>
        </DocumentSection>
      )}

      {/* الوسائل */}
      {content.tools.length > 0 && (
        <DocumentSection number={next()} title="الوسائل والأدوات" theme={theme} tight>
          <div className="flex flex-wrap gap-1.5">
            {content.tools.map((t, i) => (
              <DocBadge key={i} text={t} theme={theme} />
            ))}
          </div>
        </DocumentSection>
      )}

      <DocumentSource source={null} theme={theme} />
      <DocumentFooter theme={theme} />
    </>
  );
}

/* ═══════════════════════════════════════════════
 * 3) الخريطة الذهنية — VISUAL theme
 * ═══════════════════════════════════════════════ */

const MIND_COLORS = ["#7c3aed", "#0891b2", "#d97706", "#059669", "#dc2626", "#4f46e5"];

function MindMapDoc({
  content,
  teacher,
  lessonMeta,
  theme,
}: {
  content: MindMapContent;
  teacher?: PrintTeacher;
  lessonMeta?: LessonMetaInfo;
  theme: DocTheme;
}) {
  return (
    <>
      <DocumentHeader
        info={{
          docType: "خريطة ذهنية",
          title: content.title || lessonMeta?.sequence || "خريطة",
          teacher,
          showGov: false,
        }}
        theme={theme}
      />

      {/* المفهوم المركزي */}
      <div className="avoid-break mt-4 text-center">
        <div
          className="mx-auto inline-block rounded-xl px-6 py-3 text-[14pt] font-black text-white"
          style={{ background: theme.primary, fontFamily: FONT_TITLE_FALLBACK }}
        >
          {content.root || "المفهوم المركزي"}
        </div>
      </div>

      {/* الفروع */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        {(content.branches ?? []).map((branch, i) => {
          const color = MIND_COLORS[i % MIND_COLORS.length]!;
          return (
            <div
              key={i}
              className="avoid-break rounded-lg border-2 p-3"
              style={{ borderColor: color, background: `${color}08` }}
            >
              <p
                className="mb-2 text-center text-[11pt] font-bold"
                style={{ color, borderBottom: `2px solid ${color}33`, paddingBottom: "4px" }}
              >
                {branch.title}
              </p>
              <ul className="space-y-1 text-[9.5pt]" style={{ color: theme.ink }}>
                {(branch.children ?? []).map((child, j) => (
                  <li key={j} className="flex items-start gap-1.5">
                    <span className="mt-0.5 inline-block size-1.5 shrink-0 rounded-full" style={{ background: color }} />
                    {child}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <DocumentFooter theme={theme} />
    </>
  );
}

const FONT_TITLE_FALLBACK = "var(--font-amiri), serif";

/* ═══════════════════════════════════════════════
 * 4) ورقة النشاط — LEARNING theme
 * ═══════════════════════════════════════════════ */

function ActivitiesDoc({
  content,
  teacher,
  lessonMeta,
  theme,
}: {
  content: ActivitiesContent;
  teacher?: PrintTeacher;
  lessonMeta?: LessonMetaInfo;
  theme: DocTheme;
}) {
  return (
    <>
      <DocumentHeader
        info={{
          docType: (content as { docType?: string }).docType === "learning_situation"
            ? "وضعية تعليمية تعلمية"
            : "ورقة أنشطة",
          title: (content as { title?: string }).title || lessonMeta?.sequence || "أنشطة",
          teacher,
        }}
        theme={theme}
      />
      <DocumentMeta
        theme={theme}
        rows={[
          { label: "المادة", value: lessonMeta?.subject },
          { label: "المستوى", value: lessonMeta?.level },
          { label: "المدة", value: (content as unknown as { durationMin?: number }).durationMin ? `${(content as unknown as { durationMin?: number }).durationMin} دقيقة` : "" },
        ]}
      />

      {(content as { context?: string }).context && (
        <DocumentSection title="السياق" theme={theme}>
          <DocumentCallout label="وضعية الانطلاق" theme={theme} tone="info">
            {(content as { context?: string }).context}
          </DocumentCallout>
        </DocumentSection>
      )}
      {(content as { problem?: string }).problem && (
        <DocumentSection title="المشكلة" theme={theme}>
          <p className="text-[10.5pt] font-semibold leading-relaxed">
            {(content as { problem?: string }).problem}
          </p>
        </DocumentSection>
      )}
      {(content as { instruction?: string }).instruction && (
        <DocumentSection title="التعليمة" theme={theme}>
          <DocumentCallout label="المطلوب من المتعلم" theme={theme} tone="success">
            {(content as { instruction?: string }).instruction}
          </DocumentCallout>
        </DocumentSection>
      )}

      {(content.items ?? []).length > 0 && (
        <DocumentSection title="الأنشطة" theme={theme}>
          <div className="space-y-3">
            {(content.items ?? []).map((item, i) => (
              <div
                key={i}
                className="avoid-break rounded-lg border p-3"
                style={{ borderColor: theme.border }}
              >
                <div className="mb-1 flex items-center justify-between">
                  <p className="text-[10.5pt] font-bold" style={{ color: theme.primary }}>
                    {i + 1}. {item.title}
                  </p>
                  <div className="flex gap-1">
                    <DocBadge text={activityTypeLabels[item.type] ?? item.type} theme={theme} />
                    <DocBadge text={difficultyLabels[item.difficulty] ?? item.difficulty} theme={theme} tone="accent" />
                  </div>
                </div>
                {item.objective && (
                  <p className="text-[9.5pt] leading-relaxed">
                    <span className="font-bold">الهدف:</span> {item.objective}
                  </p>
                )}
                {item.instructions && (
                  <p className="mt-0.5 text-[9.5pt] leading-relaxed">
                    <span className="font-bold">التعليمات:</span> {item.instructions}
                  </p>
                )}
                {/* مساحة إجابة المتعلم */}
                {(content as { docType?: string }).docType === "learning_situation" && (
                  <div className="mt-2 border-b border-dashed border-gray-300 pb-8" />
                )}
              </div>
            ))}
          </div>
        </DocumentSection>
      )}

      {(content as { productElements?: string[] }).productElements?.length ? (
        <DocumentSection title="عناصر المنتوج المقترح" theme={theme}>
          <ol className="list-inside list-decimal space-y-1 text-[10pt]">
            {(content as { productElements?: string[] }).productElements!.map((pe, i) => (
              <li key={i}>{pe}</li>
            ))}
          </ol>
        </DocumentSection>
      ) : null}

      {(content as { expectedOutput?: string }).expectedOutput && (
        <DocumentSection title="الإنتاج المنتظر" theme={theme}>
          <p className="text-[10pt]">{(content as { expectedOutput?: string }).expectedOutput}</p>
        </DocumentSection>
      )}

      {((content as unknown as { successCriteria?: string[] }).successCriteria ?? []).length > 0 && (
        <DocumentSection title="معايير النجاح" theme={theme}>
          <ul className="list-inside space-y-0.5 text-[10pt]">
            {(content as unknown as { successCriteria?: string[] }).successCriteria!.map((sc, i) => <li key={i}>✓ {sc}</li>)}
          </ul>
        </DocumentSection>
      )}

      <DocumentFooter theme={theme} />
    </>
  );
}

/* ═══════════════════════════════════════════════
 * 5) التقويم / الفرض — OFFICIAL theme
 * ═══════════════════════════════════════════════ */

function AssessmentDoc({
  content,
  teacher,
  lessonMeta,
  theme,
}: {
  content: AssessmentContent;
  teacher?: PrintTeacher;
  lessonMeta?: LessonMetaInfo;
  theme: DocTheme;
}) {
  const isExam = content.kind === "exam";
  // التقويم التحصيلي الجديد بلا درس — نستخدم examMeta من المحتوى إن وجد
  const examMeta = (content as unknown as { examMeta?: LessonMetaInfo })?.examMeta ?? null;
  const effectiveMeta = lessonMeta ?? examMeta;

  const isTahseeli = isExam && Boolean(examMeta?.sequence?.includes("التقويم التحصيلي") || (content as unknown as { title?: string })?.title?.includes("التقويم التحصيلي"));
  return (
    <>
      <DocumentHeader
        info={{
          docType: isExam ? (isTahseeli ? "تقويم تحصيلي" : "فرض كتابي") : "تقويم تكويني",
          title: content.title || effectiveMeta?.sequence || effectiveMeta?.title || lessonMeta?.sequence || "تقويم",
          teacher,
        }}
        theme={theme}
      />
      <DocumentMeta
        theme={theme}
        rows={[
          { label: "المادة", value: effectiveMeta?.subject ?? lessonMeta?.subject },
          { label: "المستوى", value: effectiveMeta?.level ?? lessonMeta?.level },
          { label: "المقطع", value: effectiveMeta?.unit ?? lessonMeta?.unit },
          { label: "المدة", value: `${content.durationMin} دقيقة` },
          { label: "العلامة", value: `/${content.totalPoints}` },
          { label: "المصدر", value: (content as unknown as { sourceNote?: string })?.sourceNote ?? "" },
        ].filter(r => r.value)}
      />

      {/* معلومات التلميذ — للفروض الرسمية */}
      {isExam && (
        <div
          className="avoid-break mb-4 flex items-center gap-4 rounded border-2 px-4 py-2.5 text-[10.5pt]"
          style={{ borderColor: theme.primary }}
        >
          <span className="font-bold">الاسم واللقب:</span>
          <span className="flex-1 border-b border-dotted border-gray-400" />
          <span className="font-bold">القسم:</span>
          <span className="w-16 border-b border-dotted border-gray-400" />
          <span className="font-bold">التاريخ:</span>
          <span className="w-20 border-b border-dotted border-gray-400" />
        </div>
      )}

      {content.instructions && (
        <DocumentCallout label="تعليمات" theme={theme}>
          {content.instructions}
        </DocumentCallout>
      )}

      {/* الأسئلة */}
      <div className="mt-4 space-y-4">
        {content.questions.map((q, i) => {
          const hasDoc = Boolean(q.document);
          const isIntegration = q.type === "integration";
          return (
            <div
              key={q.id || i}
              className="avoid-break rounded border"
              style={{
                borderColor: isIntegration ? theme.accent : theme.border,
                borderWidth: isIntegration ? "2px" : "1px",
                background: isIntegration ? "#fafafa" : "#fff",
              }}
            >
              {/* رأس السؤال */}
              <div
                className="flex items-center justify-between border-b px-2.5 py-1.5"
                style={{ borderColor: theme.border, background: isIntegration ? "#f0fdf4" : theme.tint }}
              >
                <p className="text-[10pt] font-bold" style={{ color: theme.primary }}>
                  {isIntegration ? "الوضعية الإدماجية" : `الوضعية ${i + 1}`}
                </p>
                <div className="flex items-center gap-2">
                  <DocBadge text={questionTypeLabels[q.type] ?? q.type} theme={theme} />
                  <span
                    className="rounded px-2 py-0.5 text-[9pt] font-black"
                    style={{ background: theme.primary, color: "#fff" }}
                  >
                    {q.points} ن
                    {(q as { criterion?: string }).criterion ? (
                      <span style={{ fontSize: "7pt", color: "#666" }}> · {CRITERION_LABELS[(q as { criterion?: string }).criterion!]}</span>
                    ) : null}
                  </span>
                </div>
              </div>

              <div className="px-3 py-2">
                {/* السياق والمصادر (للإدماجية) */}
                {q.context && (
                  <p className="mb-1.5 text-[9.5pt] leading-relaxed" style={{ color: theme.muted }}>
                    <span className="font-bold">السياق: </span>
                    {q.context}
                  </p>
                )}
                {(q.sources ?? []).length > 0 && (
                  <div className="mb-2 space-y-1">
                    {(q.sources ?? []).map((src, j) => (
                      <div
                        key={j}
                        className="rounded border-r-4 bg-gray-50 px-2.5 py-1.5 text-[9pt] leading-relaxed"
                        style={{ borderColor: theme.accent }}
                      >
                        <span className="font-bold">{src.label}: </span>
                        {src.text}
                        {src.origin && <span className="text-[8pt] text-gray-500"> ({src.origin})</span>}
                      </div>
                    ))}
                  </div>
                )}

                {/* نص السؤال */}
                <p className="text-[10pt] leading-relaxed">{q.text}</p>

                {/* السند */}
                {q.document && (
                  <div className="mt-1.5 rounded bg-gray-50 px-2.5 py-1.5 text-[9pt] leading-relaxed">
                    <span className="font-bold">السند: </span>
                    {q.document}
                  </div>
                )}

                {/* خيارات MCQ */}
                {q.options && q.options.length > 0 && q.type === "mcq" && (
                  <ol className="mt-1.5 grid grid-cols-2 gap-x-3 text-[9.5pt]">
                    {q.options.map((opt, j) => (
                      <li key={j} className="flex items-center gap-1.5">
                        <span
                          className="flex size-4 shrink-0 items-center justify-center rounded-full border text-[8pt]"
                          style={{ borderColor: theme.border }}
                        >
                          {String.fromCharCode(97 + j)}
                        </span>
                        {opt.text}
                      </li>
                    ))}
                  </ol>
                )}

                {/* مساحة الإجابة */}
                {isExam && !hasDoc && q.type !== "mcq" && (
                  <div
                    className="mt-2 border-b border-dashed"
                    style={{ borderColor: "#d1d5db", paddingBottom: q.points > 5 ? "48px" : "28px" }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* النتيجة */}
      {isExam && (
        <div
          className="avoid-break mt-5 flex items-center justify-center gap-3 rounded-lg border-2 py-3"
          style={{ borderColor: theme.primary }}
        >
          <span className="text-[12pt] font-black" style={{ color: theme.primary }}>
            العلامة:
          </span>
          <span
            className="flex size-12 items-center justify-center rounded-lg border-2 text-[16pt] font-black"
            style={{ borderColor: theme.primary, color: theme.primary }}
          >
            /{content.totalPoints}
          </span>
        </div>
      )}

      <DocumentSignature theme={theme} teacher={teacher} />
      <DocumentFooter theme={theme} />
    </>
  );
}

/* ═══════════════════════════════════════════════
 * 6) شبكة التقييم — OFFICIAL theme
 * ═══════════════════════════════════════════════ */

function RubricDoc({
  content,
  teacher,
  lessonMeta,
  theme,
}: {
  content: RubricContent;
  teacher?: PrintTeacher;
  lessonMeta?: LessonMetaInfo;
  theme: DocTheme;
}) {
  const levels = ["excellent", "very_good", "good", "needs_improvement"] as const;
  const levelLabels: Record<string, string> = {
    excellent: "ممتاز",
    very_good: "جيد جدًا",
    good: "جيد",
    needs_improvement: "يحتاج تحسينًا",
  };

  return (
    <>
      <DocumentHeader
        info={{ docType: "شبكة تقييم", title: content.task || "شبكة", teacher }}
        theme={theme}
      />
      <DocumentMeta
        theme={theme}
        rows={[
          { label: "المادة", value: lessonMeta?.subject },
          { label: "المستوى", value: lessonMeta?.level },
        ]}
      />

      <DocumentSection title="معايير التقييم" theme={theme}>
        <DocumentTable
          theme={theme}
          headers={["المعيار", ...levels.map((l) => levelLabels[l]!), "الوزن"]}
          rows={content.criteria.map((crit, ci) => [
            <span key={ci} className="font-bold">{crit.name}</span>,
            ...levels.map((l) => crit.levels[l] || "—"),
            `${crit.weight} ن`,
          ])}
          widths={["18%", "20%", "20%", "20%", "20%", "10%"]}
        />
      </DocumentSection>

      <DocumentFooter theme={theme} />
    </>
  );
}
