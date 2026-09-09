import { z } from "zod";
import { handleRoute, ok, fail, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import {
  generateReserveBatch,
  getReserveStatus,
  RESERVE_LEVELS,
  RESERVE_SUBJECTS,
} from "@/services/reserve";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  level: z.enum(["1AM", "2AM", "3AM", "4AM"]),
  subjectKey: z.enum(["sub-hist", "sub-geo", "sub-civ"]),
  segments: z.array(z.string()).optional(),
  includeCards: z.boolean().optional(),
  durationMin: z.coerce.number().int().min(15).max(240).optional(),
  learnerCount: z.coerce.number().int().min(1).max(120).optional(),
});

/** حالة الاحتياطي: ما تجهّز وما ينقص لكل مقطع */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const url = new URL(request.url);
    const level = url.searchParams.get("level") ?? "";
    const subjectKey = url.searchParams.get("subjectKey") ?? "";
    if (!RESERVE_LEVELS.some((l) => l.id === level)) {
      return fail("مستوى غير معروف.", "BAD_REQUEST", 400);
    }
    if (!RESERVE_SUBJECTS.some((s) => s.id === subjectKey)) {
      return fail("مادة غير معروفة.", "BAD_REQUEST", 400);
    }
    const status = await getReserveStatus(user.id, level, subjectKey);
    return ok(status);
  });
}

/**
 * التوليد الدفعي المحلي — مذكرات + بطاقات تعلم نشط لكل مقاطع السنة.
 * لا يستدعي أي مزود ذكاء اصطناعي: يعمل حتى عند تعطل كل المزودين.
 */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const body = await parseBody(request, bodySchema);
    const result = await generateReserveBatch(user.id, body);
    return ok(result);
  });
}
