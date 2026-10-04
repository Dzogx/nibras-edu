import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { BETA_CONSENT_VERSION } from "@/lib/beta-consent";
import { betaGateTag } from "@/lib/beta-gate";

/* ============================================================
 * موافقة فوج البيتا — قراءة وختم
 * GET  : { beta, consent, version }
 * POST : { accepted: true } → ختمByVersion والتاريخ (فوج البيتا فقط)
 * ============================================================ */

export const dynamic = "force-dynamic";

type Settings = Record<string, unknown>;

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();
    const profile = await repo.getProfile(user.id).catch(() => null);
    const settings = (profile as { settings?: Settings } | null)?.settings ?? {};
    return ok({
      beta: settings.beta === true,
      consent: (settings.consent as Settings | undefined) ?? null,
      version: BETA_CONSENT_VERSION,
    });
  });
}

const postSchema = z.object({ accepted: z.literal(true) });

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    await postSchema.parseAsync(await request.json().catch(() => null));
    const repo = await getRepository();
    const profile = await repo.getProfile(user.id).catch(() => null);
    const settings: Settings = (profile as { settings?: Settings } | null)?.settings ?? {};
    if (settings.beta !== true) {
      return fail("هذا الحساب ليس ضمن فوج البيتا — الموافقة خاصة بالفوج المدعو.", "NOT_BETA", 403);
    }
    const consent = {
      accepted: true,
      version: BETA_CONSENT_VERSION,
      acceptedAt: new Date().toISOString(),
    };
    await repo.updateProfile(user.id, { settings: { ...settings, consent } });
    /* إبطال فوري لذاكرة قرار البوابة حتى تُفتح الصفحة التالية حالًا
       (خارج سياق طلب — كاختبارات الوحدة — يُتجاهل بأمان) */
    try {
      revalidateTag(betaGateTag(user.id));
    } catch {
      /* بيئة بلا طلب HTTP — لا ذاكرة لإبطالها */
    }
    return NextResponse.json(ok({ consent, version: BETA_CONSENT_VERSION }));
  });
}
