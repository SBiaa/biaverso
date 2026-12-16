import type { ReactNode } from "react";
import { Card } from "./Card";
import { cn } from "@/lib/utils";

type StatCardProps = {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  className?: string;
  valueClassName?: string;
};

const SIZE_CLASS = /^text-(xs|sm|base|lg|xl|[2-9]xl)$/;

export function StatCard({
  label,
  value,
  icon,
  className,
  valueClassName,
}: StatCardProps) {
  // `cn` só junta as classes, não resolve conflito: com "text-text-primary" e
  // "text-danger" juntas vence a que vem depois no CSS, e o vermelho do
  // atrasado (e o verde do saldo) nunca apareciam. O padrão só entra quando
  // quem chama não deu cor (ou tamanho) própria.
  const custom = valueClassName?.split(/\s+/).filter((c) => c.startsWith("text-")) ?? [];
  const hasSize = custom.some((c) => SIZE_CLASS.test(c));
  const hasColor = custom.some((c) => !SIZE_CLASS.test(c));

  return (
    <Card className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-center justify-between">
        <span className="text-sm text-text-secondary">{label}</span>
        {icon}
      </div>
      <span
        className={cn(
          "font-semibold",
          !hasSize && "text-2xl",
          !hasColor && "text-text-primary",
          valueClassName,
        )}
      >
        {value}
      </span>
    </Card>
  );
}
