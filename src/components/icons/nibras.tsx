"use client";

/**
 * ═══════════════════════════════════════════════════════════
 * أيقونات نبراس — مجموعة مخصصة لا تشبه أي منصة أخرى
 * التوقيع: نجمة ثمانية خفية في كل أيقونة
 * ═══════════════════════════════════════════════════════════
 */
import * as React from "react";

interface Props extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

const Star8 = ({ cx, cy, r = 2, opacity = 0.3 }: { cx: number; cy: number; r?: number; opacity?: number }) => (
  <g opacity={opacity}>
    <rect x={cx - r * 0.7} y={cy - r * 0.7} width={r * 1.4} height={r * 1.4} fill="currentColor" rx={r * 0.15} />
    <rect x={cx - r * 0.7} y={cy - r * 0.7} width={r * 1.4} height={r * 1.4} fill="currentColor" rx={r * 0.15} transform={`rotate(45 ${cx} ${cy})`} />
  </g>
);

const base = (props: Props) => ({
  width: props.size ?? 24,
  height: props.size ?? 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  ...props,
});

/* ─── التنقل ─── */
export const NibrasToday = (p: Props) => (
  <svg {...base(p)}>
    <path d="M12 3v2M5.6 5.6l1.4 1.4M3 12h2M19 12h2M17 7l1.4-1.4" />
    <path d="M8 14a4 4 0 0 1 8 0" />
    <path d="M3 18h18" /><path d="M7 21h10" />
    <Star8 cx={12} cy={9} r={2} />
  </svg>
);

export const NibrasCreate = (p: Props) => (
  <svg {...base(p)}>
    <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z" fill="currentColor" fillOpacity={0.15} />
    <path d="M19 15l.7 2L21.7 17.7l-2 .7L19 20.4l-.7-2L16.3 17.7l2-.7L19 15z" fill="currentColor" stroke="none" opacity={0.4} />
  </svg>
);

export const NibrasLessons = (p: Props) => (
  <svg {...base(p)}>
    <path d="M12 6.5C10.5 5 8 4.5 5 5v13c3-.5 5.5 0 7 1.5 1.5-1.5 4-2 7-1.5V5c-3-.5-5.5 0-7 1.5z" />
    <path d="M12 6.5v13" />
    <Star8 cx={12} cy={12} r={1.6} />
  </svg>
);

export const NibrasGradebook = (p: Props) => (
  <svg {...base(p)}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M3.5 20c0-3 2.5-5.5 5.5-5.5s5.5 2.5 5.5 5.5" />
    <path d="M15.5 9l2 2 4-4" strokeWidth={2.5} />
  </svg>
);

export const NibrasTimetable = (p: Props) => (
  <svg {...base(p)}>
    <rect x="3" y="5" width="18" height="16" rx="3" />
    <path d="M3 10h18" /><path d="M8 3v4M16 3v4" />
    <path d="M8 14h3M13 14h3M8 17h3" opacity={0.5} />
  </svg>
);

export const NibrasInspection = (p: Props) => (
  <svg {...base(p)}>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z" />
    <path d="M14 2v6h6" />
    <path d="M9 14l2 2 4-4" strokeWidth={2.2} />
  </svg>
);

/** ورقة تقويم — نجمة في الرأس */
export const NibrasExam = (p: Props) => (
  <svg {...base(p)}>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M8 8h8M8 12h8M8 16h5" opacity={0.7} />
    <Star8 cx={17} cy={6} r={1.6} opacity={0.45} />
  </svg>
);

export const NibrasStudio = (p: Props) => (
  <svg {...base(p)}>
    <rect x="3" y="8" width="14" height="10" rx="2" />
    <path d="M17 11l4-2v8l-4-2z" />
    <Star8 cx={10} cy={13} r={1.5} />
  </svg>
);

export const NibrasStrategies = (p: Props) => (
  <svg {...base(p)}>
    <circle cx="12" cy="6" r="2.2" />
    <circle cx="6.5" cy="17" r="2.2" />
    <circle cx="17.5" cy="17" r="2.2" />
    <path d="M12 8.2v3.3M12 11.5L7.8 15.2M12 11.5l4.2 3.7" />
  </svg>
);

export const NibrasReserve = (p: Props) => (
  <svg {...base(p)}>
    <path d="M12 2l8 3.5v5.5c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5.5L12 2z" />
    <path d="M13 8l-2 4h3l-2 4" />
  </svg>
);

export const NibrasSearch = (p: Props) => (
  <svg {...base(p)}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5L21 21" />
    <Star8 cx={10.5} cy={10.5} r={1.8} />
  </svg>
);

export const NibrasSettings = (p: Props) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
  </svg>
);

export const NibrasMoon = (p: Props) => (
  <svg {...base(p)}>
    <path d="M21 13.5A8.5 8.5 0 0 1 10.5 3a8.5 8.5 0 1 0 10.5 10.5z" />
    <Star8 cx={17} cy={6.5} r={2} opacity={0.5} />
  </svg>
);

export const NibrasSun = (p: Props) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="4.5" />
    <path d="M12 2.5v2.5M12 19v2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M2.5 12h2.5M19 12h2.5M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8" />
  </svg>
);

export const NibrasMore = (p: Props) => (
  <svg {...base(p)}>
    <circle cx="5" cy="12" r="1.5" fill="currentColor" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" />
    <circle cx="19" cy="12" r="1.5" fill="currentColor" />
  </svg>
);

export const NibrasLibrary = (p: Props) => (
  <svg {...base(p)}>
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4a2 2 0 0 0-2-2H6.5A2.5 2.5 0 0 0 4 4.5v15z" />
    <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
    <Star8 cx={12} cy={10} r={1.8} />
  </svg>
);

export const NibrasSnapshot = (p: Props) => (
  <svg {...base(p)}>
    <path d="M18 20V10M12 20V4M6 20v-6" />
    <circle cx="12" cy="12" r="9" opacity={0.1} fill="currentColor" />
  </svg>
);

export const NibrasBell = (p: Props) => (
  <svg {...base(p)}>
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    <Star8 cx={12} cy={7} r={1.5} />
  </svg>
);

export const NibrasUsers = (p: Props) => (
  <svg {...base(p)}>
    <circle cx="9" cy="7" r="4" />
    <path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" opacity={0.5} />
  </svg>
);

export const NibrasChair = (p: Props) => (
  <svg {...base(p)}>
    <rect x="5" y="8" width="14" height="10" rx="2" />
    <path d="M5 12h14" />
    <path d="M8 18v3M16 18v3" />
    <path d="M7 5h10" opacity={0.4} />
  </svg>
);

export const NibrasLogout = (p: Props) => (
  <svg {...base(p)}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="M16 17l5-5-5-5" />
    <path d="M21 12H9" />
  </svg>
);

