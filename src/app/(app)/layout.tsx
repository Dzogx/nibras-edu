import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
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
  /* بيتا: حجب خادمي حتى ختم الموافقة (لا اكتفاء بالحجب العميل) */
  const settings = await getRepository()
    .then((r) => r.getProfile(user.id))
    .then((p) => (p as { settings?: Record<string, unknown> } | null)?.settings ?? {})
    .catch(() => ({} as Record<string, unknown>));
  const needsConsent =
    settings.beta === true &&
    (settings.consent as { accepted?: boolean } | undefined)?.accepted !== true;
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
