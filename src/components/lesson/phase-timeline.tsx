/* ============================================================
 * ساعة الحصة — شريط زمني بصري للمراحل (SVG، بلا ذكاء)
 * ------------------------------------------------------------
 * الأستاذ يعيش بالزمن: شريط واحد يُريه أين هو من حصته:
 * انطلاق ← بناء ← تقويم، بعرض نسبي لكل مرحلة ودقائقها.
 * يُستعمل في المذكرة اليومية وعلى شاشة السبورة.
 * ============================================================ */

export function PhaseTimeline({
  phases,
  height = 34,
}: {
  phases: { title: string; durationMin?: number }[];
  height?: number;
}) {
  const list = phases.filter((p) => (p.durationMin ?? 0) > 0);
  const total = list.reduce((a, p) => a + (p.durationMin ?? 0), 0);
  if (!list.length || !total) return null;
  const shades = ["#0f766e", "#155e75", "#9f1239", "#8a6915", "#3730a3"];
  let x = 0;
  return (
    <svg
      viewBox={`0 0 ${total} ${height}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={`شريط زمن الحصة: ${list.map((p) => `${p.title} ${p.durationMin} د`).join("، ")}`}
      style={{ width: "100%", height, display: "block", borderRadius: 6, overflow: "hidden" }}
    >
      {list.map((p, i) => {
        const w = p.durationMin ?? 0;
        const seg = (
          <g key={i}>
            <rect x={x} y={0} width={w} height={height} fill={shades[i % shades.length]} opacity={0.92} />
            <text
              x={x + w / 2}
              y={height / 2 - 2}
              textAnchor="middle"
              fontSize={height * 0.32}
              fill="#fff"
              fontWeight={800}
              style={{ fontFamily: "inherit" }}
            >
              {p.title}
            </text>
            <text x={x + w / 2} y={height * 0.82} textAnchor="middle" fontSize={height * 0.26} fill="#ffffffcc" fontWeight={600}>
              {w} د
            </text>
          </g>
        );
        x += w;
        return seg;
      })}
    </svg>
  );
}
