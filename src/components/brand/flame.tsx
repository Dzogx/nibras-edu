"use client";

import * as React from "react";

/* ============================================================
 * الشعلة الأبدية — قلب نبراس النابض
 * شعلة مزدوجة الطبقة من هندسة الشعار الرسمي، تتنفس بنبضين
 * مختلفين (لهب + توهج) فلا تتكرر حركتها أبدًا.
 * ============================================================ */

export function EternalFlame({
  size = 96,
  className,
  glow = true,
}: {
  size?: number;
  className?: string;
  glow?: boolean;
}) {
  const uid = React.useId();
  return (
    <div className={`relative ${className ?? ""}`} style={{ width: size, height: size }}>
      {glow ? (
        <span
          className="flame-glow absolute inset-0 rounded-full"
          aria-hidden
          style={{
            background: `radial-gradient(circle, rgba(251,191,36,.4) 0%, rgba(251,191,36,.14) 45%, transparent 70%)`,
          }}
        />
      ) : null}
      <svg
        viewBox="0 0 120 140"
        width={size}
        height={size}
        className="relative"
        role="img"
        aria-label="الشعلة الأبدية"
      >
        <defs>
          <linearGradient id={`fire-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fde68a" />
            <stop offset="0.5" stopColor="#fbbf24" />
            <stop offset="1" stopColor="#d97706" />
          </linearGradient>
        </defs>
        {/* اللهب الخارجي — يرقص */}
        <g className="flame-live" style={{ transformOrigin: "60px 118px" }}>
          <path
            d="M 60 8
               C 76 30, 86 52, 80 78
               C 76 96, 68 106, 60 106
               C 52 106, 44 96, 40 78
               C 34 52, 44 30, 60 8 Z"
            fill={`url(#fire-${uid})`}
            opacity="0.92"
          />
        </g>
        {/* قلب اللهب — يخفق بإيقاع مختلف */}
        <g className="flame-core" style={{ transformOrigin: "60px 118px" }}>
          <path
            d="M 60 42
               C 68 56, 72 70, 68 88
               C 66 98, 63 102, 60 102
               C 57 102, 54 98, 52 88
               C 48 70, 52 56, 60 42 Z"
            fill="#fffbeb"
            opacity="0.95"
          />
        </g>
        {/* جمرة القاعدة */}
        <ellipse cx="60" cy="118" rx="26" ry="7" fill="#b45309" opacity="0.55" />
        <ellipse cx="60" cy="116" rx="16" ry="4.5" fill="#f59e0b" opacity="0.7" className="flame-ember" />
      </svg>
    </div>
  );
}
