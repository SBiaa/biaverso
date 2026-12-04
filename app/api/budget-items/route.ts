import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseBody, route } from "@/lib/api";
import { budgetItemSchema } from "@/lib/schemas";

/** Nova linha no orçamento de um mês. */
export const POST = route(async (request: Request) => {
  const data = await parseBody(request, budgetItemSchema);
  const item = await prisma.budgetItem.create({
    data: { ...data, businessId: data.businessId ?? null },
  });
  return NextResponse.json(item);
});
