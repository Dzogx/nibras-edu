"use client";

/* ═══ الشخصية ج: «الورشة» — نظام صافٍ، هدوء، انضباط ═══
   قاعدة: رمادي فاتح محايد + أبيض ناصع بحدود دقيقة 1px
   + زاوية موحدة + زمري واحد بلا توهج + مسافات محسوبة — منطق Notion/Stripe */

import { MOCK, PreviewShell } from "./kit";

export function WorkshopPreview() {
  const card: React.CSSProperties = {
    background: "#fff",
    borderRadius: 12,
    padding: "18px 20px",
    border: "1px solid #E4E9E7",
    marginBottom: 12,
    boxShadow: "none",
  };
  const btn: React.CSSProperties = {
    background: "#133e37",
    color: "#fff",
    borderRadius: 10,
    padding: "13px 22px",
    fontSize: 14.5,
    fontWeight: 700,
    border: "none",
    width: "100%",
  };

  return (
    <PreviewShell name="الورشة" bg="#F6F8F7">
      {/* الترحيب */}
      <div style={{ ...card, borderBottom: "3px solid #133e37", borderRadius: "12px 12px 4px 4px" }}>
        <div style={{ fontSize: 12.5, fontWeight: 700, color: "#5f6f6a", fontFamily: "var(--font-tajawal)" }}>
          {MOCK.dateLine}
        </div>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: "#0f1f1c", margin: "8px 0 0", fontFamily: "var(--font-cairo)", lineHeight: 1.45 }}>
          السلام عليكم، أستاذ الهاشمي
        </h1>
      </div>

      {/* الحصة القادمة */}
      <div style={card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, paddingBottom: 12, borderBottom: "1px solid #EEF2F0" }}>
          <span style={{ fontSize: 12, fontWeight: 800, color: "#133e37", letterSpacing: ".2px" }}>
            {MOCK.session.label}
          </span>
          <span style={{ fontSize: 13, fontWeight: 700, color: "#3d4d48", fontVariantNumeric: "tabular-nums" }} dir="ltr">{MOCK.session.time}</span>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
          <span style={{ fontSize: 21, fontWeight: 800, color: "#0f1f1c", fontFamily: "var(--font-cairo)" }}>{MOCK.session.subject}</span>
          <span style={{ fontSize: 13.5, fontWeight: 600, color: "#5f6f6a" }}>{MOCK.session.section}</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: "#133e37", background: "#EDF4F2", borderRadius: 6, padding: "3px 9px" }}>{MOCK.session.level}</span>
        </div>
        <button style={{ ...btn, marginTop: 14 }}>تحضير الحصة ←</button>
      </div>

      {/* الإجراءات */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 12 }}>
        {MOCK.actions.map((a) => (
          <div key={a.label} style={{ ...card, margin: 0, textAlign: "center", padding: "15px 8px", cursor: "pointer" }}>
            <div style={{ fontSize: 22, marginBottom: 6 }}>{a.icon}</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#0f1f1c" }}>{a.label}</div>
          </div>
        ))}
      </div>

      {/* آخر الأعمال */}
      <div style={card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: "#0f1f1c", fontFamily: "var(--font-cairo)" }}>آخر أعمالك</div>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#133e37" }}>الكل ←</div>
        </div>
        {MOCK.recent.map((r) => (
          <div key={r.title} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderTop: "1px solid #EEF2F0" }}>
            <div style={{ width: 36, height: 36, borderRadius: 9, background: "#F2F6F5", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>
              📄
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#0f1f1c", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.title}</div>
              <div style={{ fontSize: 11.5, fontWeight: 500, color: "#7c8c87", marginTop: 2 }}>{r.meta}</div>
            </div>
            <span style={{ fontSize: 11, fontWeight: 700, color: r.badge === "معتمدة" ? "#133e37" : "#8a6d1f", background: r.badge === "معتمدة" ? "#EDF4F2" : "#FAF5E4", borderRadius: 6, padding: "3px 9px" }}>
              {r.badge}
            </span>
          </div>
        ))}
      </div>

      {/* الحصة */}
      <div style={{ ...card, padding: "16px 20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 700, marginBottom: 10 }}>
          <span style={{ color: "#5f6f6a" }}>{MOCK.quota.label}</span>
          <span style={{ color: "#133e37", fontVariantNumeric: "tabular-nums" }}>{MOCK.quota.remaining}/{MOCK.quota.total}</span>
        </div>
        <div style={{ height: 6, background: "#E9EFED", borderRadius: 99, overflow: "hidden" }}>
          <div style={{ width: "95%", height: "100%", background: "#133e37", borderRadius: 99 }} />
        </div>
      </div>

      <p style={{ textAlign: "center", fontSize: 12, color: "#93a39e", marginTop: 20, fontWeight: 600 }}>
        الورشة: هدوء النظام، نقاء الشبكة، وانضباط المسافة الواحدة
      </p>
    </PreviewShell>
  );
}
