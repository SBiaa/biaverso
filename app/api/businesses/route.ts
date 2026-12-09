import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { parseBody, route } from "@/lib/api";
import { businessCreateSchema } from "@/lib/schemas";
import { DEFAULT_MODULES } from "@/lib/business-modules";

export const POST = route(async (request: Request) => {
  const { modules, pillarIds, ...data } = await parseBody(request, businessCreateSchema);

  // Sem módulo nenhum a página do negócio abriria sem abas, então quem não
  // escolhe nada começa com o mínimo.
  const chosen = modules?.length ? modules : DEFAULT_MODULES;

  const business = await prisma.business.create({
    data: {
      ...data,
      pillars: pillarIds?.length ? { connect: pillarIds.map((id) => ({ id })) } : undefined,
      modules: {
        create: chosen.map((module, order) => ({ module, order })),
      },
    },
  });
  // A lista de negócios ativos é cacheada (lib/businesses.ts); sem isso o
  // negócio novo não apareceria na sidebar nem em nenhuma tela até o cache
  // vencer por conta própria.
  revalidateTag("businesses", { expire: 0 });
  return NextResponse.json(business);
});
