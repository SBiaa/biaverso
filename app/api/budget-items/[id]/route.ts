import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseBody, route } from "@/lib/api";
import { budgetItemPatchSchema } from "@/lib/schemas";

type Params = { params: Promise<{ id: string }> };

export const PATCH = route(async (request: Request, { params }: Params) => {
  const { id } = await params;
  const data = await parseBody(request, budgetItemPatchSchema);
  const item = await prisma.budgetItem.update({ where: { id }, data });
  return NextResponse.json(item);
});

/**
 * Apaga só a linha. Os gastos já lançados nela continuam existindo e passam a
 * aparecer em "outras saídas" do mês (onDelete: SetNull) — dinheiro que saiu
 * não some porque o plano mudou.
 */
export const DELETE = route(async (_request: Request, { params }: Params) => {
  const { id } = await params;
  await prisma.budgetItem.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
