import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";
import { AuthBoot } from "@/components/providers/auth-boot";
import type { SessionUser } from "@/lib/auth/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user: SessionUser | null = await getSessionUser().catch(() => null);
  if (!user) {
    redirect("/login");
  }
  return (
    <AuthBoot user={user}>
      <AppShell>{children}</AppShell>
    </AuthBoot>
  );
}
