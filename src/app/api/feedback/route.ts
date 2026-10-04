import { NextResponse } from "next/server";
import { z } from "zod";
import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";

/* ============================================================
 * ملاحظات فوج البيتا — تُحفظ داخل إعدادات الأستاذ (أحدث 50)
 * ============================================================ */

export const dynamic = "force-dynamic";

type Settings = Record<string, unknown>;
interface FeedbackEntry {
  at: string;
  message: string;
  page?: string;
}

const bodySchema = z.object({
  message: z.string().trim().min(1).max(2000),
  page: z.string().max(120).optional(),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const body = await bodySchema.parseAsync(await request.json().catch(() => null));
    const repo = await getRepository();
    const profile = await repo.getProfile(user.id).catch(() => null);
    const settings: Settings = (profile as { settings?: Settings } | null)?.settings ?? {};
    if (settings.beta !== true) {
      return fail("قناة ملاحظات البيتا خاصة بفوج البيتا المدعو.", "NOT_BETA", 403);
    }
    const entry: FeedbackEntry = {
      at: new Date().toISOString(),
      message: body.message,
      ...(body.page ? { page: body.page } : {}),
    };
    const feedback = [...((settings.feedback as FeedbackEntry[] | undefined) ?? []), entry].slice(-50);
    await repo.updateProfile(user.id, { settings: { ...settings, feedback } });
    return NextResponse.json(ok({ count: feedback.length }));
  });
}
