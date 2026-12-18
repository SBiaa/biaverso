-- CORES DO PRODUTO
--
-- O produto passa a ter as cores em que existe (caneca branca, preta, rosa),
-- cada uma com a própria foto. E o item do pedido guarda a cor escolhida pela
-- cliente, copiada no dia como o nome e o preço: renomear ou apagar a cor no
-- produto não muda pedido antigo.
--
-- Só acrescenta: uma tabela nova e duas colunas vazias. Nada existente muda.

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "colorHex" TEXT,
ADD COLUMN     "colorName" TEXT;

-- CreateTable
CREATE TABLE "ProductColor" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "hex" TEXT NOT NULL,
    "imageUrl" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "productId" TEXT NOT NULL,

    CONSTRAINT "ProductColor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProductColor_productId_order_idx" ON "ProductColor"("productId", "order");

-- Cascade: a cor só existe dentro do produto.
-- AddForeignKey
ALTER TABLE "ProductColor" ADD CONSTRAINT "ProductColor_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
