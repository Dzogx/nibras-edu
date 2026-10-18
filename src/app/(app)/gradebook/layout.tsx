import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "دفتر التنقيط" };

export default function GradebookLayout({ children }: { children: ReactNode }) {
  return children;
}
