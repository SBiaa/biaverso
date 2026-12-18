import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseBody, route } from "@/lib/api";
import { productColorPatchSchema } from "@/lib/schemas";
import { fillMainPhotoFromColor } from "@/lib/produtos-server";

type Params = { params: Promise<{ id: string; colorId: string }> };

export const PATCH = route(async (request: Request, { params }: Params) => {
  const { id, colorId } = await params;
  const data = await parseBody(request, productColorPatchSchema);

  // `id` no where: um colorId de outro produto dá 404 em vez de editar a cor
  // errada por causa de um link montado à mão.
  const color = await prisma.productColor.update({
    where: { id: colorId, productId: id },
    data: { ...data, hex: data.hex?.toLowerCase() },
  });
  if (data.imageUrl) await fillMainPhotoFromColor(id, color.imageUrl);

  return NextResponse.json(color);
});

export const DELETE = route(async (_request: Request, { params }: Params) => {
  const { id, colorId } = await params;
  // Pedidos não perdem nada: a cor de cada item foi copiada no dia.
  await prisma.productColor.delete({ where: { id: colorId, productId: id } });
  return NextResponse.json({ ok: true });
});
