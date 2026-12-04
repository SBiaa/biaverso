import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseBody, route } from "@/lib/api";
import { budgetSpendSchema } from "@/lib/schemas";

type Params = { params: Promise<{ id: string }> };

/**
 * Lança um gasto dentro de uma linha do orçamento: vira uma saída comum no
 * caixa, com a categoria e o negócio da linha, ligada a ela.
 */
export const POST = route(async (request: Request, { params }: Params) => {
  const { id } = await params;
  const { amount, date, name, payMethod } = await parseBody(request, budgetSpendSchema);
  const item = await prisma.budgetItem.findUniqueOrThrow({ where: { id } });

  const transaction = await prisma.transaction.create({
    data: {
      name: name ?? item.name,
      type: "SAIDA",
      amount,
      date,
      category: item.category,
      payMethod: payMethod ?? null,
      businessId: item.businessId,
      budgetItemId: item.id,
    },
  });
  return NextResponse.json(transaction);
});
