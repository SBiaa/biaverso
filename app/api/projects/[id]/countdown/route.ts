import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseBody, route } from "@/lib/api";
import { projectCountdownSchema } from "@/lib/schemas";
import { formatDateBR } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

/** Grava de uma vez as tarefas da contagem regressiva (lib/countdown.ts). */
export const POST = route(async (request: Request, { params }: Params) => {
  const { id } = await params;
  const { label, date, tasks } = await parseBody(request, projectCountdownSchema);

  const project = await prisma.project.findUniqueOrThrow({
    where: { id },
    select: { id: true, businessId: true, clientId: true },
  });

  const description = `Contagem regressiva: ${label} em ${formatDateBR(date)}.`;
  const { count } = await prisma.productionTask.createMany({
    data: tasks.map((t) => ({
      title: t.title,
      type: t.type,
      dueDate: t.dueDate,
      description,
      businessId: project.businessId,
      clientId: project.clientId,
      projectId: project.id,
    })),
  });

  return NextResponse.json({ count });
});
