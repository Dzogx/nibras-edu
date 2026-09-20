import { FileText } from "lucide-react";
import { lessonPlanContentSchema, type LessonPlanContent } from "@/schemas/lesson";
import { activeCardContentSchema, type ActiveCardContent } from "@/schemas/active-learning";
import { mindMapContentSchema, type MindMapContent } from "@/schemas/mind-map";
import { activitiesContentSchema, type ActivitiesContent } from "@/schemas/activities";
import { assessmentContentSchema, type AssessmentContent } from "@/schemas/assessment";
import { rubricContentSchema, type RubricContent } from "@/schemas/rubric";
import { bloomLevelLabels, type ResourceType } from "@/schemas/common";
import { activityTypeLabels } from "@/schemas/activities";
import { difficultyLabels } from "@/schemas/common";
import { questionTypeLabels } from "@/schemas/assessment";
import { rubricLevelLabels } from "@/schemas/rubric";
import {
  FormalSheetHeader,
  FormalSignature,
  FormalFooter,
  type PrintTeacher,
  type LessonMetaInfo,
} from "./formal-sheet";

/* ============================================================
 * مستند الطباعة A4 — عربي RTL، الهوية الرسمية للوثائق المدرسية
 * ============================================================ */

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="avoid-break mt-5">
      <h2
        className="mb-2.5 flex items-center gap-2 border-b pb-1 text-[13px] font-black"
        style={{ borderColor: "#cbd5e1", color: "#0a5c3f" }}
      >
        <span
          className="inline-block h-4 w-1 rounded-full"
          style={{ background: "#b8860b" }}
          aria-hidden
        />
        {title}
      </h2>
      {children}
    </section>
  );
}

/** عنوان قسم — نجمة الإضاءة الذهبية وعنوان أميري (روح الوثيقة الرسمية) */
function SecH({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-2">
      <svg viewBox="0 0 14 14" aria-hidden="true" className="size-3 shrink-0">
        <g fill="#c9a227">
          <rect x="3.2" y="3.2" width="7.6" height="7.6" />
          <rect x="3.2" y="3.2" width="7.6" height="7.6" transform="rotate(45 7 7)" />
        </g>
      </svg>
      <h2 className="title-illumined text-base font-bold text-gray-900">{children}</h2>
    </div>
  );
}

/** بطاقة الخروج — تقويم ختامي في دقيقة */
function ExitTicket() {
  return (
    <section className="avoid-break mt-6">
      <SecH>بطاقة الخروج (دقيقة واحدة)</SecH>
      <div className="rounded-lg border border-gray-300 bg-gray-50 p-3 text-[13px]">
        <p className="font-bold text-gray-700">قبل مغادرة القسم، أجب في دفترك:</p>
        <ol className="mt-1.5 space-y-1 list-decimal ms-6 text-gray-700">
          <li>أهم فكرة استخلصتها اليوم من الوضعية: ..............................</li>
          <li>ما الذي ما زال غامضًا وتريد توضيحه في الحصة القادمة: ..............................</li>
        </ol>
      </div>
    </section>
  );
}

/** ختم الحالة التربوية: مسودة (تظليل تحذيري) أو معتمد (ختم رسمي) */
function ApprovalStamp({ content }: { content: unknown }) {
  const approval = (content as { approval?: { status?: string; approvedAt?: string } })?.approval;
  if (!approval) return null;
  if (approval.status === "approved") {
    return (
      <div className="mt-2 flex justify-center">
        <div className="rounded-xl border-2 border-emerald-600 px-6 py-1.5 text-center">
          <p className="text-sm font-black text-emerald-700">✓ معتمد تربويًا</p>
          {approval.approvedAt ? (
            <p className="text-[10px] text-emerald-800">
              بتوقيع الأستاذ — {new Date(approval.approvedAt).toLocaleDateString("ar-DZ")}
            </p>
          ) : null}
        </div>
      </div>
    );
  }
  return (
    <div className="mt-2 flex justify-center">
      <div className="rounded-xl border-2 border-dashed border-amber-500 bg-amber-50 px-6 py-1.5 text-center">
        <p className="text-sm font-black text-amber-700">⚠ مسودة — بانتظار مراجعة الأستاذ واعتماده</p>
        <p className="text-[10px] text-amber-800">لا تُوزَّع على المتعلمين قبل الاعتماد</p>
      </div>
    </div>
  );
}

export function PrintDocument({
  type,
  title,
  content,
  teacher,
  lessonMeta,
}: {
  type: ResourceType;
  title: string;
  content: unknown;
  teacher?: PrintTeacher;
  lessonMeta?: LessonMetaInfo;
}) {
  try {
    switch (type) {
      case "lesson_plan":
        return <LessonPlanPrint content={lessonPlanContentSchema.parse(content)} teacher={teacher} />;
      case "active_card":
        return <ActiveCardPrint content={activeCardContentSchema.parse(content)} teacher={teacher} lessonMeta={lessonMeta} />;
      case "mind_map":
        return <MindMapPrint content={mindMapContentSchema.parse(content)} teacher={teacher} lessonMeta={lessonMeta} />;
      case "activities":
        return <ActivitiesPrint content={activitiesContentSchema.parse(content)} teacher={teacher} lessonMeta={lessonMeta} />;
      case "assessment":
        return <AssessmentPrint content={assessmentContentSchema.parse(content)} teacher={teacher} lessonMeta={lessonMeta} />;
      case "rubric":
        return <RubricPrint content={rubricContentSchema.parse(content)} teacher={teacher} lessonMeta={lessonMeta} />;
      default:
        return <p className="text-center text-sm text-ink-500">نوع غير مدعوم للطباعة</p>;
    }
  } catch {
    return (
      <p className="mt-10 text-center text-sm text-red-600">
        تعذّر تحليل محتوى المورد للطباعة — {title}
      </p>
    );
  }
}

/* ---------- مذكرة الدرس ---------- */

function LessonPlanPrint({ content, teacher }: { content: LessonPlanContent; teacher?: PrintTeacher }) {
  const m = content.meta;
  const strategyName = content.strategyProfile?.name || content.teachingMethods[0] || "";
  return (
    <article>
      {/* الترويسة الرسمية: حكومية + شبكة معلومات + شريط عنوان — كالمذكرة الورقية */}
      <FormalSheetHeader
        teacher={teacher}
        lessonMeta={m}
        docTitle={`مذكرة تربوية — ${m.situationType === "integration" ? "وضعية إدماج" : "وضعية تعليمية تعلمية"}`}
        rows={[
          { label: "المادة", value: m.subject },
          { label: "المستوى", value: m.level },
          { label: "المدة", value: `${m.durationMin} دقيقة` },
          { label: "المقطع", value: m.unit },
          { label: "الوضعية", value: m.sequence || m.title },
          { label: "التاريخ", value: "….... / ….... / 2026" },
        ]}
      />
      <p className="mt-1.5 mb-1 text-center text-[11.5px] font-bold text-gray-600">
        الاستراتيجية: {strategyName || "—"} · عدد المتعلمين: {m.learnerCount ?? "—"} · التقويم: معياري رباعي
      </p>

      <Section title="الكفاءة المستهدفة">
        <p className="text-sm leading-relaxed">{content.competency.target || "—"}</p>
        {content.competency.finals.length > 0 ? (
          <>
            <p className="mt-2 text-[10px] font-bold text-gray-600">الكفاءة الشاملة للمادة:</p>
            <ul className="mt-1 list-inside list-disc text-sm">
              {content.competency.finals.map((item, i) => <li key={i}>{item}</li>)}
            </ul>
          </>
        ) : null}
      </Section>

      <section className="avoid-break mt-5">
        <SecH>الأهداف التعليمية</SecH>
        <div className="overflow-hidden rounded-lg border border-gray-200">
          {[
            { label: "معرفي", items: content.objectives.cognitive },
            { label: "مهاري", items: content.objectives.skill },
            { label: "وجداني", items: content.objectives.affective },
          ].map((grp) =>
            grp.items.map((o, i) => (
              <div key={`${grp.label}${i}`} className="flex items-baseline gap-2.5 border-b border-gray-100 px-3 py-1.5 last:border-b-0">
                <span className="w-12 shrink-0 text-center text-[9.5px] font-bold text-brand-800 bg-brand-50 border border-brand-200 rounded px-0.5">
                  {bloomLevelLabels[o.bloom]}
                </span>
                <p className="text-[13px] text-gray-800">{o.text}</p>
              </div>
            )),
          )}
        </div>
      </section>

      {content.strategyProfile && content.strategyProfile.name ? (
        /* P7 «الدرس أولًا»: سطر الربط فقط في المذكرة المطبوعة —
           التفاصيل الكاملة في بطاقة الاستراتيجية المستقلة القابلة للطباعة */
        <Section title="الاستراتيجية المعتمدة">
          <p className="text-sm leading-relaxed">
            <span className="font-black">{content.strategyProfile.name}</span>
            {" — انظر بطاقة الاستراتيجية المرافقة (وثيقة مستقلة)."}
          </p>
          {content.strategyProfile.rationale ? (
            <p className="mt-1 text-xs leading-relaxed text-ink-600">{content.strategyProfile.rationale}</p>
          ) : null}
        </Section>
      ) : null}

      {(content.bankResources ?? []).length > 0 ? (
        <Section title="سندات حقيقية مقترحة — بنك الزملاء">
          <ul className="space-y-1.5 text-sm">
            {(content.bankResources ?? []).map((r, i) => (
              <li key={i} className="rounded-lg border border-amber-300 bg-amber-50 p-2">
                <p className="font-bold">{r.title}</p>
                <p className="mt-0.5 text-xs text-ink-500">{r.description}</p>
                <p className="mt-0.5 text-[10px] text-ink-400" dir="ltr">{r.url}</p>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {content.dailyMemo && (content.dailyMemo.entrySituation || content.dailyMemo.instructions.length > 0) ? (
        <Section title="المذكرة اليومية الرسمية">
          {content.dailyMemo.competencyComponent ? (
            <table className="w-full text-sm">
              <tbody>
                <tr className="border-b border-sand-200">
                  <th className="w-28 p-2 text-start font-bold">مركب الكفاءة</th>
                  <td className="p-2">{content.dailyMemo.competencyComponent}</td>
                </tr>
                <tr className="border-b border-sand-200">
                  <th className="p-2 text-start font-bold">المنتوج المتوقع</th>
                  <td className="p-2">{content.dailyMemo.product || "—"}</td>
                </tr>
              </tbody>
            </table>
          ) : null}
          {content.dailyMemo.entrySituation ? (
            <div className="mt-2 rounded-lg border-2 border-amber-300 bg-amber-50 p-2.5">
              <p className="text-sm font-black text-amber-900">الوضعية المشكلة الانطلاقية</p>
              <p className="mt-1 text-sm leading-relaxed">{content.dailyMemo.entrySituation}</p>
            </div>
          ) : null}
          {content.dailyMemo.instructions.length > 0 ? (
            <table className="mt-2 w-full text-[12px]">
              <thead>
                <tr>
                  <th className="border border-sand-400 bg-sand-100 p-1.5 text-start">السندات والتعليمات</th>
                  <th className="border border-sand-400 bg-sand-100 p-1.5 text-start">المضامين المعرفية</th>
                  <th className="border border-sand-400 bg-sand-100 p-1.5 text-start">المفاهيم الأساسية</th>
                  <th className="border border-sand-400 bg-sand-100 p-1.5 text-start">مؤشرات الكفاءة</th>
                </tr>
              </thead>
              <tbody>
                {content.dailyMemo.instructions.map((inst, i) => (
                  <tr key={i} className="align-top">
                    <td className="border border-sand-300 p-1.5">
                      {inst.text || "—"}
                      {inst.sources ? <p className="mt-0.5 text-[10px] text-emerald-800">📄 {inst.sources}</p> : null}
                    </td>
                    <td className="border border-sand-300 p-1.5">{inst.knowledge || "—"}</td>
                    <td className="border border-sand-300 p-1.5">{(inst.concepts ?? []).join("، ") || "—"}</td>
                    <td className="border border-sand-300 p-1.5">{inst.indicators || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          {(content.dailyMemo.partialSituations ?? []).length > 0 ? (
            <div className="mt-2">
              <p className="text-sm font-black">الوضعيات المشكلة الجزئية</p>
              <ul className="mt-1 space-y-1 text-sm">
                {(content.dailyMemo.partialSituations ?? []).map((s, i) => (
                  <li key={i}>• {s}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {content.dailyMemo.integrationSituation ? (
            <div className="mt-2 rounded-lg border border-dashed border-emerald-500 p-2.5">
              <p className="text-sm font-black">وضعية الإدماج الجزئي</p>
              <p className="mt-1 text-sm leading-relaxed">{content.dailyMemo.integrationSituation}</p>
            </div>
          ) : null}
        </Section>
      ) : null}

      <Section title="سير الحصة">
        <div className="space-y-3">
          {content.phases.map((phase, i) => (
            <div key={phase.id} className="avoid-break rounded-lg border border-sand-300 p-3">
              <p className="mb-1.5 text-sm font-black text-brand-800">
                {i + 1}. {phase.title} — <span className="text-ink-700">{phase.durationMin} دقيقة</span>
              </p>
              <table className="w-full text-[13px]">
                <tbody>
                  <tr><th className="w-24 p-1.5 text-start align-top font-bold">دور الأستاذ</th><td className="p-1.5">{phase.teacherRole || "—"}</td></tr>
                  <tr><th className="p-1.5 text-start align-top font-bold">دور المتعلم</th><td className="p-1.5">{phase.learnerRole || "—"}</td></tr>
                  <tr><th className="p-1.5 text-start align-top font-bold">النشاط</th><td className="p-1.5">{phase.activity || "—"}</td></tr>
                  <tr><th className="p-1.5 text-start align-top font-bold">الوسائل</th><td className="p-1.5">{phase.tools.join("، ") || "—"}</td></tr>
                  {(phase.promptingQuestions ?? []).length > 0 ? (
                    <tr><th className="p-1.5 text-start align-top font-bold">الأسئلة الموجهة</th><td className="p-1.5">{phase.promptingQuestions.join(" · ")}</td></tr>
                  ) : null}
                  {phase.expectedOutput ? (
                    <tr><th className="p-1.5 text-start align-top font-bold">المنتوج المنتظر</th><td className="p-1.5">{phase.expectedOutput}</td></tr>
                  ) : null}
                  {phase.remediationTips ? (
                    <tr><th className="p-1.5 text-start align-top font-bold">تدخل عند التعثر</th><td className="p-1.5">{phase.remediationTips}</td></tr>
                  ) : null}
                  <tr><th className="p-1.5 text-start align-top font-bold">التقويم</th><td className="p-1.5">{phase.assessment || "—"}</td></tr>
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </Section>

      {content.keyTerms.length > 0 ? (
        <Section title="الكلمات والمفاهيم الأساسية">
          <table className="w-full text-sm">
            <tbody>
              {content.keyTerms.map((term, i) => (
                <tr key={i} className="border-b border-sand-200">
                  <th className="w-40 p-1.5 text-start font-bold">{term.term}</th>
                  <td className="p-1.5">{term.definition}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      ) : null}

      {content.summary ? (
        <section className="avoid-break mt-5">
          <SecH>خلاصة الدرس</SecH>
          <div className="rounded-lg border border-gray-300 bg-gray-50 p-3 text-[13px] leading-relaxed">
            {content.summary}
          </div>
        </section>
      ) : null}

      <ExitTicket />
      <ApprovalStamp content={content} />
      <FormalSignature teacher={teacher} />
      <FormalFooter />
    </article>
  );
}

/* ---------- بطاقة التعلم النشط ---------- */

function ActiveCardPrint({ content, teacher, lessonMeta }: { content: ActiveCardContent; teacher?: PrintTeacher; lessonMeta?: LessonMetaInfo }) {
  return (
    <article>
      <FormalSheetHeader
        teacher={teacher}
        lessonMeta={lessonMeta}
        docTitle="بطاقة تعلّم نشط"
        rows={[
          { label: "المادة", value: lessonMeta?.subject },
          { label: "المستوى", value: lessonMeta?.level },
          { label: "المدة", value: `${content.durationMin} دقيقة` },
          { label: "الاستراتيجية", value: content.strategy },
          { label: "التجميع", value: content.grouping },
          { label: "التاريخ", value: "….... / ….... / 2026" },
        ]}
      />
      <Section title="بيانات النشاط">
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-sand-200"><th className="w-32 p-2 text-start font-bold">الهدف</th><td className="p-2">{content.objective || "—"}</td></tr>
            <tr className="border-b border-sand-200"><th className="p-2 text-start font-bold">الزمن</th><td className="p-2">{content.durationMin} دقيقة</td></tr>
            <tr className="border-b border-sand-200"><th className="p-2 text-start font-bold">عدد المتعلمين</th><td className="p-2">{content.learnerCount}</td></tr>
            <tr className="border-b border-sand-200"><th className="p-2 text-start font-bold">التجميع</th><td className="p-2">{content.grouping || "—"}</td></tr>
            <tr><th className="p-2 text-start font-bold">الأدوات</th><td className="p-2">{content.tools.join("، ") || "—"}</td></tr>
          </tbody>
        </table>
      </Section>
      <Section title="خطوات النشاط">
        <ol className="space-y-2 text-sm">
          {content.steps.map((step, i) => (
            <li key={i} className="avoid-break rounded-lg border border-sand-300 p-2">
              <p className="font-black">{i + 1}. {step.title} <span className="text-ink-500">({step.durationMin} د)</span></p>
              <p className="mt-0.5 leading-relaxed">{step.description}</p>
            </li>
          ))}
        </ol>
      </Section>
      <Section title="تعليمات المتعلمين">
        <ul className="list-inside list-disc space-y-1 text-sm">{content.learnerInstructions.map((item, i) => <li key={i}>{item}</li>)}</ul>
      </Section>
      <Section title="أسئلة محفزة">
        <ul className="list-inside list-disc space-y-1 text-sm">{content.promptingQuestions.map((item, i) => <li key={i}>{item}</li>)}</ul>
      </Section>
      <Section title="التقويم">
        <p className="text-sm leading-relaxed">{content.assessment || "—"}</p>
      </Section>
      {/* P7 «الدرس أولًا»: البطاقة مرجع مستقل — لماذا وكيف مع هذا الدرس */}
      {content.whyThisLesson ? (
        <Section title="لماذا هذه الاستراتيجية لهذا الدرس؟">
          <p className="text-sm leading-relaxed">{content.whyThisLesson}</p>
        </Section>
      ) : null}
      {content.lessonApplication ? (
        <Section title="كيف تُطبَّق على هذا الدرس؟">
          <p className="text-sm leading-relaxed">{content.lessonApplication}</p>
        </Section>
      ) : null}
      {(content.watchouts ?? []).length > 0 ? (
        <Section title="نقاط الانتباه والأخطاء المحتملة">
          <ul className="list-inside list-disc space-y-1 text-sm">{content.watchouts.map((w, i) => <li key={i}>{w}</li>)}</ul>
        </Section>
      ) : null}
      <ApprovalStamp content={content} />
      <FormalSignature teacher={teacher} />
      <FormalFooter />
    </article>
  );
}

/* ---------- الخريطة الذهنية ---------- */

function MindMapPrint({ content, teacher, lessonMeta }: { content: MindMapContent; teacher?: PrintTeacher; lessonMeta?: LessonMetaInfo }) {
  return (
    <article>
      <FormalSheetHeader
        teacher={teacher}
        lessonMeta={lessonMeta}
        docTitle={content.title || "خريطة ذهنية للوضعية"}
        rows={[
          { label: "المادة", value: lessonMeta?.subject },
          { label: "المستوى", value: lessonMeta?.level },
          { label: "المقطع", value: lessonMeta?.unit },
          { label: "الوضعية", value: lessonMeta?.sequence || lessonMeta?.title },
          { label: "الفكرة المحورية", value: content.root },
          { label: "التاريخ", value: "….... / ….... / 2026" },
        ]}
      />
      <div className="mt-6 text-center">
        <p className="mx-auto w-fit rounded-full bg-brand-700 px-6 py-2 text-base font-black text-white">{content.root}</p>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {content.branches.map((branch, i) => (
          <div key={i} className="avoid-break rounded-xl border-2 border-sand-300 p-3">
            <p className="mb-2 border-b border-sand-300 pb-1 text-sm font-black text-ink-900">{branch.title}</p>
            <ul className="space-y-1 text-sm">
              {branch.children.map((child, j) => <li key={j}>• {child}</li>)}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-6 text-center text-xs text-ink-500">
        <FileText className="me-1 inline size-3" aria-hidden />
        للخريطة التفاعلية الكاملة عد إلى الدرس وصدّرها PNG من المحرر.
      </p>
      <ApprovalStamp content={content} />
      <FormalFooter />
    </article>
  );
}

/* ---------- الأنشطة ---------- */

function ActivitiesPrint({ content, teacher, lessonMeta }: { content: ActivitiesContent; teacher?: PrintTeacher; lessonMeta?: LessonMetaInfo }) {
  return (
    <article>
      <FormalSheetHeader
        teacher={teacher}
        lessonMeta={lessonMeta}
        docTitle="ورقة الأنشطة الصفية"
        rows={[
          { label: "المادة", value: lessonMeta?.subject },
          { label: "المستوى", value: lessonMeta?.level },
          { label: "المقطع", value: lessonMeta?.unit },
          { label: "الوضعية", value: lessonMeta?.sequence || lessonMeta?.title },
          { label: "عدد الأنشطة", value: content.items.length },
          { label: "التاريخ", value: "….... / ….... / 2026" },
        ]}
      />
      {content.items.map((activity, i) => (
        <section key={activity.id} className="avoid-break mt-5 rounded-xl border border-sand-300 p-4">
          <p className="text-base font-black text-ink-900">
            النشاط {i + 1}: {activity.title}
          </p>
          <p className="mt-1 text-xs font-semibold text-ink-500">
            {activityTypeLabels[activity.type]} — {difficultyLabels[activity.difficulty]} — {activity.durationMin} دقيقة — {activity.grouping || "—"}
          </p>
          {activity.objective ? <p className="mt-2 text-sm"><span className="font-bold">الهدف:</span> {activity.objective}</p> : null}
          <p className="mt-2 text-sm leading-relaxed"><span className="font-bold">التعليمات:</span> {activity.instructions || "—"}</p>
          {activity.materials.length > 0 ? (
            <p className="mt-1 text-xs text-ink-500">الوسائل: {activity.materials.join("، ")}</p>
          ) : null}
        </section>
      ))}
      <ApprovalStamp content={content} />
      <FormalSignature teacher={teacher} />
      <FormalFooter />
    </article>
  );
}

/* ---------- التقويم / الاختبار ---------- */

function AssessmentPrint({ content, teacher, lessonMeta }: { content: AssessmentContent; teacher?: PrintTeacher; lessonMeta?: LessonMetaInfo }) {
  const isExam = content.kind === "exam";
  return (
    <article>
      <FormalSheetHeader
        teacher={teacher}
        lessonMeta={lessonMeta}
        docTitle={
          isExam
            ? ((content as unknown as { semesterLabel?: string }).semesterLabel
              ? `التقويم التحصيلي — ${(content as unknown as { semesterLabel: string }).semesterLabel}`
              : "التقويم التحصيلي للفصل")
            : "تقويم تكويني"
        }
        rows={[
          { label: "المادة", value: lessonMeta?.subject },
          { label: "المستوى", value: lessonMeta?.level },
          { label: "المقطع", value: lessonMeta?.unit },
          { label: "الوضعية", value: lessonMeta?.sequence || lessonMeta?.title },
          { label: "المدة", value: `${content.durationMin} دقيقة` },
          { label: "المجموع", value: `${content.totalPoints} نقطة` },
        ]}
      />
      {content.instructions ? (
        <p className="mt-2 rounded-md bg-sand-100 p-2.5 text-center text-[12px] font-semibold">{content.instructions}</p>
      ) : null}
      {content.instructions ? (
        <p className="mt-3 rounded-lg bg-sand-100 p-3 text-sm">{content.instructions}</p>
      ) : null}
      <div className="mt-5 space-y-4">
        {(() => {
          const hasParts = content.questions.some((q) => q.part === 2);
          const part1 = hasParts ? content.questions.filter((q) => q.part !== 2) : content.questions;
          const part2 = hasParts ? content.questions.filter((q) => q.part === 2) : [];
          const renderQ = (question: (typeof content.questions)[number], i: number) => (
          <section key={question.id} className="avoid-break">
            <p className="text-sm font-black text-ink-900">
              الوضعية {i + 1}: <span className="text-xs font-semibold text-ink-500">({questionTypeLabels[question.type]} — {question.points} ن)</span>
            </p>
            {question.document ? (
              <div className="mt-2 rounded-lg border border-sand-300 bg-sand-50 p-3">
                <p className="mb-1 text-[11px] font-black text-brand-800">السند / الوثيقة:</p>
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-ink-700">{question.document}</p>
              </div>
            ) : null}
            {/* نص الوضعية أو البنية الرسمية للوضعية الإدماجية */}
            {question.type === "integration" && ((question.sources?.length ?? 0) > 0 || question.context) ? (
              <div className="mt-1.5 space-y-2">
                {question.context ? (
                  <div className="rounded-lg bg-sand-50 px-3 py-2">
                    <p className="text-[13px] font-bold text-ink-800">السياق:</p>
                    <p className="text-sm leading-relaxed text-ink-900">{question.context}</p>
                  </div>
                ) : null}
                {(question.sources ?? []).map((src, j) => (
                  <div key={j} className="rounded-lg border-r-4 border-brand-400 bg-white px-3 py-2">
                    <p className="text-[13px] font-bold text-brand-800">{src.label ?? `السند ${j + 1}`}:</p>
                    <p className="text-sm leading-relaxed text-ink-900">{src.text}</p>
                    {src.origin ? (
                      <p className="mt-0.5 text-[11px] font-semibold text-ink-500">— {src.origin}</p>
                    ) : null}
                  </div>
                ))}
                {question.instruction ? (
                  <div className="rounded-lg border-2 border-emerald-300 bg-emerald-50/60 px-3 py-2">
                    <p className="text-sm font-bold text-emerald-900">التعليمة: {question.instruction}</p>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="mt-1 text-sm leading-relaxed">{question.text}</p>
            )}
            {question.type === "mcq" ? (
              <ul className="mt-1.5 space-y-1 text-sm">
                {question.options.map((option, j) => (
                  <li key={j}>{["أ", "ب", "ج", "د", "هـ"][j] ?? String(j + 1)}) {option.text}</li>
                ))}
              </ul>
            ) : null}
            {question.type === "matching" ? (
              <table className="mt-2 w-full text-sm">
                <tbody>
                  {question.pairs.map((pair, j) => (
                    <tr key={j}>
                      <td className="border border-sand-300 p-1.5">{pair.left}</td>
                      <td className="border border-sand-300 p-1.5">{pair.right}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
            {question.type === "ordering" ? (
              <p className="mt-1.5 text-sm">العناصر: {question.orderItems.join(" / ")}</p>
            ) : null}
            {isExam ? (
              <div className="mt-2 h-10 rounded-lg border-b border-dashed border-sand-300" aria-label="مساحة الإجابة" />
            ) : null}
          </section>
          );
          const q1 = part1.map((question, i) => renderQ(question, i));
          const q2 = part2.map((question, i) => renderQ(question, part1.length + i));
          return (
            <>
              {hasParts ? (
                <div className="avoid-break rounded-lg border-2 border-brand-700 bg-brand-50 p-3">
                  <p className="text-base font-black text-brand-800">
                    الجزء الأول: وضعيات بسيطة ({part1.reduce((a, q) => a + q.points, 0)} نقاط)
                  </p>
                  <p className="text-xs text-ink-500">أجب عن جميع الوضعيات — متدرجة من الأسهل إلى الأصعب</p>
                </div>
              ) : null}
              {q1}
              {hasParts && part2.length > 0 ? (
                <div className="avoid-break rounded-lg border-2 border-amber-500 bg-amber-50 p-3">
                  <p className="text-base font-black text-amber-800">
                    الجزء الثاني: الوضعية الإدماجية ({part2.reduce((a, q) => a + q.points, 0)} نقاط)
                  </p>
                  <p className="text-xs text-ink-500">وظّف موارد المقطع كلها في حل الوضعية وفق الشكل المطلوب</p>
                </div>
              ) : null}
              {q2}
            </>
          );
        })()}
      </div>

      {isExam && content.questions.some((q) => q.answer) ? (
        <div className="print-break">
          <h2 className="mt-8 border-b-2 border-brand-700 pb-1 text-lg font-black text-brand-800">
            مفتاح التصحيح — لا يُوزَّع مع الورقة
          </h2>
          <ol className="mt-3 space-y-2 text-sm">
            {content.questions.map((question, i) => (
              <li key={question.id}>
                <span className="font-bold">{i + 1}.</span> {question.answer || "—"}
              </li>
            ))}
          </ol>
        </div>
      ) : null}
      <ApprovalStamp content={content} />
      <FormalSignature teacher={teacher} />
      <FormalFooter />
    </article>
  );
}

/* ---------- شبكة التقييم ---------- */

function RubricPrint({ content, teacher, lessonMeta }: { content: RubricContent; teacher?: PrintTeacher; lessonMeta?: LessonMetaInfo }) {
  const levelKeys = ["excellent", "very_good", "good", "needs_improvement"] as const;
  return (
    <article>
      <FormalSheetHeader
        teacher={teacher}
        lessonMeta={lessonMeta}
        docTitle="شبكة تقييم وضعية الإدماج"
        rows={[
          { label: "المادة", value: lessonMeta?.subject },
          { label: "المستوى", value: lessonMeta?.level },
          { label: "المقطع", value: lessonMeta?.unit },
          { label: "الوضعية", value: lessonMeta?.sequence || lessonMeta?.title },
          { label: "الكفاءة", value: content.competency },
          { label: "التاريخ", value: "….... / ….... / 2026" },
        ]}
      />
      {content.task ? (
        <p className="mt-2 text-center text-[12px] font-semibold text-gray-700">
          المهمة المقيَّمة: {content.task}
        </p>
      ) : null}
      <table className="mt-3 w-full text-sm">
        <tbody>
          <tr className="border-b border-sand-200"><th className="w-28 p-2 text-start font-bold">المهمة</th><td className="p-2">{content.task || "—"}</td></tr>
          <tr className="border-b border-sand-200"><th className="p-2 text-start font-bold">المستوى</th><td className="p-2">{content.level || "—"}</td></tr>
          <tr><th className="p-2 text-start font-bold">الكفاءة</th><td className="p-2">{content.competency || "—"}</td></tr>
        </tbody>
      </table>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full border-collapse text-[12px]">
          <thead>
            <tr className="bg-brand-50">
              <th className="border border-sand-300 p-2 text-start font-black">المعيار</th>
              {levelKeys.map((key) => (
                <th key={key} className="border border-sand-300 p-2 text-start font-black">{rubricLevelLabels[key]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {content.criteria.map((criterion) => (
              <tr key={criterion.id} className="avoid-break">
                <td className="border border-sand-300 p-2 font-bold">{criterion.name}</td>
                {levelKeys.map((key) => (
                  <td key={key} className="border border-sand-300 p-2 align-top leading-snug">
                    {criterion.levels[key] || "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ApprovalStamp content={content} />
      <FormalSignature teacher={teacher} />
      <FormalFooter />
    </article>
  );
}
