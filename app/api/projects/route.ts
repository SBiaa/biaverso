import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { parseBody, route } from "@/lib/api";
import { projectCreateSchema } from "@/lib/schemas";

export const POST = route(async (request: Request) => {
  const data = await parseBody(request, projectCreateSchema);

  const project = await prisma.project.create({
    data: {
      ...data,
      startDate: data.startDate ?? null,
      endDate: data.endDate ?? null,
      clientId: data.clientId ?? null,
      // Projeto sem cliente é interno, tenha a tela marcado ou não — é o que
      // faz a aba Interno do negócio encontrar o projeto depois.
      isInternal: data.isInternal || !data.clientId,
    },
  });

  // Projeto nasce "EM_ANDAMENTO": entra na lista cacheada (lib/projects.ts).
  revalidateTag("projects-active", { expire: 0 });
  return NextResponse.json(project);
});
