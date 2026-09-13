"use client";

import * as React from "react";

/* ============================================================
 * مشهد الفجر v2 — بالمقام الرسمي المستخرج آليًا من الشعار
 * (لا رسم يدوي إطلاقًا: الفن صورة الأصل + الشعلة الحقيقية)
 * + نجوم متلألئة + شهب Aceternity (21st.dev) + هلال + فجر
 * ============================================================ */

/* مواضع النجوم — نمط حتمي متوزع */
const STARS = Array.from({ length: 24 }, (_, i) => ({
  x: ((i * 137 + 61) % 780) + 10,
  y: ((i * 89 + 31) % 270) + 14,
  r: 0.9 + ((i * 7) % 3) * 0.45,
  tw: 2.6 + ((i * 13) % 21) / 10,
  td: ((i * 17) % 40) / 10,
  gold: i % 4 === 0,
}));

/* شهب Aceternity — مواضع وتأخيرات متدرجة */
const METEORS = Array.from({ length: 5 }, (_, i) => ({
  left: `${12 + i * 19}%`,
  top: `${6 + (i % 3) * 14}%`,
  delay: `${i * 1.4}s`,
  duration: `${4.2 + (i % 3)}s`,
}));

export function DawnScene({ className }: { className?: string }) {
  const uid = React.useId();
  return (
    <div className={`absolute inset-0 overflow-hidden ${className ?? ""}`} aria-hidden="true">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">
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

        {/* الهلال */}
        <g opacity="0.9" transform="translate(146 104)">
          <circle r="34" fill="#e9d28a" opacity="0.95" />
          <circle r="29" fill="#041d18" cx="13" cy="-7" />
        </g>

        {/* فجر يتنفس عند الأفق */}
        <ellipse cx="400" cy="620" rx="430" ry="210" fill={`url(#dawn-${uid})`} className="dawn-glow" />

        {/* الأرض: كنتورات ذهبية */}
        <g fill="none" stroke="#c9a227">
          <line x1="0" y1="584" x2="800" y2="584" strokeWidth="1.4" opacity="0.4" />
          <ellipse cx="400" cy="586" rx="330" ry="26" strokeWidth="1.1" opacity="0.22" />
          <ellipse cx="400" cy="588" rx="230" ry="18" strokeWidth="1" opacity="0.16" />
          <ellipse cx="140" cy="588" rx="90" ry="12" strokeWidth="1" opacity="0.14" />
          <ellipse cx="660" cy="588" rx="90" ry="12" strokeWidth="1" opacity="0.14" />
        </g>
      </svg>

      {/* الشهب — Aceternity عبر 21st.dev */}
      {METEORS.map((m, i) => (
        <span
          key={i}
          className="meteor"
          style={{ left: m.left, top: m.top, animationDelay: m.delay, animationDuration: m.duration }}
        />
      ))}

      {/* المقام الرسمي — الفن المستخرج من الشعار، حيًّا */}
      <div className="absolute bottom-[3%] left-1/2 -translate-x-1/2">
        <MaqamArtLazy height={460} />
      </div>
    </div>
  );
}

/* المقام مع استيراد ديناميكي بسيط — نفس الملف */
import { MaqamArt } from "./maqam-art";
function MaqamArtLazy({ height }: { height: number }) {
  return <MaqamArt height={height} glow />;
}
