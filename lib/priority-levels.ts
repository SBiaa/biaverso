import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";

/**
 * Níveis de prioridade: lista curta e quase fixa, lida em toda tela que
 * mostra ou edita prioridade de tarefa. Cacheada pelo mesmo motivo que
 * getActiveBusinesses. Invalidada em app/api/priority-levels/route.ts e
 * app/api/priority-levels/[id]/route.ts.
 */
export const getPriorityLevels = unstable_cache(
  async () =>
    prisma.priorityLevel.findMany({
      orderBy: { order: "asc" },
      select: { id: true, name: true, color: true, order: true },
    }),
  ["priority-levels"],
  { tags: ["priority-levels"] },
);
