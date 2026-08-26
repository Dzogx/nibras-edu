import { handleRoute, ok } from "@/lib/api-helpers";
import { getRepository } from "@/lib/data";

export async function GET() {
  return handleRoute(async () => {
    const repo = await getRepository();
    const curriculum = await repo.getCurriculum();
    return ok({ curriculum });
  });
}
