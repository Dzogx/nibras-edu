import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { normalizeGradebookContent } from "@/schemas/gradebook";
import { bubbleGrid, nameZoneRect, DEFAULT_SHEET, type OmrSheetSpec } from "@/lib/omr";
import type { Metadata } from "next";

/* ============================================================
 * ورقة التصحيح بالضوء (OMR) — الورقة هي الجهاز
 * ------------------------------------------------------------
 * أربعة مربعات تسجيل في زوايا إطار الفقاعات؛ منها تُصحَّح منظورة
 * الصورة مهما مالت. الفقاعات بمواضع نسبية_known من src/lib/omr.ts
 * (مصدر واحد للطباعة والقراءة والاختبار). منطقة الأسماء يمينًا بلا
 * فقاعات. لا طيّ ولا قصّ: الإطار هو مرجع العين الآلية.
 * ?fill=أ,ب,… يعرض نسخة مسوّدة (معاينة للأستاذ وللقياس الآلي).
 * ============================================================ */

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "ورقة التصحيح بالضوء — نبراس" };

export default async function OmrSheetPage({
  params,
  searchParams,
}: {
  params: Promise<{ gbId: string }>;
  searchParams: Promise<{ fill?: string }>;
}) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");
  const { gbId } = await params;
  const fillParam = (await searchParams).fill;
  const repo = await getRepository();
  const gb = await repo.getGradebook(user.id, gbId).catch(() => null);
  if (!gb) redirect("/gradebook");
  const content = normalizeGradebookContent((gb.content as Record<string, unknown>) ?? {});
  const draft = content.omr?.draft;
  if (!draft) redirect(`/omr/${gbId}`);
  const students = content.students;
  if (students.length === 0) redirect(`/omr/${gbId}`);

  const spec: OmrSheetSpec = { questions: draft.questions, students: students.length, ...DEFAULT_SHEET };
  const bubbles = bubbleGrid(spec);
  const fillKey = fillParam ? fillParam.split(",") : null;

  /* مقاسات الطباعة: إطار الفقاعات 240mm ارتفاعًا داخل A4 عمودية */
  const FRAME_TOP = 32; /* mm بعد الترويسة */
  const FRAME_H = 240;
  const FRAME_W = 190;
  const SQUARE = 6;
  const mm = (v: number) => `${v}mm`;

  return (
    <div dir="rtl" className="min-h-screen bg-white" style={{ fontFamily: "Cairo, 'Noto Naskh Arabic', sans-serif" }}>
      <style>{`@page { size: A4 portrait; margin: 8mm; } @media print { .no-print { display: none !important; } }`}</style>
      <div className="no-print mx-auto max-w-[820px] p-3 text-center text-[11px] font-bold text-ink-600">
        ورقة التصحيح بالضوء — اطبعها بلا تحجيم («Fit to page: off»)، ولا تطوِها بعد التعبئة؛ صوّرها وأعد الصورة لقارئ الأوراق.
      </div>
      <div className="mx-auto" style={{ width: mm(210), padding: 0 }}>
        {/* الترويسة */}
        <div style={{ height: mm(FRAME_TOP - 6), padding: "2mm 4mm 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10pt", fontWeight: 900 }}>
            <span>ورقة تصحيح بالضوء — {draft.title}</span>
            <span style={{ fontWeight: 700, fontSize: "8.5pt" }}>
              {gb.className} · {draft.questions} أسئلة · {students.length} تلميذًا
            </span>
          </div>
          <div style={{ fontSize: "8pt", fontWeight: 700, color: "#333", marginTop: "1mm" }}>
            لكل سؤال أربع فقاعات بترتيب أ ← ب ← ج ← د من اليمين إلى اليسار. سوّد فقاعة واحدة بالقلم لكل سؤال.
            المربعات السوداء الأربعة علامات تسجيل للقارئ — لا تُسوّد ولا تُمحَ.
          </div>
        </div>

        {/* إطار الفقاعات */}
        <div style={{ position: "relative", width: mm(FRAME_W), height: mm(FRAME_H), margin: "0 auto" }}>
          {/* مربعات التسجيل: مراكزها = زوايا الإطار تمامًا */}
          {[
            { right: -SQUARE / 2, top: -SQUARE / 2 },
            { left: -SQUARE / 2, top: -SQUARE / 2 },
            { left: -SQUARE / 2, bottom: -SQUARE / 2 },
            { right: -SQUARE / 2, bottom: -SQUARE / 2 },
          ].map((pos, i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                width: mm(SQUARE),
                height: mm(SQUARE),
                background: "#000",
                ...pos,
              } as React.CSSProperties}
            />
          ))}

          {/* أرقام الأسئلة فوق الإطار بمراكز أعمدتها الحقيقية */}
          {Array.from({ length: draft.questions }, (_, q) => {
            const cx = bubbleColumnCenter(spec, q);
            return (
              <div
                key={q}
                style={{
                  position: "absolute",
                  top: mm(-5),
                  right: mm((1 - cx) * FRAME_W - 3),
                  width: mm(6),
                  textAlign: "center",
                  fontSize: "8pt",
                  fontWeight: 900,
                }}
              >
                {q + 1}
              </div>
            );
          })}

          {/* أسماء التلاميذ في منطقتها */}
          {students.map((st, sIdx) => {
            const r = nameZoneRect(spec, sIdx);
            return (
              <div
                key={st.id}
                style={{
                  position: "absolute",
                  top: mm(r.y * FRAME_H),
                  right: mm(r.x * FRAME_W),
                  width: mm(r.w * FRAME_W),
                  height: mm(r.h * FRAME_H),
                  display: "flex",
                  alignItems: "center",
                  gap: "1mm",
                  fontSize: "7.5pt",
                  fontWeight: 700,
                  overflow: "hidden",
                  padding: "0 1mm",
                }}
              >
                <span style={{ fontWeight: 900 }}>{sIdx + 1}.</span>
                <span>{st.name}</span>
              </div>
            );
          })}

          {/* أقراص المعايرة الثلاثة: مواضع معروفة تمامًا تبني بها القارئ
              تحويلًا أفينيًا دقيقًا (دوران+مقياس+إزاحة) بمراكز تحت البكسل */}
          {[
            { x: 0.02, y: 0.5 },
            { x: 0.5, y: 0.015 },
            { x: 0.5, y: 0.985 },
          ].map((f, i) => (
            <div
              key={i}
              data-omr-fiducial
              style={{
                position: "absolute",
                top: mm(f.y * FRAME_H - 2.5),
                right: mm((1 - f.x) * FRAME_W - 2.5),
                width: mm(5),
                height: mm(5),
                background: "#000",
                borderRadius: "50%",
              }}
            />
          ))}

          {/* الفقاعات */}
          {bubbles.map((b, i) => {
            const filled = fillKey ? fillKey[b.question] === LETTERS[b.choice] : false;
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  top: mm(b.y * FRAME_H - 1.8),
                  right: mm((1 - b.x) * FRAME_W - 1.8),
                  width: mm(3.6),
                  height: mm(3.6),
                  border: "0.3mm solid #000",
                  borderRadius: "50%",
                  background: filled ? "#000" : "transparent",
                }}
              />
            );
          })}
        </div>

        <div style={{ fontSize: "7.5pt", fontWeight: 700, color: "#444", textAlign: "center", marginTop: "3mm" }}>
          نبراس — قارئ الأوراق بالضوء · تُقرأ بصريًا ولا تُدخل يدويًا · {new Date().toLocaleDateString("ar-DZ-u-nu-latn")}
        </div>
      </div>
    </div>
  );
}

const LETTERS = ["أ", "ب", "ج", "د"];

/** مركز عمود سؤال (نسبي) — مطابق لما تحسبه bubbleGrid */
function bubbleColumnCenter(spec: OmrSheetSpec, q: number): number {
  const usableW = 1 - spec.marginX * 2 - spec.nameZone;
  const colW = usableW / spec.questions;
  return spec.marginX + usableW - colW * (q + 0.5);
}
