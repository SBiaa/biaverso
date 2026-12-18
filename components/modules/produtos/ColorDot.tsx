import { cn } from "@/lib/utils";

/** A bolinha de cor. A borda fina deixa a branca visível sobre fundo branco. */
export function ColorDot({
  hex,
  size = 14,
  className,
}: {
  hex: string | null;
  size?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block shrink-0 rounded-full border border-black/15",
        !hex && "border-dashed border-warning bg-transparent",
        className,
      )}
      style={{ width: size, height: size, backgroundColor: hex ?? undefined }}
    />
  );
}
