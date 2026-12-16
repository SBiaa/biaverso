/** Barra fina de progresso (0–100) dos cards da visão geral do negócio. */
export function ProgressBar({ value, color }: { value: number; color?: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-hover">
      <div
        className="h-full rounded-full bg-accent"
        style={{ width: `${value}%`, ...(color ? { backgroundColor: color } : {}) }}
      />
    </div>
  );
}
