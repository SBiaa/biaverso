"use client";

import { useMemo, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { Button, IconButton, Modal } from "@/components/ui";
import { cn, formatCurrencyBRL } from "@/lib/utils";
import {
  buildCostBreakdown,
  hasCostData,
  marginTone,
  totalCostAt,
  type ColorOption,
  type CostItemInput,
} from "@/lib/produtos";
import { ColorDot } from "@/components/modules/produtos/ColorDot";

/** Uma opção do seletor: peça de coleção ou produto do catálogo. */
export type OrderPickOption = {
  key: string;
  label: string;
  sublabel: string;
  unitPrice: number | null;
  costItems: CostItemInput[];
  /** Custo extra da peça da coleção (arte exclusiva, tag). */
  extraCost: number;
  productId: string;
  collectionProductId: string | null;
  /** Da coleção escolhida no pedido — essas aparecem primeiro. */
  collectionId: string | null;
  /** As cores do produto base, na ordem do cadastro. */
  colors: ColorOption[];
};

export type OrderItemDraft = {
  key: string;
  name: string;
  quantity: string;
  unitPrice: string;
  /** Só usado quando a linha NÃO está ligada ao catálogo. */
  unitCost: string;
  productId: string | null;
  collectionProductId: string | null;
  /**
   * Composição de custo da base, quando a linha acabou de sair do catálogo.
   * Com ela o custo acompanha o preço digitado (as taxas são % da venda).
   * Nula numa linha carregada de um pedido salvo: ali o custo é o do dia,
   * congelado, e recalcular apagaria o histórico.
   */
  costItems: CostItemInput[] | null;
  extraCost: number;
  /** A cor escolhida. Nula = produto sem cores, ou cor ainda a definir. */
  colorName: string | null;
  colorHex: string | null;
};

let counter = 0;
const nextKey = () => `draft-${counter++}`;

export function emptyItemDraft(): OrderItemDraft {
  return {
    key: nextKey(),
    name: "",
    quantity: "1",
    unitPrice: "",
    unitCost: "",
    productId: null,
    collectionProductId: null,
    costItems: null,
    extraCost: 0,
    colorName: null,
    colorHex: null,
  };
}

export function draftFromOption(option: OrderPickOption): OrderItemDraft {
  return {
    key: nextKey(),
    name: option.label,
    quantity: "1",
    unitPrice: option.unitPrice === null ? "" : String(option.unitPrice),
    unitCost: "",
    productId: option.productId,
    collectionProductId: option.collectionProductId,
    costItems: option.costItems,
    extraCost: option.extraCost,
    // Produto de uma cor só não tem o que perguntar.
    colorName: option.colors.length === 1 ? option.colors[0].name : null,
    colorHex: option.colors.length === 1 ? option.colors[0].hex : null,
  };
}

export function draftFromSaved(item: {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  productId: string | null;
  collectionProductId: string | null;
  colorName: string | null;
  colorHex: string | null;
}): OrderItemDraft {
  return {
    key: item.id,
    name: item.name,
    quantity: String(item.quantity),
    unitPrice: String(item.unitPrice),
    unitCost: String(item.unitCost),
    productId: item.productId,
    collectionProductId: item.collectionProductId,
    costItems: null,
    extraCost: 0,
    colorName: item.colorName,
    colorHex: item.colorHex,
  };
}

/**
 * As cores que a linha pode escolher: as do produto hoje, mais a que já está
 * gravada se ela saiu do produto depois — um pedido antigo não perde a cor.
 */
export function colorsForDraft(draft: OrderItemDraft, options: OrderPickOption[]) {
  const colors = draft.productId
    ? (options.find((o) => o.productId === draft.productId)?.colors ?? [])
    : [];
  const saved = draft.colorName?.trim().toLowerCase();
  if (saved && !colors.some((c) => c.name.trim().toLowerCase() === saved)) {
    return [...colors, { name: draft.colorName!, hex: draft.colorHex ?? "#cccccc" }];
  }
  return colors;
}

/** Linha de um produto com cores e nenhuma escolhida. */
export function needsColor(draft: OrderItemDraft, options: OrderPickOption[]) {
  return !draft.colorName && colorsForDraft(draft, options).length > 0;
}

/** Preço, custo e quantidade já resolvidos de uma linha. */
export function resolveDraft(draft: OrderItemDraft, hourlyRate: number | null) {
  const quantity = Math.max(1, Number(draft.quantity) || 0);
  const unitPrice = Number(draft.unitPrice) || 0;

  if (draft.costItems) {
    const breakdown = buildCostBreakdown(draft.costItems, {
      hourlyRate,
      extra: draft.extraCost,
    });
    return {
      quantity,
      unitPrice,
      unitCost: totalCostAt(breakdown, unitPrice),
      known: hasCostData(draft.costItems, draft.extraCost),
    };
  }

  return {
    quantity,
    unitPrice,
    unitCost: Number(draft.unitCost) || 0,
    known: draft.unitCost !== "",
  };
}

export function draftTotals(drafts: OrderItemDraft[], hourlyRate: number | null) {
  return drafts.reduce(
    (acc, draft) => {
      const { quantity, unitPrice, unitCost } = resolveDraft(draft, hourlyRate);
      acc.total += quantity * unitPrice;
      acc.cost += quantity * unitCost;
      return acc;
    },
    { total: 0, cost: 0 },
  );
}

const field =
  "rounded-md border border-border px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-accent";

function Picker({
  options,
  collectionId,
  onPick,
  onClose,
}: {
  options: OrderPickOption[];
  collectionId: string;
  onPick: (option: OrderPickOption) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const term = query.trim().toLowerCase();
    const matches = options.filter((o) =>
      term ? `${o.label} ${o.sublabel}`.toLowerCase().includes(term) : true,
    );
    // As peças da coleção escolhida no pedido vêm primeiro: num pedido de uma
    // coleção, é quase sempre delas que a pessoa está falando.
    return [
      {
        title: "Peças desta coleção",
        items: collectionId
          ? matches.filter((o) => o.collectionId === collectionId)
          : [],
      },
      { title: "Catálogo", items: matches.filter((o) => o.collectionId === null) },
      {
        title: "Outras coleções",
        items: matches.filter(
          (o) => o.collectionId !== null && o.collectionId !== collectionId,
        ),
      },
    ].filter((group) => group.items.length > 0);
  }, [options, query, collectionId]);

  return (
    <Modal
      title={"Adicionar item"}
      size="md"
      onClose={onClose}
    >

      <div className="flex items-center gap-2 rounded-md border border-border px-3">
        <Search size={14} className="shrink-0 text-text-secondary" />
        <input
          autoFocus
          placeholder="Buscar produto ou peça..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full py-1.5 text-sm outline-none"
        />
      </div>

      <div className="-mx-1 flex flex-col gap-3 overflow-y-auto px-1">
        {groups.length === 0 ? (
          <p className="py-4 text-sm text-text-secondary">Nada encontrado.</p>
        ) : (
          groups.map((group) => (
            <div key={group.title} className="flex flex-col">
              <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary/70">
                {group.title}
              </p>
              {group.items.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => onPick(option)}
                  className="flex items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-hover"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-text-primary">
                      {option.label}
                    </span>
                    <span className="block truncate text-xs text-text-secondary">
                      {option.sublabel}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm text-text-secondary">
                    {option.unitPrice === null
                      ? "—"
                      : formatCurrencyBRL(option.unitPrice)}
                  </span>
                </button>
              ))}
            </div>
          ))
        )}
      </div>
    </Modal>
  );
}

export function OrderItemsEditor({
  drafts,
  setDrafts,
  options,
  collectionId,
  hourlyRate,
  targetMargin,
}: {
  drafts: OrderItemDraft[];
  setDrafts: (next: OrderItemDraft[]) => void;
  options: OrderPickOption[];
  collectionId: string;
  hourlyRate: number | null;
  targetMargin: number;
}) {
  const [picking, setPicking] = useState(false);

  function patch(key: string, changes: Partial<OrderItemDraft>) {
    setDrafts(drafts.map((d) => (d.key === key ? { ...d, ...changes } : d)));
  }

  // "+ outra cor": a mesma peça numa linha nova logo abaixo, sem cor ainda —
  // 2 brancas e 1 rosa são duas linhas, cada uma com sua quantidade.
  function addAnotherColor(draft: OrderItemDraft) {
    const index = drafts.findIndex((d) => d.key === draft.key);
    const copy: OrderItemDraft = {
      ...draft,
      key: nextKey(),
      quantity: "1",
      colorName: null,
      colorHex: null,
    };
    setDrafts([...drafts.slice(0, index + 1), copy, ...drafts.slice(index + 1)]);
  }

  const missingColor = drafts.filter((d) => needsColor(d, options)).length;
  const totals = draftTotals(drafts, hourlyRate);
  const profit = totals.total - totals.cost;
  const margin = totals.total > 0 ? (profit / totals.total) * 100 : null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-text-secondary">Itens do pedido</p>
        <div className="flex gap-1">
          <Button
            variant="secondary"
            onClick={() => setPicking(true)}
            className="px-2 py-1 text-xs"
          >
            <Plus size={13} />
            Do catálogo
          </Button>
          <Button
            variant="ghost"
            onClick={() => setDrafts([...drafts, emptyItemDraft()])}
            className="px-2 py-1 text-xs"
          >
            Item avulso
          </Button>
        </div>
      </div>

      {drafts.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-3 py-3 text-xs text-text-secondary">
          Nenhum item ainda. Puxe do catálogo para o total e o lucro saírem
          sozinhos.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {drafts.map((draft) => {
            const { quantity, unitPrice, unitCost, known } = resolveDraft(
              draft,
              hourlyRate,
            );
            const lineTotal = quantity * unitPrice;
            const lineMargin =
              known && unitPrice > 0 ? ((unitPrice - unitCost) / unitPrice) * 100 : null;

            const colors = colorsForDraft(draft, options);

            return (
              <li key={draft.key} className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  placeholder="Item"
                  value={draft.name}
                  onChange={(e) => patch(draft.key, { name: e.target.value })}
                  // Largura mínima: no modal estreito o nome era espremido até
                  // sumir, porque quantidade e preço ocupavam a linha inteira.
                  className={`${field} min-w-44 flex-1`}
                />
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={draft.quantity}
                  onChange={(e) => patch(draft.key, { quantity: e.target.value })}
                  className={`${field} w-14`}
                  aria-label="Quantidade"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Preço"
                  value={draft.unitPrice}
                  onChange={(e) => patch(draft.key, { unitPrice: e.target.value })}
                  className={`${field} w-24`}
                  aria-label="Preço unitário"
                />
                {draft.costItems ? (
                  <span
                    className="w-24 text-right text-xs text-text-secondary"
                    title="Custo calculado pela composição do produto"
                  >
                    custo {formatCurrencyBRL(unitCost)}
                  </span>
                ) : (
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Custo"
                    value={draft.unitCost}
                    onChange={(e) => patch(draft.key, { unitCost: e.target.value })}
                    className={`${field} w-24`}
                    aria-label="Custo unitário"
                  />
                )}
                <span className="w-20 text-right text-sm text-text-primary">
                  {formatCurrencyBRL(lineTotal)}
                </span>
                <span
                  className={cn(
                    "w-10 text-right text-xs font-medium",
                    marginTone(lineMargin, targetMargin),
                  )}
                >
                  {lineMargin === null ? "—" : `${lineMargin.toFixed(0)}%`}
                </span>
                <IconButton
                  onClick={() => setDrafts(drafts.filter((d) => d.key !== draft.key))}
                  aria-label={`Remover ${draft.name || "item"}`}
                  tone="danger"
                  className="hover:bg-danger-soft-bg"
                >
                  <Trash2 size={15} />
                </IconButton>
              </div>
              {colors.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 pl-1">
                  {colors.map((color) => {
                    const selected =
                      draft.colorName?.trim().toLowerCase() === color.name.trim().toLowerCase();
                    return (
                      <button
                        key={color.name}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          patch(
                            draft.key,
                            selected
                              ? { colorName: null, colorHex: null }
                              : { colorName: color.name, colorHex: color.hex },
                          )
                        }
                        className={cn(
                          "flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs transition-colors",
                          selected
                            ? "border-accent bg-accent/10 font-medium text-text-primary"
                            : "border-border text-text-secondary hover:bg-hover",
                        )}
                      >
                        <ColorDot hex={color.hex} size={10} />
                        {color.name}
                      </button>
                    );
                  })}
                  {!draft.colorName && (
                    <span className="rounded-full bg-warning-soft-bg px-2 py-0.5 text-xs font-medium text-warning-soft-text">
                      Cor a definir
                    </span>
                  )}
                  {colors.length > 1 && (
                    <button
                      type="button"
                      onClick={() => addAnotherColor(draft)}
                      className="px-1.5 text-xs text-text-secondary hover:text-accent-ink"
                    >
                      + outra cor
                    </button>
                  )}
                </div>
              )}
              </li>
            );
          })}
        </ul>
      )}

      {missingColor > 0 && (
        <p className="text-xs text-warning">
          {missingColor === 1
            ? "1 item está com a cor a definir."
            : `${missingColor} itens estão com a cor a definir.`}{" "}
          Dá para salvar assim e escolher depois.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg bg-hover px-3 py-2 text-sm">
        <span className="font-medium text-text-primary">
          Total {formatCurrencyBRL(totals.total)}
        </span>
        <span className="text-text-secondary">Custo {formatCurrencyBRL(totals.cost)}</span>
        <span className={cn("font-medium", marginTone(margin, targetMargin))}>
          Lucro {formatCurrencyBRL(profit)}
          {margin !== null && ` · ${margin.toFixed(0)}%`}
        </span>
      </div>

      {picking && (
        <Picker
          options={options}
          collectionId={collectionId}
          onClose={() => setPicking(false)}
          onPick={(option) => {
            setPicking(false);
            setDrafts([...drafts, draftFromOption(option)]);
          }}
        />
      )}
    </div>
  );
}
