import Link from "next/link";

export default function PreviewIndex() {
  const cards = [
    { href: "/preview/a", name: "أ · الدفتر", desc: "دفء الورق ورحابة التنفس — كريمي ناعم، ظلال وديعة، ولون واحد هادئ" },
    { href: "/preview/b", name: "ب · الاستوديو", desc: "ليل مركّز وفخامة توهج — الشعلة الرسمية تقود، وأداة بروح عالمية" },
    { href: "/preview/c", name: "ج · الورشة", desc: "نظام صافٍ وهدوء انضباطي — أبيض بحدود دقيقة، منطق عالمي رصين" },
  ];
  return (
    <div dir="rtl" style={{ background: "#07231e", minHeight: "100vh", padding: "40px 20px", fontFamily: "var(--font-tajawal), system-ui" }}>
      <div style={{ maxWidth: 460, margin: "0 auto" }}>
        <h1 style={{ color: "#f5f2ea", fontSize: 26, fontWeight: 900, textAlign: "center", fontFamily: "var(--font-cairo)" }}>
          ثلاث شخصيات لنبراس
        </h1>
        <p style={{ color: "#7fa89e", textAlign: "center", fontSize: 13.5, marginTop: 8, lineHeight: 1.8 }}>
          نفس المحتوى، بثلاث أرواح مختلفة. افتح كل واحدة، عش معها دقيقة،
          <br />ثم اختر التي تريح قلبك — سنلبسها المنصة كلها.
        </p>
        <div style={{ marginTop: 28, display: "grid", gap: 14 }}>
          {cards.map((c) => (
            <Link
              key={c.href}
              href={c.href}
              style={{
                display: "block",
                background: "rgba(255,255,255,.04)",
                border: "1px solid rgba(233,210,138,.18)",
                borderRadius: 18,
                padding: "20px 22px",
                textDecoration: "none",
              }}
            >
              <div style={{ color: "#e9d28a", fontSize: 19, fontWeight: 900, fontFamily: "var(--font-cairo)" }}>{c.name}</div>
              <div style={{ color: "#a7c0b8", fontSize: 13, marginTop: 6, lineHeight: 1.7 }}>{c.desc}</div>
              <div style={{ color: "#5eead4", fontSize: 13, fontWeight: 800, marginTop: 10 }}>افتح المعاينة ←</div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
