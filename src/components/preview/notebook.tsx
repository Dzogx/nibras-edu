"use client";

/* ═══ الشخصية أ: «الدفتر» — دفء ورقي، رحابة، ثقة ═══
   قاعدة: كريمي دافئ + بطاقات بيضاء بظلال ناعمة + زوايا كبيرة جدًا
   + زمري واحد هادئ + ذهبي للشعلة فقط + مساحات تنفس واسعة */

import { MOCK, PreviewShell } from "./kit";

export function NotebookPreview() {
  const card: React.CSSProperties = {
    background: "#fff",
    borderRadius: 24,
    padding: "22px 24px",
    boxShadow: "0 1px 2px rgba(120,53,15,.05), 0 8px 24px rgba(120,53,15,.07)",
    border: "none",
    marginBottom: 16,
  };
  const btnPrimary: React.CSSProperties = {
    background: "linear-gradient(135deg,#1f7060,#174a41)",
    color: "#fff",
    borderRadius: 18,
    padding: "16px 24px",
    fontSize: 15.5,
    fontWeight: 800,
    border: "none",
    width: "100%",
    boxShadow: "0 8px 20px rgba(26,92,79,.25)",
  };

  return (
    <PreviewShell name="الدفتر" bg="#FAF6EE">
      {/* الترحيب */}
      <div style={{ ...card, background: "linear-gradient(160deg,#fff,#FDF9F0)", textAlign: "center", padding: "32px 24px" }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "#ab831a", letterSpacing: ".3px" }}>
          {MOCK.dateLine.split(" · ")[0]} · {MOCK.dateLine.split(" · ")[1]}
        </div>
        <h1
          style={{
            fontSize: 30,
            fontWeight: 900,
            color: "#133e37",
            margin: "10px 0 4px",
            fontFamily: "var(--font-cairo), system-ui",
            lineHeight: 1.5,
          }}
        >
          السلام عليكم
        </h1>
        <p style={{ fontSize: 17, fontWeight: 700, color: "#1a5c4f", margin: 0 }}>أستاذ الهاشمي 🌿</p>
        <div style={{ height: 2, width: 72, margin: "14px auto 0", background: "linear-gradient(90deg,transparent,#c9a227,transparent)" }} />
      </div>

      {/* الحصة القادمة */}
      <div style={card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <span style={{ fontSize: 12.5, fontWeight: 800, color: "#b45309", background: "#faf3dd", borderRadius: 10, padding: "5px 12px" }}>
            {MOCK.session.label}
          </span>
          <span style={{ fontSize: 13, fontWeight: 800, color: "#5b7570" }} dir="ltr">{MOCK.session.time}</span>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
          <span style={{ fontSize: 23, fontWeight: 900, color: "#0e211d", fontFamily: "var(--font-cairo)" }}>{MOCK.session.subject}</span>
          <span style={{ fontSize: 14, fontWeight: 700, color: "#5b7570" }}>{MOCK.session.section}</span>
          <span style={{ fontSize: 12, fontWeight: 800, color: "#1a5c4f" }}>{MOCK.session.level}</span>
        </div>
        <button style={{ ...btnPrimary, marginTop: 16 }}>✨ {MOCK.session.cta}</button>
      </div>

      {/* الإجراءات */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 16 }}>
        {MOCK.actions.map((a) => (
          <div key={a.label} style={{ ...card, margin: 0, textAlign: "center", padding: "18px 10px" }}>
            <div style={{ fontSize: 26, marginBottom: 8 }}>{a.icon}</div>
            <div style={{ fontSize: 12.5, fontWeight: 800, color: "#0e211d" }}>{a.label}</div>
          </div>
        ))}
      </div>

      {/* آخر الأعمال */}
      <div style={{ ...card }}>
        <div style={{ fontSize: 15, fontWeight: 900, color: "#0e211d", marginBottom: 14, fontFamily: "var(--font-cairo)" }}>
          آخر أعمالك
        </div>
        {MOCK.recent.map((r) => (
          <div key={r.title} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderTop: "1.5px solid #F3EDE0" }}>
            <div style={{ width: 40, height: 40, borderRadius: 14, background: "#eff6f3", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>
              📄
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 800, color: "#0e211d", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.title}</div>
              <div style={{ fontSize: 11.5, fontWeight: 600, color: "#8a9a94", marginTop: 2 }}>{r.meta}</div>
            </div>
            <span style={{ fontSize: 11, fontWeight: 800, color: r.badge === "معتمدة" ? "#174a41" : "#b45309", background: r.badge === "معتمدة" ? "#e7f4f1" : "#faf3dd", borderRadius: 8, padding: "4px 10px" }}>
              {r.badge}
            </span>
          </div>
        ))}
      </div>

      {/* الحصة */}
      <div style={{ ...card, padding: "18px 24px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 800, marginBottom: 10 }}>
          <span style={{ color: "#5b7570" }}>{MOCK.quota.label}</span>
          <span style={{ color: "#1a5c4f" }}>{MOCK.quota.remaining} متبقية من {MOCK.quota.total}</span>
        </div>
        <div style={{ height: 8, background: "#F0E9DA", borderRadius: 99, overflow: "hidden" }}>
          <div style={{ width: "95%", height: "100%", background: "linear-gradient(90deg,#338b78,#1a5c4f)", borderRadius: 99 }} />
        </div>
      </div>

      <p style={{ textAlign: "center", fontSize: 12, color: "#a39a86", marginTop: 24, fontWeight: 600 }}>
        الدفتر: دفء الورق، رحابة التنفس، وثقة اللون الواحد
      </p>
    </PreviewShell>
  );
}
