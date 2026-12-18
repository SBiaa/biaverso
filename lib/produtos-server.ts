import { prisma } from "@/lib/prisma";

/**
 * Server-only: importa "@/lib/prisma". As contas puras de produto ficam em
 * "@/lib/produtos", que os componentes "use client" também usam.
 */

/**
 * Produto sem foto principal ganha a primeira foto de cor que chegar.
 *
 * A central de produtos mostra só a foto principal, para não carregar as fotos
 * de todas as cores de todos os produtos de uma vez. Sem isto, quem só cadastra
 * foto por cor veria o card vazio.
 */
export async function fillMainPhotoFromColor(productId: string, imageUrl: string | null) {
  if (!imageUrl) return;
  await prisma.product.updateMany({
    where: { id: productId, imageUrl: null },
    data: { imageUrl },
  });
}
