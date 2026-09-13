"use client";

import * as React from "react";

/* ============================================================
 * الفن الرسمي الحي — مقام الشهيد كما في الشعار المعتمد حرفيًا
 * الفن مستخرج آليًا من صورة الشعار الرسمية (لا رسم يدوي):
 *   - المقام: maqam-art.png (الفن الضيق كاملًا)
 *   - الشعلة: maqam-flame-real.png فوق موضعها الدقيق، تنبض
 * النسب المستخرجة من الأصل: عرض الشعلة 132/304، أساسها y=232/587
 * ============================================================ */

export function MaqamArt({
  height = 320,
  className,
  glow = true,
  animateFlame = true,
}: {
  height?: number;
  className?: string;
  glow?: boolean;
  animateFlame?: boolean;
}) {
  /* أبعاد الفن: 304×587 — والشعلة داخله: x 85-216, y 8-232 */
  const w = Math.round((height * 304) / 587);
  const flameW = Math.round((height * 132) / 587);
  const flameX = Math.round((height * 85) / 587);
  const flameY = 0; /* الشعلة تبدأ من أعلى الفن */
  const flameH = Math.round((height * 225) / 587);

  return (
    <div className={`relative ${className ?? ""}`} style={{ width: w, height }}>
      {glow ? (
        <span
          className="maqam-glow pointer-events-none absolute rounded-full"
          aria-hidden
          style={{
            width: height * 0.55,
            height: height * 0.55,
            top: -height * 0.13,
            left: (w - height * 0.55) / 2,
            background:
              "radial-gradient(circle, rgba(251,191,36,.42) 0%, rgba(251,191,36,.15) 45%, transparent 70%)",
          }}
        />
      ) : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/maqam-art.png"
        alt="مقام الشهيد — الشعار الرسمي لنبراس"
        width={w}
        height={height}
        className="relative select-none"
        draggable={false}
      />
      {animateFlame ? (
        /* الشعلة الرسمية فوق موضعها — تنبض بالحياة */
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/brand/maqam-flame-real.png"
          alt=""
          aria-hidden
          width={flameW}
          height={flameH}
          className="flame-real absolute select-none"
          draggable={false}
          style={{ left: flameX, top: flameY, transformOrigin: `50% ${flameH * 0.92}px` }}
        />
      ) : null}
    </div>
  );
}
