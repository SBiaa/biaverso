import Link from "next/link";
import { Plus, Target } from "lucide-react";
import { Card, CardTitle } from "@/components/ui";
import { formatDateBR } from "@/lib/utils";
import { formatGoalValue, goalProgress } from "@/lib/vision-shared";
import { measuredGoalStatusLabels } from "@/lib/labels";
import type { BusinessVision } from "@/lib/business-overview";
import { BusinessPillarPicker } from "./BusinessPillarPicker";
import { BusinessPillarsButton } from "./BusinessPillarsButton";
import { ProgressBar } from "./ProgressBar";

/**
 * Onde o negócio está em relação ao que ela quer dele, na ordem da Central de
 * Visão: pilar → objetivo → metas. Só aparece o que tem meta ligada a este
 * negócio; pilar marcado sem nenhuma meta diz isso em vez de listar os
 * objetivos de outras áreas da vida que moram no mesmo pilar.
 */
export function BusinessGoalsCard({
  businessId,
  vision,
}: {
  businessId: string;
  vision: BusinessVision;
}) {
  const { pillars, pillarIds } = vision;

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2">
          <Target size={15} className="text-text-secondary" />
          Metas
        </CardTitle>
        {pillars.length > 0 && (
          <BusinessPillarsButton businessId={businessId} pillarIds={pillarIds} />
        )}
      </div>

      {pillars.length === 0 ? (
        <div className="flex flex-col gap-2 text-sm">
          <p className="text-text-secondary">
            Este negócio ainda não está ligado a nenhum pilar da Central de Visão. Escolha
            qual área da sua vida ele alimenta:
          </p>
          <BusinessPillarPicker businessId={businessId} pillarIds={[]} />
        </div>
      ) : (
        <ul className="flex flex-col gap-5">
          {pillars.map((p) => (
            <li key={p.id} className="flex flex-col gap-2.5">
              <Link
                href={`/visao/${p.id}`}
                className="flex w-fit items-center gap-2 text-sm font-semibold text-text-primary hover:underline"
              >
                <span className="size-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                {p.name}
                {!p.linked && (
                  <span className="text-xs font-normal text-text-secondary">
                    (pilar não marcado no negócio)
                  </span>
                )}
              </Link>

              {p.objectives.length === 0 ? (
                <Link
                  href={`/visao/${p.id}`}
                  className="ml-[1.125rem] flex w-fit items-center gap-1 text-xs text-text-secondary hover:text-text-primary"
                >
                  <Plus size={12} />
                  Nenhuma meta ligada a este negócio. Criar na Central de Visão
                </Link>
              ) : (
                <ul
                  className="ml-[0.3125rem] flex flex-col gap-3 border-l-2 pl-3"
                  style={{ borderColor: `${p.color}55` }}
                >
                  {p.objectives.map((o) => (
                    <li key={o.id} className="flex flex-col gap-2">
                      <p className="text-xs font-medium text-text-secondary">{o.title}</p>
                      <ul className="flex flex-col gap-2.5">
                        {o.goals.map((g) => {
                          const pct = goalProgress(g);
                          return (
                            <li key={g.id} className="flex flex-col gap-1">
                              <div className="flex items-baseline justify-between gap-3 text-sm">
                                <div className="min-w-0">
                                  <p className="truncate text-text-primary">{g.title}</p>
                                  {(g.deadline || g.status !== "EM_ANDAMENTO") && (
                                    <p className="truncate text-xs text-text-secondary">
                                      {g.deadline && `até ${formatDateBR(new Date(g.deadline))}`}
                                      {g.deadline && g.status !== "EM_ANDAMENTO" && " · "}
                                      {g.status !== "EM_ANDAMENTO" &&
                                        (measuredGoalStatusLabels[g.status] ?? g.status)}
                                    </p>
                                  )}
                                </div>
                                <span className="shrink-0 text-xs tabular-nums text-text-secondary">
                                  {g.targetValue !== null
                                    ? `${formatGoalValue(g.currentValue, g.unit)} de ${formatGoalValue(g.targetValue, g.unit)} · `
                                    : ""}
                                  <span className="font-medium text-text-primary">{pct}%</span>
                                </span>
                              </div>
                              <ProgressBar value={pct} color={p.color} />
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
