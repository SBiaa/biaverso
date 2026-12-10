"use client";

import { Field, fieldClass } from "@/components/ui";
import type { TaskProgress } from "@/app/generated/prisma/enums";
import { toDateInputValue } from "@/lib/utils";
import { formatMinutes, parseMinutes, type PriorityLevelDTO } from "@/lib/task-plan";
import { taskStatusLabels } from "./TaskStatusPicker";

/**
 * O "trabalho de fazer" de qualquer tarefa de negócio: prioridade, tempo
 * estimado, quando vou fazer e andamento. Produção, post do cronograma, coleção
 * e prospecção guardam os mesmos quatro campos em tabelas diferentes; este
 * bloco é o único lugar que desenha e lê esses campos nos formulários, para um
 * campo novo aparecer em todos de uma vez. Tarefas pessoais e rotinas ficam de
 * fora de propósito: lá só importa feito ou não.
 */

export type WorkPlan = {
  priorityLevelId: string;
  /** Como ela digitou ("1h30"); vira minutos só ao salvar. */
  estimate: string;
  /** "YYYY-MM-DD" ou "". */
  scheduledDate: string;
  progress: TaskProgress;
};

/** Andamento sem "Concluí": quem diz que acabou é o status próprio de cada tela. */
const progressOptions = (Object.keys(taskStatusLabels) as (keyof typeof taskStatusLabels)[]).filter(
  (s): s is TaskProgress => s !== "CONCLUIDA",
);

export function emptyWorkPlan(): WorkPlan {
  return { priorityLevelId: "", estimate: "", scheduledDate: "", progress: "A_FAZER" };
}

export function workPlanFrom(record: {
  priorityLevelId?: string | null;
  estimateMinutes?: number | null;
  scheduledDate?: string | null;
  progress?: string | null;
}): WorkPlan {
  return {
    priorityLevelId: record.priorityLevelId ?? "",
    estimate: record.estimateMinutes ? formatMinutes(record.estimateMinutes) : "",
    scheduledDate: record.scheduledDate ? toDateInputValue(record.scheduledDate) : "",
    progress: (record.progress as TaskProgress | null | undefined) ?? "A_FAZER",
  };
}

/**
 * O que vai para a API. Tempo que não dá para entender volta como erro, para o
 * formulário avisar em vez de gravar lixo.
 */
export function workPlanPayload(
  plan: WorkPlan,
  { withProgress = true }: { withProgress?: boolean } = {},
):
  | { ok: false; error: string }
  | {
      ok: true;
      payload: {
        priorityLevelId: string | null;
        estimateMinutes: number | null;
        scheduledDate: string | null;
        progress?: TaskProgress;
      };
    } {
  const estimateMinutes = parseMinutes(plan.estimate);
  if (estimateMinutes === undefined) {
    return { ok: false, error: "Tempo inválido. Use algo como 45, 1h30 ou 2h." };
  }
  return {
    ok: true,
    payload: {
      priorityLevelId: plan.priorityLevelId || null,
      estimateMinutes,
      scheduledDate: plan.scheduledDate || null,
      ...(withProgress ? { progress: plan.progress } : {}),
    },
  };
}

export function WorkPlanFields({
  value,
  onChange,
  levels,
  showProgress = true,
}: {
  value: WorkPlan;
  onChange: (next: WorkPlan) => void;
  levels: PriorityLevelDTO[];
  /** Na criação não tem andamento: toda tarefa nasce "a fazer". */
  showProgress?: boolean;
}) {
  const set = <K extends keyof WorkPlan>(key: K, v: WorkPlan[K]) => onChange({ ...value, [key]: v });

  return (
    <div className="grid grid-cols-2 gap-2">
      <Field label="Prioridade">
        <select
          value={value.priorityLevelId}
          onChange={(e) => set("priorityLevelId", e.target.value)}
          className={fieldClass}
        >
          <option value="">Sem prioridade</option>
          {levels.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Tempo estimado">
        <input
          value={value.estimate}
          onChange={(e) => set("estimate", e.target.value)}
          placeholder="Ex.: 45, 1h30, 2h"
          className={fieldClass}
        />
      </Field>
      <Field label="Quando vou fazer">
        <input
          type="date"
          value={value.scheduledDate}
          onChange={(e) => set("scheduledDate", e.target.value)}
          className={fieldClass}
        />
      </Field>
      {showProgress && (
        <Field label="Andamento">
          <select
            value={value.progress}
            onChange={(e) => set("progress", e.target.value as TaskProgress)}
            className={fieldClass}
          >
            {progressOptions.map((s) => (
              <option key={s} value={s}>
                {taskStatusLabels[s]}
              </option>
            ))}
          </select>
        </Field>
      )}
    </div>
  );
}
