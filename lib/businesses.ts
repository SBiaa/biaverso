import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";

/**
 * Negócios ativos: lida em quase toda página (sidebar, dia, financeiro,
 * produtos...) mas só muda quando alguém cria, edita ou desativa um negócio
 * — raro. Cacheada para não ir ao banco de novo em cada navegação.
 * Invalidada em app/api/businesses/route.ts e app/api/businesses/[id]/route.ts.
 */
export const getActiveBusinesses = unstable_cache(
  async () =>
    prisma.business.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
    }),
  ["active-businesses"],
  { tags: ["businesses"] },
);
