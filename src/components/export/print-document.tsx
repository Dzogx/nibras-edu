"use client";

import * as React from "react";
import Image from "next/image";
import { lessonPlanContentSchema, type LessonPlanContent } from "@/schemas/lesson";
import { StrategyCardSheet } from "@/components/export/strategy-card-sheet";
import type { LessonMeta } from "@/schemas/lesson";
import { activeCardContentSchema } from "@/schemas/active-learning";
import { mindMapContentSchema, type MindMapContent } from "@/schemas/mind-map";
import { activitiesContentSchema, type ActivitiesContent } from "@/schemas/activities";
import { assessmentContentSchema, assessmentPaperSettingsSchema, type AssessmentContent } from "@/schemas/assessment";
import { ExamPaperDocument } from "@/components/export/exam-paper-document";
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
  qrDataUrl,
  includeAnswerKey = false,
}: {
  type: ResourceType | "learning_situation";
  content: unknown;
  teacher?: PrintTeacher;
  lessonMeta?: LessonMetaInfo | null;
  draft?: boolean;
  includeAnswerKey?: boolean;
  /** dataURL لرمز QR نحو الدرس (يولّده طرف الصفحة) */
  qrDataUrl?: string;
}) {
  const themeName = themeForResource(type);
  const theme = DOC_THEMES[themeName]!;

  const shell = (children: React.ReactNode) => (
    <DocumentShell theme={theme}>
      {/* تتبع رقمي: رمز QR نحو درس الورقة (اقتراح الأستاذ 2026-10-10) */}
      {draft && (
        <div
          className="no-print mb-3 rounded border-2 border-dashed border-amber-400 bg-amber-50 px-3 py-1.5 text-center text-[10pt] font-bold text-amber-800"
        >
          ⚠ مسودة — لم تُعتمد بعد
        </div>
      )}
      {children}
      {qrDataUrl ? (
        <div className="avoid-break" style={{ display: "flex", alignItems: "center", gap: "3mm", marginTop: "6mm" }}>
          <Image src={qrDataUrl} alt="رمز التتبع الرقمي للورقة" width={76} height={76} unoptimized style={{ width: "19mm", height: "19mm", border: "0.4mm solid #e5dfd2", borderRadius: "2mm" }} />
          <span style={{ fontSize: "8pt", color: theme.muted }}>
            تتبّع هذه الورقة رقميًا في منصة نبراس
          </span>
        </div>
      ) : null}
    </DocumentShell>
  );

  switch (type) {
    case "lesson_plan":
      return shell(
        <LessonPlanDoc content={lessonPlanContentSchema.parse(content)} teacher={teacher} theme={theme} />,
      );
    case "active_card":
      return shell(
        <StrategyCardSheet
          content={activeCardContentSchema.parse(content)}
          meta={(lessonMeta ?? {}) as LessonMeta}
          school={teacher?.school}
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
    case "assessment": {
      const assessment = assessmentContentSchema.parse(content);
      if (assessment.kind === "exam") {
        return (
          <ExamPaperDocument
            content={assessment}
            settings={assessmentPaperSettingsSchema.parse(assessment.paperSettings ?? {})}
            teacher={teacher}
            includeAnswerKey={includeAnswerKey}
          />
        );
      }
      return shell(
        <AssessmentDoc
          content={assessment}
          teacher={teacher}
          lessonMeta={lessonMeta}
          theme={theme}
        />,
      );
    }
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

      {/* خريطة ذهنية حقيقية: إشعاع بوصلات منحنية لا جداول (مراجعة الأستاذ 2026-10-14) */}
      <style>{`@media print { @page { size: A4 landscape; } }`}</style>
      <MindMapRadial content={content} theme={theme} />

      <DocumentFooter theme={theme} />
    </>
  );
}

/* ═══════════ خريطة ذهنية شعاعية — SVG ═══════════
   مركز بيضاوي، أغصان ملوّنة يمينًا ويسارًا، أوراق تتفصح عند الحواف،
   وواصلات بيزييه بثخين متدرج: عين الدماغ لا عين الجدول. */
function wrapAr(text: string, max: number): string[] {
  const words = String(text).split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > max && cur) {
      lines.push(cur.trim());
      cur = w;
    } else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

function MindMapRadial({ content, theme }: { content: MindMapContent; theme: DocTheme }) {
  const W = 1000;
  const H = 620;
  const cx = W / 2;
  const cy = H / 2;
  const branches = content.branches ?? [];
  const rightCount = Math.ceil(branches.length / 2);
  const leftCount = branches.length - rightCount;
  const segR = rightCount ? 520 / rightCount : 0;
  const segL = leftCount ? 520 / leftCount : 0;

  type Placed = { b: { title: string; children: string[] }; color: string; x: number; y: number; side: 1 | -1; seg: number };
  const placed: Placed[] = branches.map((b, i) => {
    const side: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const idx = Math.floor(i / 2);
    const seg = side === 1 ? segR : segL;
    const count = side === 1 ? rightCount : leftCount;
    const y = cy + (idx - (count - 1) / 2) * seg;
    return { b, color: MIND_COLORS[i % MIND_COLORS.length]!, x: cx + side * 235, y, side, seg };
  });

  return (
    <div style={{ height: "118mm" }}>
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" style={{ width: "100%", height: "100%", display: "block" }} role="img" aria-label={`خريطة ذهنية: ${content.root}`}>
      {/* الوصلات: مركز ← غصن */}
      {placed.map((p, i) => {
        const sx = cx + p.side * 95;
        const ex = p.x - p.side * 78;
        return (
          <path
            key={`c${i}`}
            d={`M ${sx} ${cy} C ${sx + p.side * 60} ${cy}, ${ex - p.side * 60} ${p.y}, ${ex} ${p.y}`}
            fill="none"
            stroke={p.color}
            strokeWidth={3}
            opacity={0.75}
          />
        );
      })}
      {/* الوصلات: غصن ← أوراق */}
      {placed.map((p, i) =>
        (p.b.children ?? []).map((_, t) => {
          const k = (p.b.children ?? []).length;
          const ly = p.y - p.seg / 2 + ((t + 0.5) * p.seg) / k;
          const sx = p.x + p.side * 78;
          const ex = cx + p.side * 385 - p.side * 88;
          return (
            <path
              key={`l${i}-${t}`}
              d={`M ${sx} ${p.y} C ${sx + p.side * 40} ${p.y}, ${ex - p.side * 40} ${ly}, ${ex} ${ly}`}
              fill="none"
              stroke={p.color}
              strokeWidth={1.4}
              opacity={0.6}
            />
          );
        }),
      )}
      {/* الأوراق */}
      {placed.map((p, i) =>
        (p.b.children ?? []).map((child, t) => {
          const k = (p.b.children ?? []).length;
          const ly = p.y - p.seg / 2 + ((t + 0.5) * p.seg) / k;
          const lx = cx + p.side * 385;
          const lines = wrapAr(child, 26);
          const hBox = 14 + lines.length * 11;
          return (
            <g key={`n${i}-${t}`}>
              <rect x={lx - 88} y={ly - hBox / 2} width={176} height={hBox} rx={9} fill={`${p.color}14`} stroke={p.color} strokeWidth={1.2} />
              {lines.map((ln, li) => (
                <text key={li} x={lx} y={ly - ((lines.length - 1) * 11) / 2 + li * 11 + 3} textAnchor="middle" fontSize={10} fontWeight={600} fill={theme.ink}>
                  {ln}
                </text>
              ))}
            </g>
          );
        }),
      )}
      {/* العقد المركزية للفروع */}
      {placed.map((p, i) => {
        const lines = wrapAr(p.b.title, 20);
        return (
          <g key={`b${i}`}>
            <rect x={p.x - 78} y={p.y - 17} width={156} height={34} rx={17} fill={p.color} />
            {lines.slice(0, 2).map((ln, li) => (
              <text key={li} x={p.x} y={p.y + (li - (Math.min(lines.length, 2) - 1) / 2) * 12 + 4} textAnchor="middle" fontSize={12} fontWeight={800} fill="#fff">
                {ln}
              </text>
            ))}
          </g>
        );
      })}
      {/* المركز */}
      <ellipse cx={cx} cy={cy} rx={95} ry={48} fill={theme.primary} />
      <ellipse cx={cx} cy={cy} rx={95} ry={48} fill="none" stroke={theme.accent} strokeWidth={2} opacity={0.5} />
      {wrapAr(content.root || "المفهوم المركزي", 16).slice(0, 3).map((ln, li, arr) => (
        <text key={li} x={cx} y={cy + (li - (arr.length - 1) / 2) * 15 + 5} textAnchor="middle" fontSize={14} fontWeight={900} fill="#fff">
          {ln}
        </text>
      ))}
    </svg>
    </div>
  );
}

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
