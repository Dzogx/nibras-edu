/* أيقونات SVG صغيرة بدل emoji (هوية موحدة تُرسم في أي بيئة) */

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function CapIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg {...base} className={className}>
      <path d="M2 9l10-5 10 5-10 5z" />
      <path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5" />
      <path d="M22 9v5" />
    </svg>
  );
}

export function WarnIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg {...base} className={className}>
      <path d="M12 3l10 18H2z" />
      <path d="M12 10v5M12 18.5v.5" />
    </svg>
  );
}

export function SheetIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg {...base} className={className}>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </svg>
  );
}

export function BookIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg {...base} className={className}>
      <path d="M4 5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1-2-2z" />
      <path d="M4 17h16M9 3v14" />
    </svg>
  );
}
