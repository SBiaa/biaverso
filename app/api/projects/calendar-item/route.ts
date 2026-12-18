import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, route } from "@/lib/api";
import { toDateInputValue } from "@/lib/utils";

const stepSelect = {
  orderBy: { order: "asc" },
  select: { id: true, title: true, done: true, stage: true },
} as const;

/**
 * O resto de um post ou tarefa do calendário geral de projetos, buscado só
 * quando o resumo abre: o calendário em si não precisa carregar slides,
 * roteiro e passos de todos os itens de todos os projetos.
 */
export const GET = route(async (request: Request) => {
  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind");
  const id = searchParams.get("id");
  if (!id) throw new ApiError(400, "Faltou o item.");

  if (kind === "post") {
    const p = await prisma.contentPost.findUniqueOrThrow({
      where: { id },
      select: {
        pilar: true, objective: true, hook: true, cta: true, hashtags: true,
        slides: true, script: true, visualBrief: true, storySupport: true,
        scheduledDate: true, estimateMinutes: true,
        client: { select: { name: true } },
        priorityLevel: { select: { name: true } },
        cover: { select: { updatedAt: true } },
        subtasks: stepSelect,
      },
    });
    const { client, priorityLevel, cover, scheduledDate, subtasks, ...content } = p;
    return NextResponse.json({
      ...content,
      clientName: client?.name ?? null,
      priorityName: priorityLevel?.name ?? null,
      scheduledDate: scheduledDate ? toDateInputValue(scheduledDate) : null,
      coverVersion: cover ? cover.updatedAt.getTime() : null,
      steps: subtasks,
    });
  }

  if (kind === "task") {
    const t = await prisma.productionTask.findUniqueOrThrow({
      where: { id },
      select: {
        scheduledDate: true,
        client: { select: { name: true } },
        priorityLevel: { select: { name: true } },
        subtasks: stepSelect,
      },
    });
    return NextResponse.json({
      clientName: t.client?.name ?? null,
      priorityName: t.priorityLevel?.name ?? null,
      scheduledDate: t.scheduledDate ? toDateInputValue(t.scheduledDate) : null,
      steps: t.subtasks,
    });
  }

  throw new ApiError(400, "Tipo de item inválido.");
});
