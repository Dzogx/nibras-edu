/* ============================================================
 * المعاينات الحية — ثلاث شخصيات لنبراس، نفس المحتوى
 * أ: الدفتر (دفء ورقي وثقة) · ب: الاستوديو (ليل مركّز وفخم)
 * ج: الورشة (نظام صافٍ وهادئ)
 * ============================================================ */

/** المحتوى المشترك — نفس البيانات في الشخصيات الثلاث */
export const MOCK = {
  greeting: "السلام عليكم، أستاذ الهاشمي",
  dateLine: "الأحد · 13 سبتمبر 2026 م · 2 ربيع الآخر 1448 هـ",
  session: {
    label: "حصتك القادمة",
    time: "10:00 — 11:00",
    subject: "التاريخ",
    section: "القسم 2/3",
    level: "السنة الثالثة متوسط",
    cta: "حضّر الحصة الآن",
  },
  actions: [
    { icon: "📝", label: "حضّر حصة" },
    { icon: "✨", label: "أنشئ نشاطًا" },
    { icon: "📋", label: "أنشئ تقويمًا" },
  ],
  recent: [
    { title: "مذكرة: دراسة نقدية لرسالة بولينياك", meta: "4AM · التاريخ · قبل ساعتين", badge: "معتمدة" },
    { title: "تقويم تشخيصي: الحضارة الإسلامية", meta: "2AM · التاريخ · أمس", badge: "مسودة" },
  ],
  quota: { label: "حصة التوليد — سبتمبر", remaining: 57, total: 60 },
};

export function PreviewShell({
  name,
  children,
  bg,
  dir,
}: {
  name: string;
  children: React.ReactNode;
  bg: string;
  dir?: string;
}) {
  return (
    <div dir={dir ?? "rtl"} style={{ background: bg, minHeight: "100vh", fontFamily: "var(--font-tajawal), system-ui" }}>
      {/* شريط تعريف المعاينة */}
      <div
        style={{
          position: "sticky",
          top: 0,
          zIndex: 50,
          backdropFilter: "blur(8px)",
          background: "rgba(0,0,0,.55)",
          color: "#fff",
          textAlign: "center",
          padding: "10px 16px",
          fontSize: 13,
          fontWeight: 700,
        }}
      >
        معاينة «{name}» — نبراس · هذا محتوى تجريبي لاختيار الروح
      </div>
      <div style={{ padding: 20, paddingBottom: 60, maxWidth: 520, margin: "0 auto" }}>{children}</div>
    </div>
  );
}
