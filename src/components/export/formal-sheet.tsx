import type { LessonMeta } from "@/schemas/lesson";
import { siteConfig } from "@/config/site";
import { INTEGRATION_RUBRIC } from "@/data/assessment-rules";

/* ============================================================
 * الهوية الرسمية للطباعة — ترويسة حكومية + شبكة معلومات + شريط عنوان
 * تُطابق قالب «المذكرة الرسمية»: الأخضر المؤسسي والذهب الهادئ
 * ============================================================ */

/** شبكة المعايير الرسمية الأربعة — للطباعة في أوراق التدريب والتقويم */
export const INTEGRATION_RUBRIC_PRINT = INTEGRATION_RUBRIC;

/** بيانات الأستاذ من الجلسة — تُملأ تلقائيًا في الترويسة */
export interface PrintTeacher {
  name?: string;
  wilaya?: string;
  school?: string;
}

/** معلومات الدرس المرجعية (من سجل الدرس) للموارد المرتبطة بدرس */
export type LessonMetaInfo = Pick<
  LessonMeta,
  "subject" | "level" | "unit" | "sequence" | "title" | "durationMin"
> | null;

const EMERALD = "#046a38";

/** سطر منقّط يملؤه الأستاذ عند غياب القيمة */
function Dotted({ value, minW = "110px" }: { value?: string; minW?: string }) {
  if (value && value.trim()) {
    return <span className="font-bold text-gray-700">{value}</span>;
  }
  return (
    <span
      aria-label="يُملأ يدويًا"
      className="inline-block translate-y-[2px] border-b border-dotted border-gray-500"
      style={{ minWidth: minW }}
    />
  );
}

/** الترويسة الحكومية الرسمية — كما تتصدر وثائق المؤسسة */
export function GovHeader({ teacher }: { teacher?: PrintTeacher }) {
  return (
    <header className="mb-1.5 text-center leading-snug">
      <p className="text-[12.5px] font-black tracking-wide" style={{ color: EMERALD, fontFamily: "var(--font-cairo), sans-serif" }}>
        الجمهورية الجزائرية الديمقراطية الشعبية
      </p>
      <p className="mt-0.5 text-[11px] font-bold text-gray-700">وزارة التربية الوطنية</p>
      <p className="text-[10.5px] text-gray-600">
        مديرية التربية لولاية <Dotted value={teacher?.wilaya} /> &nbsp;—&nbsp; متوسطة <Dotted value={teacher?.school} />
      </p>
    </header>
  );
}

/** شبكة المعلومات — ثلاثة أعمدة كسطرين (كما في المذكرة الرسمية) */
export function InfoGrid({ rows }: { rows: { label: string; value?: string | number | null }[] }) {
  const items = rows.slice(0, 6);
  return (
    <div className="grid grid-cols-3 overflow-hidden rounded-md border border-gray-300 text-[11.5px]">
      {items.map((row, i) => (
        <div
          key={row.label}
          className={`px-2.5 py-1 leading-snug ${i % 3 !== 2 ? "border-l border-gray-300" : ""} ${
            i >= 3 ? "" : "border-b border-gray-300"
          } ${i % 3 === 0 ? "" : "text-start"}`}
        >
          <span className="font-bold" style={{ color: EMERALD }}>
            {row.label}:
          </span>{" "}
          {row.value == null || row.value === "" ? (
            <Dotted minW="60px" />
          ) : (
            <span className="font-semibold text-gray-800">{row.value}</span>
          )}
        </div>
      ))}
    </div>
  );
}

/** شريط العنوان الرئيسي — أخضر مؤسسي بخط القاهرة */
export function TitleBand({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="mt-2.5 rounded-md px-3 py-2 text-center text-[14px] font-black text-white"
      style={{ background: EMERALD, fontFamily: "var(--font-cairo), sans-serif" }}
    >
      {children}
    </div>
  );
}

/** ترويسة رسمية كاملة: حكومية + شبكة معلومات + شريط عنوان */
export function FormalSheetHeader({
  teacher,
  lessonMeta,
  docTitle,
  rows,
}: {
  teacher?: PrintTeacher;
  lessonMeta?: LessonMetaInfo;
  docTitle: string;
  rows: { label: string; value?: string | number | null }[];
}) {
  const meta = lessonMeta ?? null;
  return (
    <>
      <GovHeader teacher={teacher} />
      <InfoGrid rows={rows} />
      <TitleBand>
        {docTitle}
        {meta?.sequence && meta.sequence !== meta.title ? ` — «${meta.sequence}»` : ""}
      </TitleBand>
    </>
  );
}

/** توقيع + تأشير — بنفس موضع المذكرة الرسمية، مع اسم الأستاذ إن توفر */
export function FormalSignature({ teacher }: { teacher?: PrintTeacher }) {
  return (
    <div className="mt-7 flex justify-between px-2 text-[11.5px] font-bold text-gray-700">
      <div className="min-w-[190px]">
        <p>الأستاذ(ة) {teacher?.name ? `— ${teacher.name}` : ""}</p>
        <div className="mt-7 mx-2 border-b border-dotted border-gray-500" aria-hidden />
      </div>
      <div className="min-w-[190px]">
        <p>تأشير المفتش(ة)</p>
        <div className="mt-7 mx-2 border-b border-dotted border-gray-500" aria-hidden />
      </div>
    </div>
  );
}

/** سطر المصدر أسفل الوثيقة */
export function FormalFooter() {
  return (
    <p className="mt-5 border-t border-gray-200 pt-2 text-center text-[9.5px] text-gray-400">
      أُنشئ بواسطة منصة {siteConfig.nameAr} — {siteConfig.name} · المصدر: المخطط السنوي الرسمي 2022 ومذكرات الأساتذة المرجعية
    </p>
  );
}
