import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getBetaGate } from "@/lib/beta-gate";
import { AppShell } from "@/components/layout/app-shell";
import { AuthBoot } from "@/components/providers/auth-boot";
import { PreviewBar } from "@/components/preview/preview-bar";
import { BetaConsentGate } from "@/components/beta/consent-gate";
import { BetaFeedbackButton } from "@/components/beta/feedback-button";
import { isAdminEmail } from "@/services/platform-stats";
import type { SessionUser } from "@/lib/auth/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user: SessionUser | null = await getSessionUser().catch(() => null);
  if (!user) {
    redirect("/login");
  }
  /* P8: حالة المعاينة تُحسب خادميًا من البريد (متغيرات البيئة — لا تخمين عميل) */
  const isPreview = (user.email ?? "") === (process.env.PREVIEW_ACCOUNT_EMAIL ?? "__unset__");
  const isAdmin = isAdminEmail(user.email ?? "");
  /* بيتا: حجب خادمي حتى ختم الموافقة (قرار مخزون مُبطل بالوسم عند الختم) */
  const gate = await getBetaGate(user.id);
  const needsConsent = gate.beta && !gate.accepted;
  return (
    <AuthBoot user={user}>
      <PreviewBar isPreview={isPreview} isAdmin={isAdmin} />
      <AppShell>
        <BetaConsentGate initialBlocked={needsConsent}>{children}</BetaConsentGate>
        <BetaFeedbackButton />
      </AppShell>
    </AuthBoot>
  );
}
