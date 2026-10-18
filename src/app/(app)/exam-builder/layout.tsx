import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "اختبار الفصل" };

export default function ExamBuilderLayout({ children }: { children: ReactNode }) {
  return children;
}
