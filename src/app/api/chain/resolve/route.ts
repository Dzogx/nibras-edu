import { handleRoute, ok } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { resolveChainContext } from "@/services/chain-context";
import { chainRequestSchema } from "@/schemas/chain";

/* ============================================================
 * حل سياق التسلسل بين المولدات
 * POST /api/chain/resolve  { from, id, target, overrides? }
 *
 * السياق يُبنى على الخادم من الوثيقة المصدر ويُتحقق منه بمخطط
 * chainContextSchema قبل تسليمه للمولد التالي. تعديلات الأستاذ
 * (overrides) تعيد بناء TeacherContext — لا يُحتفظ بسياق قديم.
 * ============================================================ */

export const maxDuration = 60;

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const body = await request.json().catch(() => ({}));
    const parsed = await chainRequestSchema.parseAsync(body);

    const context = await resolveChainContext(user.id, parsed);
    return ok({ context });
  });
}
