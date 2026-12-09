import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { parseBody, route } from "@/lib/api";
import { priorityLevelCreateSchema } from "@/lib/schemas";
import { getPriorityLevels } from "@/lib/priority-levels";

export const GET = route(async () => {
  return NextResponse.json(await getPriorityLevels());
});

export const POST = route(async (request: Request) => {
  const data = await parseBody(request, priorityLevelCreateSchema);

  // Nível novo entra no fim da fila: menos urgente que os que já existem.
  const last = await prisma.priorityLevel.aggregate({ _max: { order: true } });

  const level = await prisma.priorityLevel.create({
    data: { ...data, order: (last._max.order ?? -1) + 1 },
  });
  revalidateTag("priority-levels", { expire: 0 });
  return NextResponse.json(level);
});
