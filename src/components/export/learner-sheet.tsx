/* ============================================================
 * ورقة المتعلم — وثيقة قسم مولّدة حتميًا من المذكرة (بلا ذكاء)
 * ------------------------------------------------------------
 * صفحة A4 عمودية للطالب: الوضعية بصيغة مخاطبة، التعليمات مرقمة،
 * مساحة إنجاز مسطرة، «أقيّم نفسي» بصيغة المتكلم من أهداف الدرس،
 * وشريط واجب منزلي مثقوب للتوقيع. أحادي اللون للطباعة.
 * ============================================================ */
import type { LessonPlanContent, LessonMeta } from "@/schemas/lesson";

const MONO = "#111827";
const SOFT = "#6b7280";

function firstPerson(text: string): string {
  const t = text.trim();
  const m = t.match(/^(ي|ن|ت)(.+)$/);
  if (m) return `أ${m[2]}`;
  return t;
}

type Src = {
  dailyMemo?: { entrySituation?: unknown; instructions?: { text?: string; knowledge?: string }[] };
  segmentLaunchSituation?: unknown;
  homework?: unknown;
};

export function LearnerSheet({
  content,
  meta,
  school,
}: {
  content: LessonPlanContent;
  meta: LessonMeta;
  school?: string;
}) {
  const src = content as Src;
  const situation =
    String(src.dailyMemo?.entrySituation ?? "") ||
    String(src.segmentLaunchSituation ?? "") ||
    String(meta.title ?? "");
  const instructions: { text?: string; knowledge?: string }[] = src.dailyMemo?.instructions ?? [];
  const objectives = [
    ...((content.objectives?.cognitive ?? []) as { text: string }[]),
    ...((content.objectives?.skill ?? []) as { text: string }[]),
  ].slice(0, 4);
  const homework = String(src.homework ?? "");
  const placement = meta.placement as Record<string, unknown> | undefined;

  const box: React.CSSProperties = { border: `0.4mm solid ${MONO}`, borderRadius: "2mm", padding: "3mm 4mm" };
  const label: React.CSSProperties = { fontSize: "8.5pt", fontWeight: 900, color: MONO };

  return (
    <div dir="rtl" style={{ color: MONO, fontSize: "10.5pt", lineHeight: 1.6, fontFamily: "inherit" }}>
      {/* ترويسة */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "4mm" }}>
        <div>
          <p style={{ margin: 0, fontSize: "9pt", color: SOFT }}>{school || "الجمهورية الجزائرية الديمقراطية الشعبية"}</p>
          <p style={{ margin: 0, fontSize: "12pt", fontWeight: 900 }}>ورقة المتعلم — {String(meta.subject ?? "")}</p>
          <p style={{ margin: 0, fontSize: "9.5pt" }}>
            {String(meta.level ?? "")} · {String(meta.unit ?? "")} · درسنا: <b>{String(meta.title ?? "")}</b>
          </p>
        </div>
        <div style={{ textAlign: "left", fontSize: "9pt", color: SOFT }}>
          <p style={{ margin: 0 }}>الاسم: ……………………………</p>
          <p style={{ margin: 0 }}>القسم: {String(placement?.section ?? "……")} · التاريخ: ……/……/……</p>
        </div>
      </div>

      {/* الوضعية */}
      <div style={{ ...box, marginTop: "3mm", background: "#f9fafb" }}>
        <p style={{ ...label, margin: "0 0 1mm" }}>🧩 وضعية اليوم</p>
        <p style={{ margin: 0, fontSize: "10.5pt" }}>{situation}</p>
      </div>

      {/* التعليمات */}
      {instructions.length > 0 && (
        <div style={{ ...box, marginTop: "3mm" }}>
          <p style={{ ...label, margin: "0 0 1mm" }}>🎯 مهامك — أنجزها بالترتيب</p>
          <ol style={{ margin: 0, paddingInlineStart: "5mm", fontSize: "10pt" }}>
            {instructions.slice(0, 4).map((ins, i) => (
              <li key={i} style={{ marginBottom: "1mm" }}>
                {String(ins.text ?? "")}
                {ins.knowledge ? <span style={{ color: SOFT, fontSize: "8.5pt" }}> (سند: {String(ins.knowledge).slice(0, 60)})</span> : null}
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* مساحة الإنجاز المسطرة */}
      <div style={{ ...box, marginTop: "3mm" }}>
        <p style={{ ...label, margin: "0 0 2mm" }}>✍️ مساحة إنجازك</p>
        <div
          style={{
            height: "78mm",
            backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 7.6mm, #d1d5db 7.6mm, #d1d5db 7.8mm)",
          }}
        />
      </div>

      {/* أقيّم نفسي */}
      {objectives.length > 0 && (
        <div style={{ ...box, marginTop: "3mm" }}>
          <p style={{ ...label, margin: "0 0 1mm" }}>🪞 أقيّم نفسي بعد الحصة</p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1mm 4mm", fontSize: "9.5pt" }}>
            {objectives.map((o, i) => (
              <p key={i} style={{ margin: 0 }}>
                ☐ أستطيع أن {firstPerson(o.text)}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* شريط الواجب المثقوب */}
      <div
        style={{
          marginTop: "4mm",
          borderTop: "0.6mm dashed #9ca3af",
          paddingTop: "2mm",
          display: "flex",
          justifyContent: "space-between",
          gap: "4mm",
          fontSize: "9pt",
        }}
      >
        <div style={{ flex: 1 }}>
          <p style={{ ...label, margin: 0 }}>✂️ الواجب المنزلي</p>
          <p style={{ margin: 0 }}>{homework || "أكمل ما بدأته في مساحة الإنجاز، وجهّز سؤالًا واحدًا للحصة القادمة."}</p>
        </div>
        <div style={{ textAlign: "left", color: SOFT }}>
          <p style={{ margin: 0 }}>يُسلَّم في الحصة القادمة</p>
          <p style={{ margin: 0 }}>اطّلع الولي ووقّع: ……………</p>
        </div>
      </div>
    </div>
  );
}
