"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { AttentionBadge, Button, Card, CardTitle } from "@/components/ui";
import { cn, formatCurrencyBRL, formatDateBR } from "@/lib/utils";
import { ORDER_COLUMNS } from "@/lib/loja";
import { orderStatusLabels } from "@/lib/labels";
import { sumByColor } from "@/lib/produtos";
import { ColorDot } from "@/components/modules/produtos/ColorDot";
import {
  OrderModal,
  type CollectionOption,
  type OrderItemRecord,
  type OrderRecord,
} from "./OrderModal";
import type { OrderPickOption } from "./OrderItemsEditor";

/** Quantas linhas de item o card mostra antes do "+N itens". */
const MAX_CARD_ITEMS = 3;

/** O que ainda vai para a produção: pedido recebido ou já sendo feito. */
const TO_PRODUCE = new Set(["PENDENTE", "EM_PRODUCAO"]);

export type OrderCard = {
  record: OrderRecord;
  collectionName: string | null;
  overdue: boolean;
};

export function OrdersBoard({
  businessId,
  collections,
  orders,
  pickOptions,
  hourlyRate,
  targetMargin,
}: {
  businessId: string;
  collections: CollectionOption[];
  orders: OrderCard[];
  pickOptions: OrderPickOption[];
  hourlyRate: number | null;
  targetMargin: number;
}) {
  const [editing, setEditing] = useState<OrderRecord | null>(null);
  const [creating, setCreating] = useState(false);

  const canceled = orders.filter((o) => o.record.status === "CANCELADO");

  // Produto com cores: item sem cor ali é "cor a definir", não "sem cor".
  const productsWithColors = useMemo(
    () => new Set(pickOptions.filter((o) => o.colors.length > 0).map((o) => o.productId)),
    [pickOptions],
  );
  const needsColor = (item: OrderItemRecord) =>
    !item.colorName && !!item.productId && productsWithColors.has(item.productId);

  // "Para produzir": a mesma peça somada por cor em todos os pedidos abertos —
  // é a lista que vai para a bancada, não pedido por pedido.
  const toProduce = useMemo(() => {
    const groups = new Map<string, { name: string; items: OrderItemRecord[] }>();
    for (const order of orders) {
      if (!TO_PRODUCE.has(order.record.status)) continue;
      for (const item of order.record.items) {
        const key = item.name.trim().toLowerCase();
        const group = groups.get(key) ?? { name: item.name, items: [] };
        group.items.push(item);
        groups.set(key, group);
      }
    }
    return [...groups.values()]
      .map((group) => ({
        name: group.name,
        total: group.items.reduce((sum, item) => sum + item.quantity, 0),
        colors: sumByColor(group.items).sort((a, b) => b.quantity - a.quantity),
        pending: group.items.filter(needsColor).reduce((sum, item) => sum + item.quantity, 0),
      }))
      .sort((a, b) => b.total - a.total);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, productsWithColors]);

  return (
    <div className="flex flex-col gap-4">
      <Button onClick={() => setCreating(true)}>
        <Plus size={14} />
        Novo pedido
      </Button>

      {toProduce.length > 0 && (
        <Card className="flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <CardTitle>Para produzir</CardTitle>
            <span className="text-xs text-text-secondary">
              Pedidos pendentes e em produção, somados por peça e cor
            </span>
          </div>
          <ul className="flex flex-col divide-y divide-border">
            {toProduce.map((piece) => (
              <li
                key={piece.name}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-sm"
              >
                <span className="min-w-40 flex-1 font-medium text-text-primary">
                  {piece.total}× {piece.name}
                </span>
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {piece.colors.map((color) =>
                    color.name ? (
                      <span
                        key={color.name}
                        className="flex items-center gap-1.5 text-text-primary"
                      >
                        <ColorDot hex={color.hex} size={10} />
                        {color.quantity} {color.name}
                      </span>
                    ) : null,
                  )}
                  {piece.pending > 0 && (
                    <span className="rounded-full bg-warning-soft-bg px-2 py-0.5 text-xs font-medium text-warning-soft-text">
                      {piece.pending} cor a definir
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {ORDER_COLUMNS.map((column) => {
          const columnOrders = orders.filter((o) => o.record.status === column.key);
          return (
            <div key={column.key} className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold text-text-primary">
                {column.label}{" "}
                <span className="font-normal text-text-secondary">({columnOrders.length})</span>
              </h3>
              <div className="flex flex-col gap-2">
                {columnOrders.length === 0 ? (
                  <p className="text-xs text-text-secondary">Nada por aqui.</p>
                ) : (
                  columnOrders.map((order) => (
                    <Card
                      key={order.record.id}
                      onClick={() => setEditing(order.record)}
                      className={cn(
                        "flex cursor-pointer flex-col gap-1.5 p-3 transition-colors hover:bg-hover",
                        // Prazo estourado com o pedido ainda em aberto.
                        order.overdue && "border-danger bg-danger-soft-bg",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-text-primary">
                          {order.record.customerName}
                        </p>
                        {order.record.orderNumber && (
                          <span className="shrink-0 text-xs text-text-secondary">
                            #{order.record.orderNumber}
                          </span>
                        )}
                      </div>

                      {order.record.items.length === 0 ? (
                        <p className="text-xs text-text-secondary">Sem itens</p>
                      ) : (
                        <ul className="flex flex-col gap-0.5 text-xs text-text-secondary">
                          {order.record.items.slice(0, MAX_CARD_ITEMS).map((item) => (
                            <li key={item.id} className="flex items-center gap-1.5">
                              {item.colorName && <ColorDot hex={item.colorHex} size={9} />}
                              <span className="min-w-0 truncate">
                                {item.quantity}× {item.name}
                                {item.colorName && (
                                  <span className="text-text-primary"> · {item.colorName}</span>
                                )}
                                {needsColor(item) && (
                                  <span className="font-medium text-warning"> · cor a definir</span>
                                )}
                              </span>
                            </li>
                          ))}
                          {order.record.items.length > MAX_CARD_ITEMS && (
                            <li>+{order.record.items.length - MAX_CARD_ITEMS} itens</li>
                          )}
                        </ul>
                      )}

                      <div className="flex flex-wrap items-center gap-1">
                        <span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent-ink">
                          {formatCurrencyBRL(order.record.totalAmount)}
                        </span>
                        {order.record.totalCost > 0 && (
                          <span
                            className="rounded-full bg-border px-2 py-0.5 text-xs font-medium text-text-secondary"
                            title="Lucro depois do custo dos itens"
                          >
                            lucro{" "}
                            {formatCurrencyBRL(
                              order.record.totalAmount - order.record.totalCost,
                            )}
                          </span>
                        )}
                        {order.collectionName && (
                          <span className="rounded-full bg-border px-2 py-0.5 text-xs font-medium text-text-secondary">
                            {order.collectionName}
                          </span>
                        )}
                        {order.overdue && (
                          <AttentionBadge level="atrasado">
                            Atrasado
                          </AttentionBadge>
                        )}
                      </div>

                      {order.record.dueDate && (
                        <span
                          className={cn(
                            "text-xs",
                            order.overdue ? "font-medium text-danger" : "text-text-secondary",
                          )}
                        >
                          Entrega: {formatDateBR(new Date(order.record.dueDate))}
                        </span>
                      )}
                    </Card>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {canceled.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-text-primary">
            {orderStatusLabels.CANCELADO}{" "}
            <span className="font-normal text-text-secondary">({canceled.length})</span>
          </h3>
          <div className="flex flex-wrap gap-2">
            {canceled.map((order) => (
              <button
                key={order.record.id}
                type="button"
                onClick={() => setEditing(order.record)}
                className="rounded-full bg-border px-3 py-1 text-xs text-text-secondary line-through"
              >
                {order.record.customerName}
              </button>
            ))}
          </div>
        </div>
      )}

      {creating && (
        <OrderModal
          businessId={businessId}
          collections={collections}
          pickOptions={pickOptions}
          hourlyRate={hourlyRate}
          targetMargin={targetMargin}
          onClose={() => setCreating(false)}
        />
      )}
      {editing && (
        <OrderModal
          businessId={businessId}
          collections={collections}
          order={editing}
          pickOptions={pickOptions}
          hourlyRate={hourlyRate}
          targetMargin={targetMargin}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
