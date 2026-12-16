import Link from "next/link";
import { FolderKanban } from "lucide-react";
import { Card, CardTitle } from "@/components/ui";
import { cn, formatDateBR } from "@/lib/utils";
import { getClientColor } from "@/lib/client-visuals";
import type { ProjectCard } from "@/lib/projects-shared";
import { ProgressBar } from "./ProgressBar";

/**
 * Projetos em andamento do negócio: o "o que estou fazendo agora", separado das
 * metas (o "por quê"). Morava dentro do card de metas.
 */
export function BusinessProjectsCard({
  businessId,
  projects,
  clientColors,
}: {
  businessId: string;
  projects: ProjectCard[];
  /** Cor de cada cliente (id → cor), para a bolinha igual à da tabela. */
  clientColors: Record<string, string | null>;
}) {
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2">
          <FolderKanban size={15} className="text-text-secondary" />
          Projetos em andamento
        </CardTitle>
        <Link
          href={`/negocios/${businessId}?tab=interno`}
          className="-my-2 py-2 text-xs font-medium text-accent-ink hover:underline"
        >
          Ver todos
        </Link>
      </div>

      <ul className="flex flex-col gap-3.5">
        {projects.map((p) => {
          const open = p.totalItems - p.doneItems;
          return (
            <li key={p.id} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <Link
                  href={`/negocios/${businessId}/projetos/${p.id}`}
                  className="min-w-0 truncate text-text-primary hover:underline"
                >
                  {p.name}
                </Link>
                <span
                  className={cn(
                    "shrink-0 text-xs tabular-nums text-text-secondary",
                    p.overdue && "text-danger",
                  )}
                >
                  {p.totalItems === 0
                    ? "Sem itens"
                    : `${p.doneItems} de ${p.totalItems} feitos`}
                </span>
              </div>
              <p className="flex items-center gap-1.5 text-xs text-text-secondary">
                {p.clientName ? (
                  <>
                    <span
                      aria-hidden
                      className="size-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor: getClientColor({
                          name: p.clientName,
                          color: (p.clientId && clientColors[p.clientId]) || null,
                        }),
                      }}
                    />
                    {p.clientName}
                  </>
                ) : (
                  "Interno"
                )}
                {open > 0 && <span>· {open} em aberto</span>}
                {p.nextDeadline && (
                  <span className={cn(p.overdue && "text-danger")}>
                    · próximo prazo {formatDateBR(new Date(p.nextDeadline))}
                  </span>
                )}
              </p>
              {p.totalItems > 0 && <ProgressBar value={p.progress} />}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
