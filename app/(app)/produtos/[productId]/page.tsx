import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Topbar } from "@/components/layout/Topbar";
import { Card, CardTitle } from "@/components/ui";
import { ProductHeader } from "@/components/modules/produtos/ProductHeader";
import { ProductCostEditor } from "@/components/modules/produtos/ProductCostEditor";
import { ProductPricingPanel } from "@/components/modules/produtos/ProductPricingPanel";
import { getUserSettings } from "@/lib/settings";
import {
  buildCostBreakdown,
  costItemsQuery,
  effectivePrice,
  hasCostData,
  marginAt,
  marginTone,
  sumByColor,
} from "@/lib/produtos";
import { formatCurrencyBRL } from "@/lib/utils";
import { ColorDot } from "@/components/modules/produtos/ColorDot";
import { getActiveBusinesses } from "@/lib/businesses";

export const dynamic = "force-dynamic";

export default async function ProdutoDetailPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;

  const [product, businesses, categoryRows, settings, materials] = await Promise.all([
    prisma.product.findUnique({
      where: { id: productId },
      include: {
        business: { select: { name: true } },
        costItems: costItemsQuery,
        colors: { orderBy: { order: "asc" } },
        collectionItems: {
          orderBy: { createdAt: "desc" },
          include: {
            collection: { select: { id: true, name: true, businessId: true } },
          },
        },
      },
    }),
    getActiveBusinesses(),
    prisma.product.findMany({
      where: { category: { not: null } },
      distinct: ["category"],
      select: { category: true },
      orderBy: { category: "asc" },
    }),
    getUserSettings(),
    prisma.material.findMany({ orderBy: { name: "asc" } }),
  ]);
  if (!product) notFound();

  // Vendas de verdade, dos preços congelados nos pedidos — não do preço de
  // hoje. Pedido cancelado fica de fora: não foi venda.
  const sold = await prisma.orderItem.findMany({
    where: { productId, order: { status: { not: "CANCELADO" } } },
    select: { quantity: true, unitPrice: true, unitCost: true, colorName: true, colorHex: true },
  });
  const sales = sold.reduce(
    (acc, item) => {
      acc.units += item.quantity;
      acc.revenue += item.quantity * item.unitPrice;
      acc.profit += item.quantity * (item.unitPrice - item.unitCost);
      return acc;
    },
    { units: 0, revenue: 0, profit: 0 },
  );

  // Por cor: o que foi gravado em cada item do pedido, não as cores de hoje —
  // uma cor apagada do produto continua contando nas vendas que teve.
  const byColor = sumByColor(sold).sort((a, b) => b.quantity - a.quantity);
  const showByColor = byColor.some((group) => group.name);

  const targetMargin = product.targetMargin ?? settings.targetMargin;
  const breakdown = buildCostBreakdown(product.costItems, { hourlyRate: settings.hourlyRate });
  const margin = hasCostData(product.costItems) ? marginAt(breakdown, product.basePrice) : null;

  const categories = categoryRows
    .map((row) => row.category)
    .filter((c): c is string => !!c);

  return (
    <>
      <Topbar
        title={product.name}
        trail={[{ label: "Produtos", href: "/produtos" }]}
      />
      <main className="mx-auto w-full max-w-[1800px] flex-1 space-y-4 px-4 py-5 md:px-8 md:py-8 md:space-y-6">
        <Link
          href="/produtos"
          className="text-xs font-medium text-text-secondary hover:text-accent-ink"
        >
          ← Central de produtos
        </Link>

        <ProductHeader
          key={product.id}
          businesses={businesses}
          categories={categories}
          colors={product.colors.map((c) => ({
            id: c.id,
            name: c.name,
            hex: c.hex,
            imageUrl: c.imageUrl,
          }))}
          summary={{
            price: product.basePrice,
            margin,
            targetMargin,
            marginTone: marginTone(margin, targetMargin),
            unitsSold: sales.units,
            collections: product.collectionItems.length,
          }}
          product={{
            id: product.id,
            name: product.name,
            description: product.description,
            category: product.category,
            imageUrl: product.imageUrl,
            basePrice: product.basePrice,
            targetMargin: product.targetMargin,
            active: product.active,
            notes: product.notes,
            businessId: product.businessId,
          }}
        />

        <div id="preco" className="scroll-mt-20">
          <ProductPricingPanel
            productId={product.id}
            costItems={product.costItems}
            basePrice={product.basePrice}
            targetMargin={targetMargin}
            hourlyRate={settings.hourlyRate}
          />
        </div>

        <ProductCostEditor
          productId={product.id}
          items={product.costItems}
          hourlyRate={settings.hourlyRate}
          materials={materials.map((m) => ({
            id: m.id,
            name: m.name,
            unit: m.unit,
            packPrice: m.packPrice,
            packQuantity: m.packQuantity,
          }))}
        />

        {sales.units > 0 && (
          <Card id="vendas" className="flex scroll-mt-20 flex-col gap-2">
            <CardTitle>Vendas</CardTitle>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <p className="text-xs text-text-secondary">Unidades vendidas</p>
                <p className="text-lg font-semibold text-text-primary">{sales.units}</p>
              </div>
              <div>
                <p className="text-xs text-text-secondary">Faturamento</p>
                <p className="text-lg font-semibold text-text-primary">
                  {formatCurrencyBRL(sales.revenue)}
                </p>
              </div>
              <div>
                <p className="text-xs text-text-secondary">Lucro</p>
                <p className="text-lg font-semibold text-text-primary">
                  {formatCurrencyBRL(sales.profit)}
                </p>
              </div>
            </div>
            <p className="text-xs text-text-secondary">
              Pelos preços congelados em cada pedido, não pelo preço de hoje.
            </p>

            {showByColor && (
              <div className="mt-2 flex flex-col gap-2 border-t border-border pt-3">
                <p className="text-xs font-medium text-text-secondary">Por cor</p>
                <div className="flex h-3 overflow-hidden rounded-full border border-border">
                  {byColor.map((group) => (
                    <span
                      key={group.name ?? "sem-cor"}
                      title={`${group.name ?? "Sem cor definida"}: ${group.quantity}`}
                      className={group.hex ? undefined : "bg-hover"}
                      style={{
                        width: `${(group.quantity / sales.units) * 100}%`,
                        backgroundColor: group.hex ?? undefined,
                      }}
                    />
                  ))}
                </div>
                <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
                  {byColor.map((group) => (
                    <li
                      key={group.name ?? "sem-cor"}
                      className="flex items-center gap-1.5 text-sm text-text-primary"
                    >
                      <ColorDot hex={group.hex} size={10} />
                      <span className={group.name ? undefined : "text-text-secondary"}>
                        {group.name ?? "Sem cor definida"}
                      </span>
                      <span className="text-text-secondary">
                        {group.quantity} · {Math.round((group.quantity / sales.units) * 100)}%
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        )}

        <Card id="onde" className="flex scroll-mt-20 flex-col gap-3">
          <CardTitle>Onde este produto está</CardTitle>
          {product.collectionItems.length === 0 ? (
            <p className="text-sm text-text-secondary">
              Ainda não está em nenhuma coleção. Abra uma coleção e escolha este
              produto para dar a arte e o preço da temporada.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {product.collectionItems.map((item) => {
                const price = effectivePrice(item.price, product.basePrice);
                return (
                  <li key={item.id} className="flex items-center justify-between gap-2 text-sm">
                    <Link
                      href={`/negocios/${item.collection.businessId}/colecoes/${item.collection.id}`}
                      className="min-w-0 hover:text-accent-ink"
                    >
                      <span className="text-text-primary">{item.name ?? product.name}</span>
                      <span className="text-text-secondary"> · {item.collection.name}</span>
                    </Link>
                    <span className="shrink-0 text-text-primary">
                      {price === null ? "—" : formatCurrencyBRL(price)}
                      {item.price === null && price !== null && (
                        <span className="text-xs text-text-secondary"> (da base)</span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </main>
    </>
  );
}
