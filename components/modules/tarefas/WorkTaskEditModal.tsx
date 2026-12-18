"use client";

import { useState, type ReactNode } from "react";
import { Button, ErrorNote, Field, fieldClass, Modal, ModalActions, notify } from "@/components/ui";
import { api, errorMessage } from "@/lib/client-api";
import { toDateInputValue } from "@/lib/utils";
import type { PriorityLevelDTO } from "@/lib/task-plan";
import { usePriorityLevels } from "./usePriorityLevels";
import { WorkPlanFields, workPlanFrom, workPlanPayload } from "./WorkPlanFields";

export type EditableWorkTask = {
  id: string;
  title: string;
  description?: string | null;
  dueDate: string | null;
  scheduledDate: string | null;
  priorityLevelId: string | null;
  estimateMinutes: number | null;
  progress: string;
};

/** O que mudou, já no formato do record da tela (datas em ISO). */
export type WorkTaskChange = Omit<EditableWorkTask, "id">;

/**
 * Editar uma tarefa de lista (coleção, passo de prospecção): título, prazo e o
 * bloco de trabalho. Essas listas são enxutas na linha; o detalhe abre aqui.
 */
export function WorkTaskEditModal({
  task,
  endpoint,
  withDescription = false,
  levels: givenLevels,
  onSaved,
  onClose,
  children,
}: {
  task: EditableWorkTask;
  /** Rota PATCH da tarefa, ex.: `/api/collection-tasks/abc`. */
  endpoint: string;
  withDescription?: boolean;
  /** Se a tela já tem a lista de prioridades, evita buscar de novo. */
  levels?: PriorityLevelDTO[];
  onSaved: (change: WorkTaskChange) => void;
  onClose: () => void;
  /** Extra no fim do formulário (ex.: os passos da tarefa). Salva sozinho. */
  children?: ReactNode;
}) {
  const fetched = usePriorityLevels(givenLevels !== undefined);
  const levels = givenLevels ?? fetched;
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [dueDate, setDueDate] = useState(task.dueDate ? toDateInputValue(task.dueDate) : "");
  const [plan, setPlan] = useState(() => workPlanFrom(task));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    if (!title.trim()) return;
    const work = workPlanPayload(plan);
    if (!work.ok) {
      setError(work.error);
      return;
    }
    setSaving(true);
    setError(null);
    const body = {
      title: title.trim(),
      dueDate: dueDate || null,
      ...(withDescription ? { description } : {}),
      ...work.payload,
    };
    try {
      await api.patch(endpoint, body);
      onSaved({
        title: body.title,
        description: withDescription ? description || null : task.description,
        dueDate: dueDate ? `${dueDate}T00:00:00.000Z` : null,
        scheduledDate: work.payload.scheduledDate ? `${work.payload.scheduledDate}T00:00:00.000Z` : null,
        priorityLevelId: work.payload.priorityLevelId,
        estimateMinutes: work.payload.estimateMinutes,
        progress: work.payload.progress ?? task.progress,
      });
      notify("Salvo.");
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Editar tarefa" size="md" onClose={onClose} onSubmit={handleSubmit}>
      <Field label="Título">
        <input value={title} onChange={(e) => setTitle(e.target.value)} className={fieldClass} autoFocus />
      </Field>
      {withDescription && (
        <Field label="Descrição">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className={fieldClass}
          />
        </Field>
      )}
      <Field label="Prazo">
        <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={fieldClass} />
      </Field>
      <WorkPlanFields value={plan} onChange={setPlan} levels={levels} />
      {children}

      <ErrorNote message={error} />
      <ModalActions>
        <Button type="submit" disabled={saving || !title.trim()}>
          {saving ? "Salvando…" : "Salvar"}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
      </ModalActions>
    </Modal>
  );
}
