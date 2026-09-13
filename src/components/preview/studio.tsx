"use client";

/* ═══ الشخصية ب: «الاستوديو» — ليل مركّز، فخم، شعلة تقود ═══
   قاعدة: أخضر ليلي عميق + أسطح داكنة بحدود شعرية + توهج
   + الشعلة الرسمية حية + أرقام لامعة + إحساس أداة احترافية عالمية */

import { MOCK, PreviewShell } from "./kit";

export function StudioPreview() {
  const card: React.CSSProperties = {
    background: "linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.02))",
    borderRadius: 18,
    padding: "20px 22px",
    border: "1px solid rgba(233,210,138,.14)",
    marginBottom: 14,
    boxShadow: "0 0 0 1px rgba(0,0,0,.2), 0 18px 40px rgba(0,0,0,.35)",
  };
  const glowBtn: React.CSSProperties = {
    background: "linear-gradient(135deg,#e9d28a,#c9a227)",
    color: "#07231e",
    borderRadius: 14,
    padding: "15px 24px",
    fontSize: 15,
    fontWeight: 900,
    border: "none",
    width: "100%",
    boxShadow: "0 0 28px rgba(201,162,39,.35)",
  };

  return (
    <PreviewShell name="الاستوديو" bg="radial-gradient(120% 90% at 50% 0%, #123530 0%, #081d19 55%, #050f0d 100%)">
      {/* الترحيب مع الشعلة الرسمية */}
      <div style={{ ...card, textAlign: "center", padding: "28px 22px", position: "relative", overflow: "hidden" }}>
        <div
          style={{
            position: "absolute",
            top: -70,
            left: "50%",
            transform: "translateX(-50%)",
            width: 220,
            height: 220,
            borderRadius: "50%",
            background: "radial-gradient(circle,rgba(251,191,36,.18),transparent 70%)",
          }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/maqam-art.png" alt="" width={72} height={139} style={{ margin: "0 auto", display: "block", filter: "drop-shadow(0 6px 18px rgba(251,191,36,.25))" }} />
        <div style={{ fontSize: 12.5, fontWeight: 700, color: "#c9a227", marginTop: 10, letterSpacing: ".4px" }}>
          {MOCK.dateLine.split(" · ")[0]} · {MOCK.dateLine.split(" · ")[1]}
        </div>
        <h1 style={{ fontSize: 28, fontWeight: 900, color: "#f5f2ea", margin: "8px 0 2px", fontFamily: "var(--font-cairo)", lineHeight: 1.5 }}>
          السلام عليكم، أستاذ الهاشمي
        </h1>
        <p style={{ fontSize: 13.5, fontWeight: 600, color: "#7fa89e", margin: 0 }}>{MOCK.dateLine.split(" · ")[2]}</p>
      </div>

      {/* الحصة القادمة */}
      <div style={card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <span style={{ fontSize: 11.5, fontWeight: 800, color: "#e9d28a", letterSpacing: "1px", textTransform: "uppercase" }}>
            ● {MOCK.session.label}
          </span>
          <span style={{ fontSize: 13, fontWeight: 800, color: "#c9d8d2", fontVariantNumeric: "tabular-nums" }} dir="ltr">{MOCK.session.time}</span>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
          <span style={{ fontSize: 24, fontWeight: 900, color: "#f5f2ea", fontFamily: "var(--font-cairo)" }}>{MOCK.session.subject}</span>
          <span style={{ fontSize: 14, fontWeight: 700, color: "#7fa89e" }}>{MOCK.session.section}</span>
          <span style={{ fontSize: 11.5, fontWeight: 800, color: "#338b78", background: "rgba(51,139,120,.15)", borderRadius: 7, padding: "3px 10px" }}>{MOCK.session.level}</span>
        </div>
        <button style={{ ...glowBtn, marginTop: 16 }}>✨ {MOCK.session.cta}</button>
      </div>

      {/* الإجراءات */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 14 }}>
        {MOCK.actions.map((a) => (
          <div key={a.label} style={{ ...card, margin: 0, textAlign: "center", padding: "16px 8px", borderRadius: 16 }}>
            <div style={{ fontSize: 24, marginBottom: 7 }}>{a.icon}</div>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#e8f0ed" }}>{a.label}</div>
          </div>
        ))}
      </div>

      {/* آخر الأعمال */}
      <div style={card}>
        <div style={{ fontSize: 13, fontWeight: 900, color: "#e9d28a", letterSpacing: ".8px", marginBottom: 12, fontFamily: "var(--font-cairo)" }}>
          آخر الأعمال
        </div>
        {MOCK.recent.map((r) => (
          <div key={r.title} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderTop: "1px solid rgba(255,255,255,.06)" }}>
            <div style={{ width: 38, height: 38, borderRadius: 12, background: "rgba(51,139,120,.12)", border: "1px solid rgba(51,139,120,.25)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17 }}>
              📄
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#e8f0ed", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.title}</div>
              <div style={{ fontSize: 11, fontWeight: 600, color: "#6b8f85", marginTop: 2 }}>{r.meta}</div>
            </div>
            <span style={{ fontSize: 10.5, fontWeight: 800, color: r.badge === "معتمدة" ? "#5eead4" : "#fbbf24", background: r.badge === "معتمدة" ? "rgba(94,234,212,.1)" : "rgba(251,191,36,.1)", border: `1px solid ${r.badge === "معتمدة" ? "rgba(94,234,212,.25)" : "rgba(251,191,36,.25)"}`, borderRadius: 7, padding: "3px 9px" }}>
              {r.badge}
            </span>
          </div>
        ))}
      </div>

      {/* الحصة */}
      <div style={{ ...card, padding: "16px 22px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 800, marginBottom: 10 }}>
          <span style={{ color: "#7fa89e" }}>{MOCK.quota.label}</span>
          <span style={{ color: "#e9d28a", fontVariantNumeric: "tabular-nums" }}>{MOCK.quota.remaining}/{MOCK.quota.total}</span>
        </div>
        <div style={{ height: 6, background: "rgba(255,255,255,.08)", borderRadius: 99, overflow: "hidden" }}>
          <div style={{ width: "95%", height: "100%", background: "linear-gradient(90deg,#c9a227,#fbbf24)", borderRadius: 99, boxShadow: "0 0 12px rgba(201,162,39,.5)" }} />
        </div>
      </div>

      <p style={{ textAlign: "center", fontSize: 12, color: "#52706a", marginTop: 22, fontWeight: 600 }}>
        الاستوديو: تركيز الليل، فخامة التوهج، وأداة تشبه العالمية
      </p>
    </PreviewShell>
  );
}
