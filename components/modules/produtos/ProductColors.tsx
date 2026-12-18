"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { confirmAction, InlineEdit, notify } from "@/components/ui";
import { api, errorMessage } from "@/lib/client-api";
import { COLOR_PRESETS } from "@/lib/produtos";
import { cn } from "@/lib/utils";
import { ColorDot } from "./ColorDot";

export type ProductColorData = {
  id: string;
  name: string;
  hex: string;
  imageUrl: string | null;
};

/**
 * As cores do produto, embaixo da foto. Clicar numa cor mostra a foto dela e
 * abre o nome e o tom para editar; clicar de novo volta para a foto principal.
 */
export function ProductColors({
  productId,
  colors,
  selectedId,
  onSelect,
  onChange,
  track,
}: {
  productId: string;
  colors: ProductColorData[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onChange: (next: ProductColorData[]) => void;
  /** O "Salvando… / ✓ Salvo" do cabeçalho, para a cor usar o mesmo aviso. */
  track: <T>(work: Promise<T>) => Promise<T>;
}) {
  const [adding, setAdding] = useState(false);
  const [hexDraft, setHexDraft] = useState<string | null>(null);
  const selected = colors.find((c) => c.id === selectedId) ?? null;

  // Os tons prontos que ainda não estão no produto: oferecer "Preta" duas vezes
  // só criaria uma cor repetida para apagar depois.
  const used = new Set(colors.map((c) => c.name.trim().toLowerCase()));
  const presets = COLOR_PRESETS.filter((p) => !used.has(p.name.toLowerCase()));

  async function add(name: string, hex: string) {
    setAdding(false);
    try {
      const color = await track(
        api.post<ProductColorData>(`/api/products/${productId}/colors`, { name, hex }),
      );
      onChange([...colors, color]);
      onSelect(color.id);
    } catch (e) {
      notify(errorMessage(e), "error");
    }
  }

  async function patch(id: string, data: Partial<Pick<ProductColorData, "name" | "hex">>) {
    const color = await track(
      api.patch<ProductColorData>(`/api/products/${productId}/colors/${id}`, data),
    );
    onChange(colors.map((c) => (c.id === id ? color : c)));
  }

  async function saveHex() {
    if (!selected || !hexDraft || hexDraft === selected.hex) return setHexDraft(null);
    try {
      await patch(selected.id, { hex: hexDraft });
    } catch (e) {
      notify(errorMessage(e), "error");
    }
    setHexDraft(null);
  }

  async function remove(color: ProductColorData) {
    const confirmed = await confirmAction({
      title: `Remover a cor "${color.name}"?`,
      description: color.imageUrl
        ? "A foto desta cor vai junto. Pedidos já feitos continuam com a cor registrada."
        : "Pedidos já feitos continuam com a cor registrada.",
      destructive: true,
    });
    if (!confirmed) return;
    try {
      await track(api.delete(`/api/products/${productId}/colors/${color.id}`));
      onChange(colors.filter((c) => c.id !== color.id));
      onSelect(null);
    } catch (e) {
      notify(errorMessage(e), "error");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-text-secondary">
          Cores{colors.length > 0 && ` · ${colors.length}`}
        </p>
        {selected && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="text-xs text-text-secondary hover:text-accent-ink"
          >
            Ver foto principal
          </button>
        )}
      </div>

      <div className="relative flex flex-wrap items-center gap-1.5">
        {colors.map((color) => (
          <button
            key={color.id}
            type="button"
            onClick={() => onSelect(color.id === selectedId ? null : color.id)}
            title={color.name}
            aria-label={color.name}
            aria-pressed={color.id === selectedId}
            className={cn(
              "flex size-8 items-center justify-center rounded-full transition-shadow",
              color.id === selectedId
                ? "ring-2 ring-accent ring-offset-2 ring-offset-surface"
                : "hover:ring-2 hover:ring-border hover:ring-offset-1 hover:ring-offset-surface",
            )}
          >
            <ColorDot
              hex={color.id === selectedId && hexDraft ? hexDraft : color.hex}
              size={26}
            />
          </button>
        ))}

        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          aria-expanded={adding}
          className="flex h-8 items-center gap-1 rounded-full border border-dashed border-border px-2.5 text-xs text-text-secondary hover:border-accent hover:text-accent-ink"
        >
          <Plus size={12} />
          Cor
        </button>

        {adding && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setAdding(false)} />
            <div className="absolute left-0 top-full z-30 mt-1 w-64 rounded-lg border border-border bg-surface p-2 shadow-md">
              <p className="px-1 pb-1.5 text-xs text-text-secondary">
                Escolha um tom — dá para trocar o nome e a cor depois.
              </p>
              <div className="grid grid-cols-2 gap-0.5">
                {presets.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => add(preset.name, preset.hex)}
                    className="flex items-center gap-2 rounded px-1.5 py-1.5 text-left text-sm hover:bg-hover"
                  >
                    <ColorDot hex={preset.hex} />
                    {preset.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => add("Nova cor", "#cccccc")}
                  className="col-span-2 flex items-center gap-2 rounded px-1.5 py-1.5 text-left text-sm text-text-secondary hover:bg-hover"
                >
                  <Plus size={14} />
                  Outra cor
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {selected ? (
        <div className="flex items-center gap-2 rounded-lg bg-hover px-2 py-1.5">
          <label className="relative shrink-0" title="Trocar o tom">
            <ColorDot hex={hexDraft ?? selected.hex} size={20} />
            <input
              type="color"
              value={hexDraft ?? selected.hex}
              onChange={(e) => setHexDraft(e.target.value)}
              onBlur={saveHex}
              aria-label={`Tom da cor ${selected.name}`}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
          <div className="min-w-0 flex-1 text-sm font-medium text-text-primary">
            <InlineEdit
              value={selected.name}
              ariaLabel="Nome da cor"
              onSave={(name) => patch(selected.id, { name })}
            />
          </div>
          <button
            type="button"
            onClick={() => remove(selected)}
            title="Remover esta cor"
            aria-label={`Remover a cor ${selected.name}`}
            className="rounded p-1 text-text-secondary hover:bg-danger-soft-bg hover:text-danger"
          >
            <Trash2 size={14} />
          </button>
        </div>
      ) : (
        colors.length === 0 && (
          <p className="text-xs text-text-secondary">
            Cadastre as cores em que o produto existe. Cada uma pode ter a própria
            foto, e o pedido guarda a cor que a cliente escolheu.
          </p>
        )
      )}
    </div>
  );
}
