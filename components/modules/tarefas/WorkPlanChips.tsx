"use client";

import { cn, formatDateBR, hexToRgba } from "@/lib/utils";
import { formatMinutes, type PriorityLevelDTO } from "@/lib/task-plan";
import { taskStatusLabels } from "./TaskStatusPicker";

/**
 * Resumo do bloco de trabalho na linha de uma lista: prioridade, tempo,
 * andamento (quando não é "a fazer") e o dia em que ela vai fazer. Some se
 * nada estiver preenchido.
 */
export function WorkPlanChips({
  task,
  levels,
  className,
}: {
  task: {
    done?: boolean;
    priorityLevelId: string | null;
    estimateMinutes: number | null;
    scheduledDate: string | null;
    progress: string;
  };
  levels: PriorityLevelDTO[];
  className?: string;
}) {
  const level = levels.find((l) => l.id === task.priorityLevelId);
  const progress =
    !task.done && task.progress !== "A_FAZER"
      ? taskStatusLabels[task.progress as keyof typeof taskStatusLabels]
      : null;
  const scheduled = !task.done && task.scheduledDate;

  if (!level && !task.estimateMinutes && !progress && !scheduled) return null;

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {level && (
        <span
          className="rounded-full px-2 py-0.5 text-xs font-medium"
          style={{ backgroundColor: hexToRgba(level.color, 0.14), color: level.color }}
        >
          {level.name}
        </span>
      )}
      {progress && (
        <span className="rounded-full bg-border px-2 py-0.5 text-xs font-medium text-text-primary">
          {progress}
        </span>
      )}
      {task.estimateMinutes && (
        <span className="text-xs text-text-secondary">{formatMinutes(task.estimateMinutes)}</span>
      )}
      {scheduled && (
        <span className="text-xs text-text-secondary">
          Fazer em {formatDateBR(new Date(task.scheduledDate!))}
        </span>
      )}
    </div>
  );
}
