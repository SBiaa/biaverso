import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { parseBody, route } from "@/lib/api";
import { projectPatchSchema } from "@/lib/schemas";
import { linkClientToBusiness } from "@/lib/ace";

type Params = { params: Promise<{ id: string }> };

export const PATCH = route(async (request: Request, { params }: Params) => {
  const { id } = await params;
  const patch = await parseBody(request, projectPatchSchema);

  // `null` explícito limpa a data; campo ausente não mexe. Antes as duas
  // situações viravam `undefined` e era impossível apagar uma data.
  const project = await prisma.project.update({
    where: { id },
    data: {
      name: patch.name,
      description: patch.description,
      status: patch.status,
      startDate: patch.startDate,
      endDate: patch.endDate,
      content: patch.content,
      clientId: patch.clientId,
      isInternal: patch.isInternal,
    },
  });

  // Trocar o cliente do projeto também o vincula a este negócio, pela mesma
  // razão das tarefas: o cliente pode vir de outro negócio.
  if (patch.clientId) {
    await linkClientToBusiness(patch.clientId, project.businessId);
  }

  // `status` pode ter entrado ou saído de EM_ANDAMENTO: invalida sempre, não
  // só quando o patch toca status, porque o patch pode vir sem esse campo.
  revalidateTag("projects-active", { expire: 0 });
  return NextResponse.json(project);
});

export const DELETE = route(async (_request: Request, { params }: Params) => {
  const { id } = await params;
  // Posts, tarefas de produção e tarefas do dia soltam o vínculo (onDelete: SetNull).
  await prisma.project.delete({ where: { id } });
  revalidateTag("projects-active", { expire: 0 });
  return NextResponse.json({ ok: true });
});
