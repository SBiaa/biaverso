import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseBody, route } from "@/lib/api";
import { productColorCreateSchema } from "@/lib/schemas";
import { fillMainPhotoFromColor } from "@/lib/produtos-server";

type Params = { params: Promise<{ id: string }> };

export const POST = route(async (request: Request, { params }: Params) => {
  const { id } = await params;
  const data = await parseBody(request, productColorCreateSchema);

  // Entra no fim, na ordem em que as cores foram cadastradas.
  const last = await prisma.productColor.findFirst({
    where: { productId: id },
    orderBy: { order: "desc" },
    select: { order: true },
  });

  const color = await prisma.productColor.create({
    data: {
      name: data.name,
      hex: data.hex.toLowerCase(),
      imageUrl: data.imageUrl ?? null,
      productId: id,
      order: (last?.order ?? -1) + 1,
    },
  });
  await fillMainPhotoFromColor(id, color.imageUrl);

  return NextResponse.json(color);
});
