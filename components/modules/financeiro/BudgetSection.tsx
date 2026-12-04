"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, Plus, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  CardTitle,
  confirmAction,
  ErrorNote,
  Field,
  fieldClass,
  IconButton,
  InlineEdit,
  Modal,
  ModalActions,
  notify,
} from "@/components/ui";
import { api, errorMessage } from "@/lib/client-api";
import { transactionCategoryLabels } from "@/lib/labels";
import { utcDate } from "@/lib/finance-calc";
import type { PlanBudgetItem } from "@/lib/finance";
import { cn, formatCurrencyBRL, formatDateBR, todayUtc } from "@/lib/utils";

// Pagamento de fatura não é gasto do orçamento: já entra pela projeção do cartão.
const categoryOptions = Object.keys(transactionCategoryLabels).filter(
  (c) => c !== "CARTAO_CREDITO" && c !== "RECEITA_VENDA",
);

type Business = { id: string; name: string };

/** "1.234,56", "1234.56" ou "R$ 300" viram número; texto sem número vira null. */
function parseMoney(raw: string): number | null {
  const cleaned = raw.replace(/[^\d,.-]/g, "");
  if (!cleaned) return null;
  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned;
  const value = Number(normalized);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/**
 * Orçamento do mês: quanto foi separado para cada coisa sem vencimento fixo
 * (mercado, gasto pessoal, presentes, pagar uma dívida) e quanto já saiu.
 *
 * O que ainda não foi gasto continua reservado — por isso a sobra prevista do
 * mês já desconta o orçamento inteiro, não só o que foi lançado.
 */
export function BudgetSection({
  items,
  plannedTotal,
  spentTotal,
  remainingTotal,
  businesses,
  month,
  year,
}: {
  items: PlanBudgetItem[];
  plannedTotal: number;
  spentTotal: number;
  remainingTotal: number;
  businesses: Business[];
  month: number;
  year: number;
}) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [copying, setCopying] = useState(false);

  async function copyPrevious() {
    setCopying(true);
    try {
      const { copied } = await api.post<{ copied: number }>(
        "/api/budget-items/copiar",
        { month, year },
      );
      router.refresh();
      notify(
        copied > 0
          ? `${copied} ${copied === 1 ? "linha copiada" : "linhas copiadas"}.`
          : "O mês anterior não tem nada novo para copiar.",
      );
    } catch (e) {
      notify(errorMessage(e));
    } finally {
      setCopying(false);
    }
  }

  return (
    <Card>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <CardTitle>Orçamento do mês</CardTitle>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={copyPrevious} disabled={copying}>
            {copying ? "Copiando..." : "Copiar do mês anterior"}
          </Button>
          <Button variant="secondary" onClick={() => setAdding(true)}>
            <Plus size={16} /> Adicionar linha
          </Button>
        </div>
      </div>
      <p className="mb-3 text-xs text-text-secondary">
        Quanto você separou para cada coisa que não tem dia certo para pagar.
        Use &quot;+ gasto&quot; quando o dinheiro sair. O que ainda não foi
        gasto continua reservado e já sai da sobra do mês.
      </p>

      {items.length === 0 ? (
        <p className="text-sm text-text-secondary">
          Nada separado para este mês ainda.
        </p>
      ) : (
        <>
          <ul className="flex flex-col divide-y divide-border">
            {items.map((item) => (
              <BudgetRow
                key={item.id}
                item={item}
                month={month}
                year={year}
              />
            ))}
          </ul>
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3 text-sm">
            <div>
              <p className="text-xs text-text-secondary">Separado</p>
              <p className="font-semibold text-text-primary">
                {formatCurrencyBRL(plannedTotal)}
              </p>
            </div>
            <div>
              <p className="text-xs text-text-secondary">Já gasto</p>
              <p className="font-semibold text-danger">
                {formatCurrencyBRL(spentTotal)}
              </p>
            </div>
            <div>
              <p className="text-xs text-text-secondary">Ainda reservado</p>
              <p className="font-semibold text-text-primary">
                {formatCurrencyBRL(remainingTotal)}
              </p>
            </div>
          </div>
        </>
      )}

      {adding && (
        <AddBudgetItemModal
          businesses={businesses}
          month={month}
          year={year}
          onClose={() => setAdding(false)}
        />
      )}
    </Card>
  );
}

function BudgetRow({
  item,
  month,
  year,
}: {
  item: PlanBudgetItem;
  month: number;
  year: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [spending, setSpending] = useState(false);

  const over = item.spent > item.planned;
  const ratio = item.planned > 0 ? Math.min(item.spent / item.planned, 1) : 1;

  async function save(data: Record<string, unknown>) {
    await api.patch(`/api/budget-items/${item.id}`, data);
    router.refresh();
  }

  async function remove() {
    const ok = await confirmAction({
      title: `Apagar "${item.name}" do orçamento?`,
      description:
        item.spends.length > 0
          ? "Os gastos já lançados nela continuam no caixa e passam para \"outras saídas\"."
          : "A linha some deste mês.",
      confirmLabel: "Apagar",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/api/budget-items/${item.id}`);
      router.refresh();
    } catch (e) {
      notify(errorMessage(e));
    }
  }

  async function removeSpend(id: string) {
    const ok = await confirmAction({
      title: "Apagar este gasto?",
      description: "Ele sai do caixa e o valor volta a ficar reservado.",
      confirmLabel: "Apagar",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/api/transactions/${id}`);
      router.refresh();
    } catch (e) {
      notify(errorMessage(e));
    }
  }

  return (
    <li className="group py-2.5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Esconder gastos" : "Ver gastos"}
          aria-expanded={open}
          className="-m-2 flex size-9 shrink-0 items-center justify-center rounded-full text-text-secondary hover:bg-hover"
        >
          {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </button>
        <div className="min-w-0 flex-1">
          <InlineEdit
            value={item.name}
            onSave={(name) => save({ name })}
            ariaLabel="Nome da linha"
            className="text-sm text-text-primary"
          />
          <p className="text-xs text-text-secondary">
            {transactionCategoryLabels[item.category]}
            {item.business ? ` · ${item.business.name}` : ""}
          </p>
        </div>
        <div className="text-right text-sm">
          <p className={cn("font-medium", over ? "text-danger" : "text-text-primary")}>
            {formatCurrencyBRL(item.spent)}{" "}
            <span className="font-normal text-text-secondary">de</span>
          </p>
          <InlineEdit
            value={formatCurrencyBRL(item.planned)}
            onSave={async (raw) => {
              const planned = parseMoney(raw);
              if (planned === null) throw new Error("Valor inválido.");
              await save({ planned });
            }}
            ariaLabel="Valor separado"
            className="text-xs text-text-secondary"
          />
        </div>
        <Button
          variant="ghost"
          className="min-h-9 px-2 text-xs"
          onClick={() => setSpending(true)}
        >
          + gasto
        </Button>
        <IconButton tone="danger" revealOnHover title="Apagar linha" onClick={remove}>
          <Trash2 size={14} />
        </IconButton>
      </div>

      <div className="mt-2 ml-7 h-1.5 overflow-hidden rounded-full bg-hover-strong">
        <div
          className={cn("h-full rounded-full", over ? "bg-danger-solid-bg" : "bg-accent")}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
      <p className="mt-1 ml-7 text-xs text-text-secondary">
        {over
          ? `Passou ${formatCurrencyBRL(item.spent - item.planned)} do separado`
          : `Faltam ${formatCurrencyBRL(item.remaining)}`}
      </p>

      {open && (
        <ul className="mt-2 ml-7 flex flex-col gap-1">
          {item.notes && (
            <li className="text-xs text-text-secondary">{item.notes}</li>
          )}
          {item.spends.length === 0 ? (
            <li className="text-xs text-text-secondary">
              Nenhum gasto lançado ainda.
            </li>
          ) : (
            item.spends.map((spend) => (
              <li
                key={spend.id}
                className="group/spend flex items-center justify-between gap-2 text-xs"
              >
                <span className="text-text-secondary">
                  {formatDateBR(new Date(spend.date))} · {spend.name}
                </span>
                <span className="flex items-center gap-1">
                  <span className="text-danger">{formatCurrencyBRL(spend.amount)}</span>
                  <IconButton
                    tone="danger"
                    title="Apagar gasto"
                    onClick={() => removeSpend(spend.id)}
                  >
                    <Trash2 size={12} />
                  </IconButton>
                </span>
              </li>
            ))
          )}
        </ul>
      )}

      {spending && (
        <AddSpendModal
          item={item}
          month={month}
          year={year}
          onClose={() => setSpending(false)}
        />
      )}
    </li>
  );
}

function AddBudgetItemModal({
  businesses,
  month,
  year,
  onClose,
}: {
  businesses: Business[];
  month: number;
  year: number;
  onClose: () => void;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    planned: "",
    category: "OUTRO",
    businessId: "",
    notes: "",
  });

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  const planned = parseMoney(form.planned);
  const valid = !!form.name.trim() && planned !== null;

  async function handleSubmit() {
    if (!valid) return;
    setSaving(true);
    setError(null);
    try {
      await api.post("/api/budget-items", {
        month,
        year,
        name: form.name,
        planned,
        category: form.category,
        businessId: form.businessId || null,
        notes: form.notes || null,
      });
      router.refresh();
      notify("Salvo.");
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Nova linha do orçamento" onClose={onClose} onSubmit={handleSubmit} size="md">
      <Field label="Para quê">
        <input
          placeholder="Ex.: mercado, presentes de Natal"
          value={form.name}
          onChange={(e) => update("name", e.target.value)}
          className={fieldClass}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Quanto separar (R$)">
          <input
            inputMode="decimal"
            placeholder="0,00"
            value={form.planned}
            onChange={(e) => update("planned", e.target.value)}
            className={fieldClass}
          />
        </Field>
        <Field label="Categoria">
          <select
            value={form.category}
            onChange={(e) => update("category", e.target.value)}
            className={fieldClass}
          >
            {categoryOptions.map((c) => (
              <option key={c} value={c}>
                {transactionCategoryLabels[c]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="De quem é">
        <select
          value={form.businessId}
          onChange={(e) => update("businessId", e.target.value)}
          className={fieldClass}
        >
          <option value="">Pessoal/Casa</option>
          {businesses.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Notas (opcional)">
        <input
          value={form.notes}
          onChange={(e) => update("notes", e.target.value)}
          className={fieldClass}
        />
      </Field>
      <ErrorNote message={error} />
      <ModalActions>
        <Button type="submit" disabled={saving || !valid}>
          {saving ? "Salvando..." : "Salvar"}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
      </ModalActions>
    </Modal>
  );
}

function AddSpendModal({
  item,
  month,
  year,
  onClose,
}: {
  item: PlanBudgetItem;
  month: number;
  year: number;
  onClose: () => void;
}) {
  const router = useRouter();
  const today = todayUtc();
  const sameMonth =
    today.getUTCMonth() + 1 === month && today.getUTCFullYear() === year;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    amount: item.remaining > 0 ? String(item.remaining).replace(".", ",") : "",
    day: String(sameMonth ? today.getUTCDate() : 1),
    name: "",
  });

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  const amount = parseMoney(form.amount);
  const valid = amount !== null && amount > 0;

  async function handleSubmit() {
    if (!valid) return;
    setSaving(true);
    setError(null);
    try {
      await api.post(`/api/budget-items/${item.id}/gasto`, {
        amount,
        date: utcDate(year, month, Math.max(Number(form.day) || 1, 1)).toISOString(),
        name: form.name || null,
      });
      router.refresh();
      notify("Gasto lançado.");
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={`Gasto em "${item.name}"`} onClose={onClose} onSubmit={handleSubmit} size="sm">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Valor (R$)">
          <input
            inputMode="decimal"
            placeholder="0,00"
            value={form.amount}
            onChange={(e) => update("amount", e.target.value)}
            className={fieldClass}
          />
        </Field>
        <Field label="Dia do mês">
          <input
            type="number"
            min={1}
            max={31}
            value={form.day}
            onChange={(e) => update("day", e.target.value)}
            className={fieldClass}
          />
        </Field>
      </div>
      <Field label="O que foi (opcional)">
        <input
          placeholder={item.name}
          value={form.name}
          onChange={(e) => update("name", e.target.value)}
          className={fieldClass}
        />
      </Field>
      <p className="text-xs text-text-secondary">
        Entra no caixa como saída, na categoria{" "}
        {transactionCategoryLabels[item.category].toLowerCase()}.
      </p>
      <ErrorNote message={error} />
      <ModalActions>
        <Button type="submit" disabled={saving || !valid}>
          {saving ? "Salvando..." : "Lançar"}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
      </ModalActions>
    </Modal>
  );
}
