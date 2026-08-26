import { z } from "zod";
import { handleRoute, ok } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { resourceTypeSchema } from "@/schemas/common";
import type { ResourceType } from "@/schemas/common";

const querySchema = z.object({
  search: z.string().optional(),
  favorite: z.string().optional(),
  lessonId: z.string().optional(),
  sort: z.enum(["recent", "oldest", "title"]).optional(),
  limit: z.string().optional(),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ type: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { type } = await params;
    let types: ResourceType[] | undefined;
    if (type !== "all") {
      const parsedType = resourceTypeSchema.safeParse(type);
      if (!parsedType.success) {
        return ok({ error: "نوع مورد غير معروف." }, { status: 400 });
      }
      types = [parsedType.data as ResourceType];
    }
    const url = new URL(request.url);
    const query = querySchema.parse(Object.fromEntries(url.searchParams.entries()));

    const repo = await getRepository();
    const resources = await repo.listResources(user.id, {
      types,
      search: query.search || undefined,
      favoriteOnly: query.favorite === "1" || query.favorite === "true",
      lessonId: query.lessonId,
      sort: query.sort,
      limit: query.limit ? Number(query.limit) : undefined,
    });
    return ok({ resources });
  });
}
