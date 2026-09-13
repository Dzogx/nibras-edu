"use client";

import * as React from "react";

/* ============================================================
 * مشهد الفجر — اللوحة الفنية الافتتاحية لنبراس
 * ليلٌ جزائري: نجوم تتلألأ، هلال ذوبي، شهاب يعبر كل حين،
 * ومقام الشهيد ظلًّا شامخًا على أفق فجرٍ يتنفس — تعلوه
 * الشعلة الأبدية الحية. هندسة المقام من الشعار الرسمي.
 * ============================================================ */

/* مواضع النجوم — نمط حتمي متوزع (لا عشوائية بين كل تحميل) */
const STARS = Array.from({ length: 26 }, (_, i) => ({
  x: ((i * 137 + 61) % 760) + 20,
  y: ((i * 89 + 31) % 280) + 16,
  r: 0.9 + ((i * 7) % 3) * 0.45,
  tw: 2.6 + ((i * 13) % 21) / 10,
  td: ((i * 17) % 40) / 10,
  gold: i % 4 === 0,
}));

/* هندسة المقام (لوحة 120×240) → مركز المشهد بمقياس 1.55 */
const S = 1.55, OX = 400 - 60 * S, OY = 212;
const P = (x: number, y: number) => `${(OX + x * S).toFixed(1)},${(OY + y * S).toFixed(1)}`;

const flamePath = `M ${P(60,6)} C ${P(67.5,15)} ${P(71.5,25)} ${P(66.5,34.5)} C ${P(63.5,40.5)} ${P(56.5,40.5)} ${P(53.5,34.5)} C ${P(48.5,25)} ${P(52.5,15)} ${P(60,6)} Z`;
const corePath = `M ${P(60,20)} C ${P(63.5,25.5)} ${P(64.5,30)} ${P(62,33.5)} C ${P(60,36)} ${P(57.5,35.5)} ${P(56.5,33)} C ${P(55,29.5)} ${P(57.5,24.5)} ${P(60,20)} Z`;
const collarPath = `M ${P(53,48)} L ${P(67,48)} L ${P(63,59)} L ${P(57,59)} Z`;
const bladeL = `M ${P(56,52)} C ${P(42,100)} ${P(22,165)} ${P(10,238)} L ${P(26,238)} C ${P(34,168)} ${P(46,112)} ${P(62,60)} Z`;
const bladeR = `M ${P(64,52)} C ${P(78,100)} ${P(98,165)} ${P(110,238)} L ${P(94,238)} C ${P(86,168)} ${P(74,112)} ${P(58,60)} Z`;
const bladeC = `M ${P(54,56)} C ${P(51,110)} ${P(52,170)} ${P(47,238)} L ${P(73,238)} C ${P(68,170)} ${P(69,110)} ${P(66,56)} Z`;

export function DawnScene({ className }: { className?: string }) {
  const uid = React.useId();
  return (
    <svg
      viewBox="0 0 800 600"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#041d18" />
          <stop offset="0.45" stopColor="#072923" />
          <stop offset="0.78" stopColor="#0d3d33" />
          <stop offset="1" stopColor="#15483e" />
        </linearGradient>
        <radialGradient id={`dawn-${uid}`} cx="0.5" cy="1" r="0.75">
          <stop offset="0" stopColor="#c9a227" stopOpacity="0.5" />
          <stop offset="0.4" stopColor="#d97706" stopOpacity="0.22" />
          <stop offset="1" stopColor="#c9a227" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`halo-${uid}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fbbf24" stopOpacity="0.5" />
          <stop offset="0.5" stopColor="#f59e0b" stopOpacity="0.16" />
          <stop offset="1" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`fire-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="0.5" stopColor="#fbbf24" />
          <stop offset="1" stopColor="#d97706" />
        </linearGradient>
        <linearGradient id={`trail-${uid}`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" stopOpacity="0" />
          <stop offset="1" stopColor="#fde68a" stopOpacity="0.9" />
        </linearGradient>
      </defs>

      {/* السماء */}
      <rect width="800" height="600" fill={`url(#sky-${uid})`} />

      {/* النجوم */}
      {STARS.map((s, i) => (
        <circle
          key={i}
          cx={s.x}
          cy={s.y}
          r={s.r}
          fill={s.gold ? "#e9d28a" : "#f5f2ea"}
          className="star"
          style={{ ["--tw" as string]: `${s.tw}s`, ["--td" as string]: `${s.td}s` }}
        />
      ))}

      {/* شهاب يعبر كل تسع ثوانٍ */}
      <g className="shooting-star">
        <line x1="690" y1="52" x2="736" y2="26" stroke={`url(#trail-${uid})`} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="690" cy="52" r="1.8" fill="#fffbeb" />
      </g>

      {/* الهلال */}
      <g opacity="0.9" transform="translate(146 104)">
        <circle r="34" fill="#e9d28a" opacity="0.95" />
        <circle r="29" fill="#041d18" cx="13" cy="-7" />
      </g>

      {/* توهج الفجر عند الأفق */}
      <ellipse cx="400" cy="620" rx="430" ry="210" fill={`url(#dawn-${uid})`} className="dawn-glow" />

      {/* الأرض: كنتورات ذهبية على الأفق */}
      <g fill="none" stroke="#c9a227">
        <line x1="0" y1="582" x2="800" y2="582" strokeWidth="1.4" opacity="0.4" />
        <ellipse cx="400" cy="584" rx="330" ry="26" strokeWidth="1.1" opacity="0.22" />
        <ellipse cx="400" cy="586" rx="230" ry="18" strokeWidth="1" opacity="0.16" />
        <ellipse cx="140" cy="586" rx="90" ry="12" strokeWidth="1" opacity="0.14" />
        <ellipse cx="660" cy="586" rx="90" ry="12" strokeWidth="1" opacity="0.14" />
      </g>

      {/* هالة الشعلة — تضيء المشهد كله */}
      <circle cx={OX + 60 * S} cy={OY + 24 * S} r="150" fill={`url(#halo-${uid})`} className="dawn-glow" />

      {/* المقام الشامخ — ظل بضوء حافة ذهبي */}
      <g>
        <path d={bladeL} fill="#06231d" stroke="#c9a227" strokeWidth="1.6" strokeOpacity="0.55" />
        <path d={bladeR} fill="#06231d" stroke="#c9a227" strokeWidth="1.6" strokeOpacity="0.55" />
        <path d={bladeC} fill="#083029" stroke="#e9d28a" strokeWidth="1.4" strokeOpacity="0.65" />
        <path d={collarPath} fill="#0d3d33" stroke="#c9a227" strokeWidth="1.2" strokeOpacity="0.6" />
      </g>

      {/* الشعلة الأبدية — حية فوق المقام */}
      <g className="flame-live" style={{ transformBox: "view-box", transformOrigin: `${OX + 60 * S}px ${OY + 40 * S}px` }}>
        <path d={flamePath} fill={`url(#fire-${uid})`} />
      </g>
      <g className="flame-core" style={{ transformBox: "view-box", transformOrigin: `${OX + 60 * S}px ${OY + 40 * S}px` }}>
        <path d={corePath} fill="#fffbeb" opacity="0.95" />
      </g>
      <ellipse cx={OX + 60 * S} cy={OY + 42 * S} rx={20 * S} ry={4.5 * S} fill="#f59e0b" opacity="0.55" className="flame-ember" />
    </svg>
  );
}
