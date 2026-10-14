import type { LessonMeta } from "@/schemas/lesson";
import { OfficialHeader, } from "@/components/documents/design-system";
import { siteConfig } from "@/config/site";

/* ============================================================
 * P9 — الهوية الرسمية للطباعة: حداثة + احترافية + رسمية
 *
 * التصميم الجديد:
 * - ترويسة حكومية أنيقة بشعار نجمة ثمانية وألوان مؤسسية
 * - شبكة معلومات بإطار مزدوج (كما في النماذج الرسمية)
 * - شريط عنوان بتدرج أخضر-ذهبي (روح الوثيقة الجزائرية)
 * - توقيع بخطوط منقطة رسمية + تاريخ
 * - تذييل بمعرف الوثيقة (شفافية التتبع)
 * ============================================================ */

export const INTEGRATION_RUBRIC_PRINT = [] as { name: string; indicators: string }[];

export interface PrintTeacher {
  name?: string;
  wilaya?: string;
  school?: string;
}

export type LessonMetaInfo = Pick<
  LessonMeta,
  "subject" | "level" | "unit" | "sequence" | "title" | "durationMin"
> | null;

/* الألوان المؤسسية — أخضر عميق + ذهب هادئ + رمادي دافئ */
const C = {
  green: "#0a5c3f",
  greenLight: "#e8f5f0",
  gold: "#b8860b",
  goldLight: "#fdf8ec",
  ink: "#1a1a2e",
  gray: "#64748b",
  grayLight: "#f1f5f9",
  border: "#cbd5e1",
};

/** قيمة أو سطر منقّط */
function Dotted({ value, minW = "100px" }: { value?: string; minW?: string }) {
  if (value && value.trim()) {
    return <span className="font-bold" style={{ color: C.ink }}>{value}</span>;
  }
  return (
    <span
      className="inline-block border-b border-dotted align-bottom"
      style={{ minWidth: minW, borderColor: C.gray }}
      aria-hidden
    />
  );
}

/* ═══════════ الترويسة الحكومية ═══════════ */

export function GovHeader({ teacher }: { teacher?: PrintTeacher }) {
  return <OfficialHeader teacher={teacher} />;
}

/* ═══════════ شبكة المعلومات (إطار مزدوج رسمي) ═══════════ */

export function InfoGrid({ rows }: { rows: { label: string; value?: string | number | null }[] }) {
  const items = rows.slice(0, 6);
  return (
    <div
      className="overflow-hidden rounded-md text-[11px]"
      style={{
        border: `1.5px solid ${C.green}`,
        boxShadow: `inset 0 0 0 2.5px ${C.greenLight}`,
      }}
    >
      <div className="grid grid-cols-3">
        {items.map((row, i) => (
          <div
            key={row.label}
            className="px-3 py-1.5 leading-snug"
            style={{
              borderRight: i % 3 !== 2 ? `1px solid ${C.border}` : "none",
              borderBottom: i >= 3 ? "none" : `1px solid ${C.border}`,
              background: i % 2 === 0 ? "transparent" : C.grayLight,
            }}
          >
            <span className="font-bold" style={{ color: C.green }}>
              {row.label}:
            </span>{" "}
            {row.value == null || row.value === "" ? (
              <Dotted minW="55px" />
            ) : (
              <span className="font-semibold" style={{ color: C.ink }}>{row.value}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══════════ شريط العنوان (تدرج أخضر → ذهبي) ═══════════ */

export function TitleBand({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="doc-title-banner mt-3 rounded-lg px-4 py-2.5 text-center"
      style={{
        background: `linear-gradient(135deg, ${C.green} 0%, #0d7a54 60%, ${C.gold} 100%)`,
        color: "#fff",
        fontFamily: "var(--font-amiri), serif",
      }}
    >
      <style>{`@media print { .doc-title-banner { background: #fff !important; color: #000 !important; border: 0.5mm solid #000; } }`}</style>
      <p className="text-[15px] font-black tracking-wide">{children}</p>
    </div>
  );
}

/* ═══════════ الترويسة الرسمية الكاملة ═══════════ */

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

/* ═══════════ التوقيع (رسمي بخطوط + تاريخ) ═══════════ */

export function FormalSignature({ teacher }: { teacher?: PrintTeacher }) {
  return (
    <div
      className="mt-8 flex items-end justify-between px-3 text-[11px]"
      style={{ color: C.ink }}
    >
      <div className="min-w-[180px] text-center">
        <p className="font-bold">الأستاذ(ة){teacher?.name ? ` — ${teacher.name}` : ""}</p>
        <div
          className="mx-auto mt-8 w-full border-b-2"
          style={{ borderColor: C.gray }}
        />
      </div>
      <div className="text-center text-[10px]" style={{ color: C.gray }}>
        <p>حرر بـ: <Dotted minW="60px" /></p>
        <p className="mt-1">في: <Dotted minW="60px" /></p>
      </div>
      <div className="min-w-[180px] text-center">
        <p className="font-bold">تأشير المفتش(ة)</p>
        <div
          className="mx-auto mt-8 w-full border-b-2"
          style={{ borderColor: C.gray }}
        />
      </div>
    </div>
  );
}

/* ═══════════ التذييل (شفافية التتبع) ═══════════ */

export function FormalFooter() {
  return (
    <div
      className="mt-6 flex items-center justify-between border-t pt-2 text-[8.5px]"
      style={{ borderColor: C.border, color: C.gray }}
    >
      <p>
        أُنشئ بواسطة منصة {siteConfig.nameAr} — المصدر: المخطط السنوي الرسمي 2022
      </p>
      <p style={{ color: C.gold }}>◆ نبراس · رفيق أستاذ الاجتماعيات</p>
    </div>
  );
}
