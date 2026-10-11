/* ============================================================
 * بطاقة الخروج — ثلاث دقائق قبل الجرس (بلا ذكاء)
 * ------------------------------------------------------------
 * قسيمة نصف صفحة تُطبع مرتين في الورقة: ماذا تعلمت؟ ماذا لبس
 * عليك؟ سؤال لزميلك. تغذي صوت القسم بعدها مباشرة.
 * ============================================================ */
import type { LessonMeta } from "@/schemas/lesson";

const MONO = "#111827";

export function ExitTicket({ meta }: { meta: LessonMeta }) {
  const ticket = (n: number) => (
    <div
      key={n}
      dir="rtl"
      style={{
        border: "0.5mm dashed #6b7280",
        borderRadius: "3mm",
        padding: "4mm",
        color: MONO,
        fontSize: "10pt",
        lineHeight: 1.6,
        breakInside: "avoid",
      }}
    >
      <p style={{ margin: 0, fontWeight: 900, fontSize: "11pt" }}>
        🎟 بطاقة الخروج ({n}) — درس: {String(meta.title ?? "")} · قسم{" "}
        {String((meta.placement as Record<string, unknown> | undefined)?.section ?? "……")}
      </p>
      <p style={{ margin: "1mm 0 0", fontSize: "9pt", color: "#6b7280" }}>الاسم: ……………………………… · قبل الجرس بثلاث دقائق</p>
      <p style={{ margin: "2mm 0 0" }}>
        1) شيء واحد تعلمته اليوم: <span style={{ borderBottom: `0.3mm dotted ${MONO}`, display: "inline-block", width: "90mm" }}> </span>
      </p>
      <p style={{ margin: "2mm 0 0" }}>
        2) شيء لبس عليّ ولم أفهمه بعد: <span style={{ borderBottom: `0.3mm dotted ${MONO}`, display: "inline-block", width: "80mm" }}> </span>
      </p>
      <p style={{ margin: "2mm 0 0" }}>
        3) سؤال أطرحه على زميلي: <span style={{ borderBottom: `0.3mm dotted ${MONO}`, display: "inline-block", width: "85mm" }}> </span>
      </p>
      <p style={{ margin: "2mm 0 0", fontSize: "8.5pt", color: "#6b7280" }}>
        ✂️ تُقص وتُسلّم عند الباب — إجابات «لبس عليّ» هي بذرة حصة الغد وصوت القسم.
      </p>
    </div>
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6mm" }}>
      {ticket(1)}
      {ticket(2)}
    </div>
  );
}
