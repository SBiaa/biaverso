"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, ImagePlus, MoreHorizontal, Trash2 } from "lucide-react";
import {
  Card,
  confirmAction,
  ErrorNote,
  InlineEdit,
  notify,
  SaveStatus,
  useSaveStatus,
} from "@/components/ui";
import { api, errorMessage } from "@/lib/client-api";
import { resizeProductPhoto } from "@/lib/client-photo";
import { cn, formatCurrencyBRL } from "@/lib/utils";
import type { BusinessOption, ProductFormValues } from "./ProductFormModal";
import { ProductColors, type ProductColorData } from "./ProductColors";

/** Os números do resumo, calculados no servidor. */
export type ProductSummary = {
  price: number | null;
  /** Nula quando ainda não há custo cadastrado: "100% de margem" seria mentira. */
  margin: number | null;
  targetMargin: number;
  marginTone: string;
  unitsSold: number;
  collections: number;
};

type Editable = Pick<
  ProductFormValues,
  "name" | "description" | "notes" | "category" | "businessId" | "active" | "imageUrl"
>;

export function ProductHeader({
  product,
  colors: initialColors,
  summary,
  businesses,
  categories,
}: {
  product: ProductFormValues;
  colors: ProductColorData[];
  summary: ProductSummary;
  businesses: BusinessOption[];
  categories: string[];
}) {
  const router = useRouter();
  const { state, track } = useSaveStatus();
  // Cópia local: o texto salvo aparece na hora, sem piscar o valor antigo
  // enquanto a página recarrega do servidor.
  const [values, setValues] = useState<Editable>(product);
  const [colors, setColors] = useState(initialColors);
  const [selectedColorId, setSelectedColorId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedColor = colors.find((c) => c.id === selectedColorId) ?? null;

  async function save(data: Partial<Editable>) {
    await track(api.patch(`/api/products/${product.id}`, data));
    setValues((prev) => ({ ...prev, ...data }));
    router.refresh();
  }

  // Salvar que não vem de um InlineEdit (etiquetas, status): o erro vira aviso.
  async function saveQuietly(data: Partial<Editable>) {
    try {
      await save(data);
    } catch (e) {
      notify(errorMessage(e), "error");
    }
  }

  async function uploadPhoto(file: File) {
    try {
      const imageUrl = await resizeProductPhoto(file);
      if (selectedColor) {
        const color = await track(
          api.patch<ProductColorData>(
            `/api/products/${product.id}/colors/${selectedColor.id}`,
            { imageUrl },
          ),
        );
        setColors((prev) => prev.map((c) => (c.id === color.id ? color : c)));
        // A API usa a primeira foto de cor como principal de produto sem foto.
        if (!values.imageUrl) setValues((prev) => ({ ...prev, imageUrl }));
        router.refresh();
      } else {
        await save({ imageUrl });
      }
    } catch (e) {
      notify(errorMessage(e), "error");
    }
  }

  async function removePhoto() {
    try {
      if (selectedColor) {
        const color = await track(
          api.patch<ProductColorData>(
            `/api/products/${product.id}/colors/${selectedColor.id}`,
            { imageUrl: null },
          ),
        );
        setColors((prev) => prev.map((c) => (c.id === color.id ? color : c)));
      } else {
        await save({ imageUrl: null });
      }
    } catch (e) {
      notify(errorMessage(e), "error");
    }
  }

  async function handleDuplicate() {
    setMenuOpen(false);
    setBusy(true);
    setError(null);
    try {
      const copy = await api.post<{ id: string }>(`/api/products/${product.id}/duplicate`, {});
      router.push(`/produtos/${copy.id}`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  async function handleDelete() {
    setMenuOpen(false);
    const confirmed = await confirmAction({
      title: `Excluir "${values.name}" da central?`,
      destructive: true,
    });
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    try {
      await api.delete(`/api/products/${product.id}`);
      router.push("/produtos");
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-5 md:flex-row md:items-start md:gap-7">
      <div className="flex w-full flex-col gap-4 md:w-[260px] md:shrink-0">
        <PhotoBox
          src={selectedColor ? (selectedColor.imageUrl ?? null) : values.imageUrl}
          fallback={selectedColor && !selectedColor.imageUrl ? values.imageUrl : null}
          colorName={selectedColor?.name ?? null}
          onFile={uploadPhoto}
          onRemove={removePhoto}
        />
        <ProductColors
          productId={product.id}
          colors={colors}
          selectedId={selectedColorId}
          onSelect={setSelectedColorId}
          onChange={(next) => {
            setColors(next);
            router.refresh();
          }}
          track={track}
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1 text-2xl font-semibold text-text-primary">
            <InlineEdit
              value={values.name}
              ariaLabel="Nome do produto"
              wrap
              onSave={(name) => save({ name })}
            />
          </div>
          <SaveStatus state={state} className="mt-2 shrink-0" />
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              disabled={busy}
              aria-label="Mais ações"
              aria-expanded={menuOpen}
              className="flex size-9 items-center justify-center rounded-lg border border-border text-text-secondary hover:bg-hover hover:text-text-primary disabled:opacity-50"
            >
              <MoreHorizontal size={16} />
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-full z-30 mt-1 w-44 rounded-lg border border-border bg-surface p-1 shadow-md">
                  <button
                    type="button"
                    onClick={handleDuplicate}
                    className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm hover:bg-hover"
                  >
                    <Copy size={14} />
                    Duplicar
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm text-danger hover:bg-danger-soft-bg"
                  >
                    <Trash2 size={14} />
                    Excluir
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CategoryChip
            value={values.category}
            categories={categories}
            onSave={(category) => saveQuietly({ category })}
          />
          <label
            className={cn(chipClass, "relative cursor-pointer")}
            title="Para qual negócio é este produto"
          >
            {businesses.find((b) => b.id === values.businessId)?.name ?? "Todos os negócios"}
            <select
              value={values.businessId ?? ""}
              onChange={(e) => saveQuietly({ businessId: e.target.value || null })}
              aria-label="Negócio do produto"
              className="absolute inset-0 cursor-pointer opacity-0"
            >
              <option value="">Todos os negócios</option>
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => saveQuietly({ active: !values.active })}
            title={values.active ? "Clique para inativar" : "Clique para reativar"}
            className={cn(
              chipClass,
              values.active
                ? "border-transparent bg-success-soft-bg text-success-soft-text"
                : "border-transparent bg-hover text-text-secondary",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "size-1.5 rounded-full",
                values.active ? "bg-success" : "bg-text-secondary",
              )}
            />
            {values.active ? "Ativo" : "Inativo"}
          </button>
        </div>

        <div className="text-sm leading-relaxed text-text-primary">
          <InlineEdit
            value={values.description ?? ""}
            ariaLabel="Descrição"
            placeholder="Adicionar uma descrição — o que é, material, tamanho…"
            multiline
            wrap
            allowEmpty
            onSave={(description) => save({ description: description || null })}
            className="w-full"
          />
        </div>

        <div className="flex flex-col gap-1">
          <p className="text-xs font-medium text-text-secondary">Nota interna</p>
          <div className="text-sm text-text-secondary">
            <InlineEdit
              value={values.notes ?? ""}
              ariaLabel="Nota interna"
              placeholder="Só você vê: fornecedor, cuidados, ideias…"
              multiline
              wrap
              allowEmpty
              onSave={(notes) => save({ notes: notes || null })}
              className="w-full"
            />
          </div>
        </div>

        <SummaryStrip summary={summary} />
        <ErrorNote message={error} />
        <p className="text-xs text-text-secondary">
          Clique em qualquer texto para editar. Enter salva; na descrição e na nota,
          Ctrl+Enter.
        </p>
      </div>
    </Card>
  );
}

const chipClass =
  "inline-flex h-7 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium text-text-primary transition-colors hover:bg-hover";

function CategoryChip({
  value,
  categories,
  onSave,
}: {
  value: string | null;
  categories: string[];
  onSave: (category: string | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");

  function commit() {
    setEditing(false);
    const next = draft.trim();
    if (next !== (value ?? "")) onSave(next || null);
  }

  if (editing) {
    return (
      <>
        <input
          autoFocus
          list="product-header-categories"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") {
              setDraft(value ?? "");
              setEditing(false);
            }
          }}
          placeholder="Categoria"
          aria-label="Categoria"
          className="h-7 w-36 rounded-full border border-accent bg-surface px-3 text-xs outline-none focus:ring-2 focus:ring-accent"
        />
        <datalist id="product-header-categories">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setDraft(value ?? "");
        setEditing(true);
      }}
      title="Trocar a categoria"
      className={cn(chipClass, !value && "border-dashed text-text-secondary")}
    >
      {value ?? "+ Categoria"}
    </button>
  );
}

/**
 * A foto grande. Aceita clicar, arrastar um arquivo para cima ou colar (Ctrl+V)
 * uma imagem copiada — print, foto do WhatsApp Web, imagem de um site.
 */
function PhotoBox({
  src,
  fallback,
  colorName,
  onFile,
  onRemove,
}: {
  src: string | null;
  /** A foto principal, mostrada apagada quando a cor escolhida não tem a dela. */
  fallback: string | null;
  colorName: string | null;
  onFile: (file: File) => Promise<void>;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);

  async function take(file: File | null | undefined) {
    if (!file || !file.type.startsWith("image/")) return;
    setLoading(true);
    await onFile(file);
    setLoading(false);
  }

  // Colar vale na página toda, menos quando ela está escrevendo num campo —
  // aí o Ctrl+V é do texto.
  const onPastedFile = useEffectEvent((file: File) => void take(file));
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable=true]")) return;
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
      if (!file) return;
      e.preventDefault();
      onPastedFile(file);
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  const shown = src ?? fallback;

  return (
    <div className="flex flex-col gap-1.5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void take(e.dataTransfer.files[0]);
        }}
        className={cn(
          "group relative aspect-square w-full overflow-hidden rounded-xl border bg-hover",
          dragging ? "border-2 border-dashed border-accent" : "border-border",
        )}
      >
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shown}
            alt={colorName ? `Foto na cor ${colorName}` : "Foto do produto"}
            className={cn("h-full w-full object-cover", !src && "opacity-40")}
          />
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center text-sm text-text-secondary hover:text-accent-ink"
          >
            <ImagePlus size={28} />
            <span className="font-medium">
              {colorName ? `Adicionar foto da cor ${colorName}` : "Adicionar foto"}
            </span>
            <span className="text-xs">Clique, arraste ou cole (Ctrl+V)</span>
          </button>
        )}

        {shown && !src && colorName && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-sm font-medium text-text-primary"
          >
            <ImagePlus size={24} />
            Adicionar foto da cor {colorName}
          </button>
        )}

        {src && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-surface/90 px-3 py-1.5 text-xs font-medium text-text-primary shadow-sm backdrop-blur hover:bg-surface"
          >
            Trocar foto
          </button>
        )}

        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-surface/70 text-sm text-text-secondary">
            Enviando…
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-text-secondary">
        <span>{colorName ? `Foto da cor ${colorName}` : "Foto principal"}</span>
        {src && (
          <button type="button" onClick={onRemove} className="hover:text-danger">
            Remover foto
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          void take(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function SummaryStrip({ summary }: { summary: ProductSummary }) {
  const cells = [
    {
      label: "Preço",
      value: summary.price === null ? "—" : formatCurrencyBRL(summary.price),
      href: "#preco",
    },
    {
      label: "Margem",
      value: summary.margin === null ? "—" : `${Math.round(summary.margin)}%`,
      tone: summary.marginTone,
      hint: `meta ${summary.targetMargin}%`,
      href: "#preco",
    },
    { label: "Vendidas", value: String(summary.unitsSold), href: "#vendas" },
    { label: "Em coleções", value: String(summary.collections), href: "#onde" },
  ];

  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-border sm:grid-cols-4">
      {cells.map((cell, i) => (
        <a
          key={cell.label}
          href={cell.href}
          className={cn(
            "flex flex-col gap-0.5 px-4 py-3 transition-colors hover:bg-hover",
            i > 0 && "sm:border-l sm:border-border",
            i % 2 === 1 && "border-l border-border",
            i >= 2 && "border-t border-border sm:border-t-0",
          )}
        >
          <span className="text-xs text-text-secondary">{cell.label}</span>
          <span className={cn("text-lg font-semibold text-text-primary", cell.tone)}>
            {cell.value}
            {cell.hint && (
              <span className="ml-1.5 text-xs font-normal text-text-secondary">
                {cell.hint}
              </span>
            )}
          </span>
        </a>
      ))}
    </div>
  );
}
