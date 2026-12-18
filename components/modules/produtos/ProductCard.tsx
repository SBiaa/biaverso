import Link from "next/link";
import { ImagePlus } from "lucide-react";
import { Card } from "@/components/ui";
import { cn, formatCurrencyBRL } from "@/lib/utils";
import {
  buildCostBreakdown,
  formatMinutes,
  hasCostData,
  marginAt,
  marginTone,
  totalCostAt,
  type CostItemInput,
  type ColorOption,
} from "@/lib/produtos";
import { ColorDot } from "./ColorDot";

/** Quantas bolinhas cabem no card antes do "+N". */
const MAX_DOTS = 4;

export type ProductCardData = {
  id: string;
  name: string;
  category: string | null;
  imageUrl: string | null;
  basePrice: number | null;
  targetMargin: number | null;
  active: boolean;
  businessName: string | null;
  costItems: CostItemInput[];
  /** Em quantas peças de coleção este produto está sendo usado. */
  usageCount: number;
  colors: ColorOption[];
};

export function ProductCard({
  product,
  hourlyRate,
  defaultTargetMargin,
}: {
  product: ProductCardData;
  hourlyRate: number | null;
  defaultTargetMargin: number;
}) {
  const target = product.targetMargin ?? defaultTargetMargin;
  const breakdown = buildCostBreakdown(product.costItems, { hourlyRate });
  const hasCost = hasCostData(product.costItems);
  const cost = totalCostAt(breakdown, product.basePrice);
  // Sem custo cadastrado a conta daria 100% de margem — melhor não dar número.
  const margin = hasCost ? marginAt(breakdown, product.basePrice) : null;

  return (
    <Link href={`/produtos/${product.id}`} className="group">
      <Card
        className={cn(
          "flex h-full flex-col overflow-hidden p-0! transition-colors group-hover:bg-hover",
          !product.active && "opacity-60",
        )}
      >
        <div className="relative aspect-[4/3] w-full bg-hover">
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-xs text-text-secondary group-hover:text-accent-ink">
              <ImagePlus size={22} />
              Adicionar foto
            </div>
          )}
          {!product.active && (
            <span className="absolute left-2 top-2 rounded-full bg-surface/90 px-2 py-0.5 text-xs font-medium text-text-secondary">
              Inativo
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-text-primary">
              {product.name}
            </p>
            <p className="truncate text-xs text-text-secondary">
              {[product.category, product.businessName ?? "Todos os negócios"]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          {product.colors.length > 0 && (
            <div
              className="flex shrink-0 items-center gap-1 pt-0.5"
              title={product.colors.map((c) => c.name).join(", ")}
            >
              {product.colors.slice(0, MAX_DOTS).map((color) => (
                <ColorDot key={color.name} hex={color.hex} size={12} />
              ))}
              {product.colors.length > MAX_DOTS && (
                <span className="text-xs text-text-secondary">
                  +{product.colors.length - MAX_DOTS}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="mt-auto grid grid-cols-3 gap-2 text-xs">
          <div>
            <p className="text-text-secondary">Custo</p>
            <p className="font-medium text-text-primary">
              {hasCost ? formatCurrencyBRL(cost) : "—"}
            </p>
          </div>
          <div>
            <p className="text-text-secondary">Preço</p>
            <p className="font-medium text-text-primary">
              {product.basePrice === null ? "—" : formatCurrencyBRL(product.basePrice)}
            </p>
          </div>
          <div>
            <p className="text-text-secondary">Margem</p>
            <p className={cn("font-medium", marginTone(margin, target))}>
              {margin === null ? "—" : `${margin.toFixed(0)}%`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
          {!hasCost && (
            <span className="rounded-full bg-warning-soft-bg px-2 py-0.5 font-medium text-warning-soft-text">
              Sem custo cadastrado
            </span>
          )}
          {breakdown.minutes > 0 && <span>{formatMinutes(breakdown.minutes)} de produção</span>}
          <span>
            {product.usageCount === 0
              ? "Fora das coleções"
              : `Em ${product.usageCount} ${product.usageCount === 1 ? "peça" : "peças"}`}
          </span>
        </div>
        </div>
      </Card>
    </Link>
  );
}
