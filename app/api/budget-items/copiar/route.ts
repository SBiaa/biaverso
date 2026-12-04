import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseBody, route } from "@/lib/api";
import { budgetCopySchema } from "@/lib/schemas";

/**
 * Traz para o mês as linhas do orçamento do mês anterior, com os mesmos
 * valores planejados. Linha com o mesmo nome que já existe no mês fica como
 * está, então dá para apertar de novo sem duplicar.
 */
export const POST = route(async (request: Request) => {
  const { month, year } = await parseBody(request, budgetCopySchema);
  const prev = month === 1 ? { month: 12, year: year - 1 } : { month: month - 1, year };

  const [source, existing] = await Promise.all([
    prisma.budgetItem.findMany({ where: prev, orderBy: { createdAt: "asc" } }),
    prisma.budgetItem.findMany({ where: { month, year }, select: { name: true } }),
  ]);
  const taken = new Set(existing.map((i) => i.name.trim().toLowerCase()));
  const toCreate = source.filter((i) => !taken.has(i.name.trim().toLowerCase()));

  // Um por vez para manter a ordem de criação (a lista ordena por createdAt).
  for (const i of toCreate) {
    await prisma.budgetItem.create({
      data: {
        month,
        year,
        name: i.name,
        planned: i.planned,
        category: i.category,
        businessId: i.businessId,
        notes: i.notes,
      },
    });
  }
  return NextResponse.json({ copied: toCreate.length });
});
