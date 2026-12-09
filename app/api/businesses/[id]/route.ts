import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { parseBody, route } from "@/lib/api";
import { businessPatchSchema } from "@/lib/schemas";

type Params = { params: Promise<{ id: string }> };

export const PATCH = route(async (request: Request, { params }: Params) => {
  const { id } = await params;
  const { modules, pillarIds, ...data } = await parseBody(request, businessPatchSchema);

  // Módulo ausente do payload é desligado, não apagado: os dados dele ficam no
  // banco e voltam a aparecer se o módulo for religado.
  if (modules) {
    await prisma.$transaction([
      prisma.businessModule.updateMany({
        where: { businessId: id, module: { notIn: modules } },
        data: { active: false },
      }),
      ...modules.map((module, order) =>
        prisma.businessModule.upsert({
          where: { businessId_module: { businessId: id, module } },
          create: { businessId: id, module, order },
          update: { active: true, order },
        }),
      ),
    ]);
  }

  const business = await prisma.business.update({
    where: { id },
    data: {
      ...data,
      // Lista inteira: o que não vier é desligado deste negócio.
      ...(pillarIds && { pillars: { set: pillarIds.map((pillarId) => ({ id: pillarId })) } }),
    },
  });
  revalidateTag("businesses", { expire: 0 });
  return NextResponse.json(business);
});

export const DELETE = route(async (_request: Request, { params }: Params) => {
  const { id } = await params;
  // Projetos, vinculos de cliente, posts e tarefas de producao do negocio somem
  // junto (onDelete: Cascade), assim como modulos, pedidos e colecoes.
  // Transacoes e ideias soltam o vinculo (SetNull).
  await prisma.business.delete({ where: { id } });
  revalidateTag("businesses", { expire: 0 });
  return NextResponse.json({ ok: true });
});
