import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { parseBody, route } from "@/lib/api";
import { priorityLevelPatchSchema } from "@/lib/schemas";

type Params = { params: Promise<{ id: string }> };

export const PATCH = route(async (request: Request, { params }: Params) => {
  const { id } = await params;
  const data = await parseBody(request, priorityLevelPatchSchema);
  const level = await prisma.priorityLevel.update({ where: { id }, data });
  revalidateTag("priority-levels", { expire: 0 });
  return NextResponse.json(level);
});

// Apagar um nível não apaga tarefa: ela volta a ficar sem prioridade (SetNull).
export const DELETE = route(async (_request: Request, { params }: Params) => {
  const { id } = await params;
  await prisma.priorityLevel.delete({ where: { id } });
  revalidateTag("priority-levels", { expire: 0 });
  return NextResponse.json({ ok: true });
});
