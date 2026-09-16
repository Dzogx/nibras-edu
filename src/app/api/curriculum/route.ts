import { requireUser } from "@/lib/auth/session";
import { handleRoute, ok } from "@/lib/api-helpers";
import { getRepository } from "@/lib/data";

export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireUser(request);
    const repo = await getRepository();
    const curriculum = await repo.getCurriculum();
    return ok({ curriculum });
  });
}
