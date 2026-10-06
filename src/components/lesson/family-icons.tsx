import type { FamilyKey } from "./family-card";

/* ============================================================
 * أيقونات SVG للعائلات الست (بديل emoji — هوية بصرية موحدة)
 * خط currentColor ليتلون بلون العائلة تلقائيًا
 * ============================================================ */

export function FamilyIcon({ family, className = "size-4" }: { family: FamilyKey; className?: string }) {
  const common = {
    className,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (family) {
    case "identity":
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <circle cx="8.5" cy="11" r="2" />
          <path d="M13 9h5M13 13h5M6 16c.6-1.3 4.4-1.3 5 0" />
        </svg>
      );
    case "situation":
      return (
        <svg {...common}>
          <path d="M12 3l7 4-7 4-7-4z" />
          <path d="M5 12l7 4 7-4" />
          <path d="M5 16l7 4 7-4" />
        </svg>
      );
    case "method":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M15.5 8.5l-2.2 5-5 2.2 2.2-5z" />
        </svg>
      );
    case "action":
      return (
        <svg {...common}>
          <path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21z" />
          <path d="M9 8h6M9 12h6" />
        </svg>
      );
    case "notebook":
      return (
        <svg {...common}>
          <path d="M5 4h13a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5z" />
          <path d="M5 4v16M9 8h7M9 12h7M9 16h4" />
        </svg>
      );
    case "closure":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M8 12.5l2.6 2.6L16 9.5" />
        </svg>
      );
  }
}
