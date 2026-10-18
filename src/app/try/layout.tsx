import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "تجربة بلا حساب" };

export default function TryLayout({ children }: { children: ReactNode }) {
  return children;
}
