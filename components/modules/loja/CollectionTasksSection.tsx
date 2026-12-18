"use client";

import { useState } from "react";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CheckCircle2, Circle, GripVertical, Plus, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  CardTitle,
  confirmAction,
  ErrorNote,
  IconButton,
} from "@/components/ui";
import { api, errorMessage } from "@/lib/client-api";
import { cn, formatDateBR, todayUtc } from "@/lib/utils";
import type { PriorityLevelDTO } from "@/lib/task-plan";
import {
  emptyWorkPlan,
  WorkPlanFields,
  workPlanPayload,
} from "@/components/modules/tarefas/WorkPlanFields";
import { WorkTaskEditModal } from "@/components/modules/tarefas/WorkTaskEditModal";
import { WorkPlanChips } from "@/components/modules/tarefas/WorkPlanChips";
import {
  SubtaskList,
  SubtaskToggle,
  useSubtasks,
  useSubtasksOpen,
  type SubtaskItem,
} from "@/components/modules/tarefas/Subtasks";
import type { WorkTaskChange } from "@/components/modules/tarefas/WorkTaskEditModal";

export type CollectionTask = {
  id: string;
  title: string;
  description: string | null;
  done: boolean;
  dueDate: string | null;
  priorityLevelId: string | null;
  estimateMinutes: number | null;
  scheduledDate: string | null;
  progress: string;
  subtasks: SubtaskItem[];
};

const emptyForm = { title: "", description: "", dueDate: "" };

function SortableTask({
  task,
  collectionId,
  levels,
  onToggle,
  onSaved,
  onDelete,
}: {
  task: CollectionTask;
  collectionId: string;
  levels: PriorityLevelDTO[];
  onToggle: (id: string) => void;
  onSaved: (id: string, change: WorkTaskChange) => void;
  onDelete: (id: string) => void;
}) {
  // Os passos moram na linha para a lista e o modal mostrarem o mesmo estado.
  const steps = useSubtasks({ kind: "collection", id: task.id }, task.subtasks);
  const [open, toggleOpen] = useSubtasksOpen(`collection:${task.id}`);
  const [editing, setEditing] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const overdue =
    !task.done &&
    task.dueDate !== null &&
    new Date(task.dueDate).getTime() < todayUtc().getTime();

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        className="flex items-start gap-2 rounded-md border border-border px-2 py-2"
      >
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Reordenar"
          className="mt-0.5 cursor-grab text-text-secondary"
        >
          <GripVertical size={16} />
        </button>

        <button
          type="button"
          onClick={() => onToggle(task.id)}
          className="-mx-3.5 -mb-3.5 -mt-3 flex size-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          aria-label={
            task.done ? `Reabrir ${task.title}` : `Concluir ${task.title}`
          }
        >
          {task.done ? (
            <CheckCircle2 size={16} className="text-accent-ink" />
          ) : (
            <Circle size={16} className="text-text-secondary" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setEditing(true)}
            title="Editar tarefa"
            className={cn(
              "text-left text-sm text-text-primary hover:underline",
              task.done && "text-text-secondary line-through",
            )}
          >
            {task.title}
          </button>
          <div className="mt-0.5 flex flex-wrap items-center gap-1">
            <WorkPlanChips task={task} levels={levels} />
            <SubtaskToggle
              open={open}
              onClick={toggleOpen}
              doneCount={steps.doneCount}
              total={steps.subtasks.length}
            />
          </div>
          {task.description && (
            <p className="text-xs text-text-secondary">{task.description}</p>
          )}
          {task.dueDate && (
            <p
              className={cn(
                "text-xs",
                overdue ? "font-medium text-danger" : "text-text-secondary",
              )}
            >
              {overdue ? "Atrasada — " : "Prazo: "}
              {formatDateBR(new Date(task.dueDate))}
            </p>
          )}
          {open && (
            <div className="mt-2">
              <SubtaskList {...steps} />
            </div>
          )}
        </div>

        <IconButton
          onClick={() => onDelete(task.id)}
          aria-label={`Remover ${task.title}`}
          tone="danger"
          className="mt-0.5"
        >
          <Trash2 size={15} />
        </IconButton>
      </div>

      {editing && (
        <WorkTaskEditModal
          task={task}
          endpoint={`/api/collections/${collectionId}/tasks/${task.id}`}
          withDescription
          levels={levels}
          onSaved={(change) => onSaved(task.id, change)}
          onClose={() => setEditing(false)}
        >
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-text-secondary">
              Passos
            </span>
            <SubtaskList {...steps} />
          </div>
        </WorkTaskEditModal>
      )}
    </>
  );
}

export function CollectionTasksSection({
  collectionId,
  initialTasks,
  levels,
}: {
  collectionId: string;
  initialTasks: CollectionTask[];
  levels: PriorityLevelDTO[];
}) {
  const [tasks, setTasks] = useState(initialTasks);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [plan, setPlan] = useState(emptyWorkPlan);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Um toque curto não pode virar arrasto, senão marcar a tarefa no celular
  // move a lista em vez de concluir.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const doneCount = tasks.filter((t) => t.done).length;
  const progress =
    tasks.length === 0 ? 0 : Math.round((doneCount / tasks.length) * 100);

  async function add() {
    const work = workPlanPayload(plan, { withProgress: false });
    if (!work.ok) {
      setError(work.error);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const created = await api.post<CollectionTask>(
        `/api/collections/${collectionId}/tasks`,
        {
          title: form.title,
          description: form.description || null,
          dueDate: form.dueDate || null,
          ...work.payload,
        },
      );
      setTasks((prev) => [...prev, { ...created, subtasks: [] }]);
      setForm(emptyForm);
      setPlan(emptyWorkPlan());
      setAdding(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function toggle(id: string) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;

    const previous = tasks;
    setError(null);
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    );

    try {
      await api.patch(`/api/collections/${collectionId}/tasks/${id}`, {
        done: !task.done,
      });
    } catch (e) {
      setTasks(previous);
      setError(errorMessage(e));
    }
  }

  async function remove(id: string) {
    const name = tasks.find((x) => x.id === id)?.title;
    const confirmed = await confirmAction({
      title: "Apagar esta tarefa da coleção?",
      description: name ? `"${name}" sai da lista.` : undefined,
      confirmLabel: "Apagar",
      destructive: true,
    });
    if (!confirmed) return;

    const previous = tasks;
    setError(null);
    setTasks((prev) => prev.filter((t) => t.id !== id));
    try {
      await api.delete(`/api/collections/${collectionId}/tasks/${id}`);
    } catch (e) {
      setTasks(previous);
      setError(errorMessage(e));
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const previous = tasks;
    const oldIndex = tasks.findIndex((t) => t.id === active.id);
    const newIndex = tasks.findIndex((t) => t.id === over.id);
    const next = arrayMove(tasks, oldIndex, newIndex);

    setError(null);
    setTasks(next);

    try {
      await api.post(`/api/collections/${collectionId}/tasks/reorder`, {
        ids: next.map((t) => t.id),
      });
    } catch (e) {
      setTasks(previous);
      setError(errorMessage(e));
    }
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <CardTitle>Tarefas</CardTitle>
        {tasks.length > 0 && (
          <span className="text-xs text-text-secondary">
            {doneCount}/{tasks.length} · {progress}%
          </span>
        )}
      </div>

      {tasks.length > 0 && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
          <div
            className="h-full rounded-full bg-accent transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {tasks.length === 0 && !adding ? (
        <p className="text-sm text-text-secondary">
          Nenhuma tarefa nesta coleção.
        </p>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={tasks.map((t) => t.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="flex flex-col gap-1.5">
              {tasks.map((task) => (
                <SortableTask
                  key={task.id}
                  task={task}
                  collectionId={collectionId}
                  levels={levels}
                  onToggle={toggle}
                  onSaved={(id, change) =>
                    setTasks((prev) =>
                      prev.map((t) => (t.id === id ? { ...t, ...change } : t)),
                    )
                  }
                  onDelete={remove}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {adding ? (
        <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="O que precisa ser feito?"
            className="rounded-md border border-border px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-accent"
          />
          <input
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Descrição (opcional)"
            className="rounded-md border border-border px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-accent"
          />
          <input
            type="date"
            value={form.dueDate}
            onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
            className="rounded-md border border-border px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-accent"
          />
          <WorkPlanFields
            value={plan}
            onChange={setPlan}
            levels={levels}
            showProgress={false}
          />
          <div className="flex gap-2">
            <Button
              type="button"
              onClick={add}
              disabled={saving || !form.title.trim()}
            >
              Adicionar
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setAdding(false);
                setForm(emptyForm);
              }}
            >
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant="secondary"
          onClick={() => setAdding(true)}
          className="self-start"
        >
          <Plus size={14} />
          Nova tarefa
        </Button>
      )}

      <ErrorNote message={error} />
    </Card>
  );
}
