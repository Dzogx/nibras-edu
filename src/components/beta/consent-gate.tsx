"use client";

import * as React from "react";
import { BETA_CONSENT_TEXT, BETA_CONSENT_VERSION } from "@/lib/beta-consent";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ShieldCheck, Loader2 } from "lucide-react";

/* ============================================================
 * بوابة موافقة فوج البيتا — تحجب التطبيق حتى الختم الصريح
 * غير أعضاء الفوج: تمرير مباشر بلا أي أثر
 * ============================================================ */

interface ConsentState {
  beta: boolean;
  consent: { accepted: boolean; version: string; acceptedAt: string } | null;
  version: string;
}

export function BetaConsentGate({
  children,
  initialBlocked = false,
}: {
  children: React.ReactNode;
  initialBlocked?: boolean;
}) {
  const [state, setState] = React.useState<ConsentState | null>(
    initialBlocked ? { beta: true, consent: null, version: BETA_CONSENT_VERSION } : null,
  );
  const [read, setRead] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    /* لا تُعلق صباح الأستاذ على هذا الفحص: سباق 4 ثوانٍ ثم تمرير
       افتراضي آمن (غير أعضاء الفوج يمرون بلا أثر على أي حال) */
    const fallback = { beta: false, consent: null, version: BETA_CONSENT_VERSION } as ConsentState;
    let done = false;
    const timer = setTimeout(() => {
      if (!done) setState(fallback);
    }, 4000);
    api<ConsentState>("/api/consent")
      .then((s2) => {
        done = true;
        clearTimeout(timer);
        setState(s2);
      })
      .catch(() => {
        done = true;
        clearTimeout(timer);
        setState(fallback);
      });
    return () => clearTimeout(timer);
  }, []);

  if (state === null) {
    return (
      <div className="flex items-center justify-center gap-2 p-16 text-brand-800">
        <Loader2 className="size-5 animate-spin" aria-hidden />
        جارٍ التحقق من حالة الفوج…
      </div>
    );
  }
  if (!state.beta || state.consent?.accepted) return <>{children}</>;

  async function accept() {
    setBusy(true);
    setError(null);
    try {
      await api("/api/consent", { method: "POST", body: JSON.stringify({ accepted: true }) });
      setState((s) =>
        s
          ? {
              ...s,
              consent: { accepted: true, version: s.version, acceptedAt: new Date().toISOString() },
            }
          : s,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذّر تسجيل الموافقة — أعد المحاولة.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl p-6">
      <Card>
        <CardContent className="p-6">
          <h1 className="flex items-center gap-2 text-lg font-black text-ink-900">
            <ShieldCheck className="size-6 text-brand-700" aria-hidden />
            موافقة فوج البيتا — نسخة {state.version}
          </h1>
          <pre className="mt-4 max-h-96 overflow-y-auto whitespace-pre-wrap rounded-xl bg-sand-50 p-4 text-sm leading-7 text-ink-800">
            {BETA_CONSENT_TEXT}
          </pre>
          <label className="mt-4 flex items-start gap-2 text-sm font-bold text-ink-800">
            <input
              type="checkbox"
              checked={read}
              onChange={(e) => setRead(e.target.checked)}
              className="mt-1 size-4 accent-brand-600"
            />
            قرأتُ الورقة كاملة وأوافق صراحة على المشاركة في فوج البيتا.
          </label>
          {error && <p className="mt-2 text-sm font-bold text-red-700">{error}</p>}
          <div className="mt-4 flex justify-end">
            <Button disabled={!read || busy} onClick={() => void accept()}>
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
              أختم موافقتي وأدخل
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
