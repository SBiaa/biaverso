"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ExternalLink } from "lucide-react";
import { Button, ErrorNote, Modal, ModalActions } from "@/components/ui";
import { ImportedContentDetails } from "@/components/modules/ace/ContentPostModal";
import { useSubtasks, type SubtaskItem } from "@/components/modules/tarefas/Subtasks";
import { api, errorMessage } from "@/lib/client-api";
import { formatMinutes } from "@/lib/task-plan";
import { cn, formatDateBR } from "@/lib/utils";
import type { ProjectItem } from "./ProjectCalendar";

/** O que a rota `/api/projects/calendar-item` devolve: só chega ao abrir o resumo. */
type ItemExtra = {
  clientName: string | null;
  priorityName: string | null;
  scheduledDate: string | null;
  steps: SubtaskItem[];
  // Só em post:
  coverVersion?: number | null;
  pilar?: string | null;
  objective?: string | null;
  hook?: string | null;
  cta?: string | null;
  hashtags?: string[];
  slides?: unknown;
  script?: unknown;
  visualBrief?: unknown;
  storySupport?: string | null;
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-wide text-text-secondary">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm text-text-primary">{children}</dd>
    </div>
  );
}

function Progress({ label, done, total }: { label: string; done: number; total: number }) {
  return (
    <div>
      <p className="mb-1 flex justify-between text-xs text-text-secondary">
        <span>{label}</span>
        <span className="tabular-nums">
          {done}/{total}
        </span>
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-hover">
        <div className="h-full bg-accent" style={{ width: `${(done / total) * 100}%` }} />
      </div>
    </div>
  );
}

/** Passos do item, marcáveis ali mesmo; agrupados por etapa quando há etapas. */
function StepsChecklist({
  item,
  initial,
  onChanged,
}: {
  item: ProjectItem;
  initial: SubtaskItem[];
  onChanged: () => void;
}) {
  const { subtasks, toggle, doneCount, error } = useSubtasks(
    { kind: item.kind === "post" ? "post" : "production", id: item.id },
    initial,
  );

  const groups: { stage: string | null; steps: SubtaskItem[] }[] = [];
  for (const s of subtasks) {
    const stage = s.stage ?? null;
    const last = groups[groups.length - 1];
    if (last && last.stage === stage) last.steps.push(s);
    else groups.push({ stage, steps: [s] });
  }

  return (
    <div className="flex flex-col gap-2">
      <Progress label="Passos" done={doneCount} total={subtasks.length} />
      {groups.map((g, i) => (
        <div key={`${g.stage}-${i}`}>
          {g.stage && (
            <p className="mb-0.5 text-[11px] font-medium uppercase tracking-wide text-text-secondary">
              {g.stage}
            </p>
          )}
          <ul className="flex flex-col">
            {g.steps.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={async () => {
                    await toggle(s.id);
                    onChanged();
                  }}
                  className="flex w-full items-start gap-2 rounded px-1 py-1 text-left text-sm hover:bg-hover"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border",
                      s.done ? "border-accent bg-accent text-accent-contrast" : "border-border",
                    )}
                  >
                    {s.done && <Check size={11} strokeWidth={3} />}
                  </span>
                  <span className={cn(s.done && "text-text-secondary line-through")}>
                    {s.title}
                  </span>
                  <span className="sr-only">{s.done ? "(feito)" : "(a fazer)"}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <ErrorNote message={error} />
    </div>
  );
}

/** Resumo de um item do calendário geral, sem sair da página de projetos. */
export function ProjectItemSummaryModal({
  item,
  onClose,
}: {
  item: ProjectItem;
  onClose: () => void;
}) {
  const router = useRouter();
  const { detail, context, steps } = item;
  const dateLabel = item.kind === "post" ? "Publicação" : item.kind === "task" ? "Prazo" : "Fim do projeto";
  const openLabel =
    item.kind === "project" ? "Abrir projeto" : item.kind === "task" ? "Abrir tarefa" : "Abrir post";

  // O resto (conteúdo do post, passos, capa) vem ao abrir: o calendário não carrega isso de todos.
  const needsExtra = item.kind !== "project";
  const [extra, setExtra] = useState<ItemExtra | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [stepsChanged, setStepsChanged] = useState(false);

  useEffect(() => {
    if (!needsExtra) return;
    let cancelled = false;
    api
      .get<ItemExtra>(`/api/projects/calendar-item?kind=${item.kind}&id=${item.id}`)
      .then((data) => !cancelled && setExtra(data))
      .catch((e) => !cancelled && setLoadError(errorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [needsExtra, item.kind, item.id]);

  function close() {
    // Marcar passos muda a contagem no calendário: atualiza ao sair.
    if (stepsChanged) router.refresh();
    onClose();
  }

  const priority = extra?.priorityName ?? detail?.priorityLabel;
  const loading = needsExtra && !extra && !loadError;

  return (
    <Modal title={item.title} onClose={close} size="md" className="max-w-2xl">
      <div className="flex flex-col gap-4">
        <span
          className={cn(
            "self-start rounded px-2 py-0.5 text-xs font-medium",
            item.statusColor,
          )}
        >
          {item.statusLabel}
        </span>

        <div className="flex gap-4">
          {extra?.coverVersion && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/ace/posts/${item.id}/cover?v=${extra.coverVersion}`}
              alt="Capa do post"
              className="aspect-[4/5] w-28 shrink-0 rounded-md border border-border object-cover"
            />
          )}
          <dl className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-3">
            <Field label="Tipo">{item.typeLabel}</Field>
            {detail?.startDate && (
              <Field label="Início">{formatDateBR(new Date(detail.startDate))}</Field>
            )}
            {item.date && <Field label={dateLabel}>{formatDateBR(new Date(item.date))}</Field>}
            {extra?.scheduledDate && (
              <Field label="Vou fazer em">{formatDateBR(new Date(extra.scheduledDate))}</Field>
            )}
            {item.finishedOn && (
              <Field label={item.done ? "Concluída em" : "Finalizar até"}>
                {formatDateBR(new Date(item.finishedOn))}
              </Field>
            )}
            {context && (
              <Field label="Projeto">
                <span
                  aria-hidden="true"
                  className="mr-1.5 inline-block size-2 rounded-full"
                  style={{ backgroundColor: context.color }}
                />
                {context.projectName}
                <span className="block text-xs text-text-secondary">{context.businessName}</span>
              </Field>
            )}
            {(extra?.clientName ?? detail?.clientName) && (
              <Field label="Cliente">{extra?.clientName ?? detail?.clientName}</Field>
            )}
            {priority && <Field label="Prioridade">{priority}</Field>}
            {detail?.estimateMinutes ? (
              <Field label="Tempo estimado">{formatMinutes(detail.estimateMinutes)}</Field>
            ) : null}
            {detail?.networkLabel && <Field label="Rede social">{detail.networkLabel}</Field>}
          </dl>
        </div>

        {detail?.itemsDone && (
          <Progress
            label="Posts e tarefas concluídos"
            done={detail.itemsDone.done}
            total={detail.itemsDone.total}
          />
        )}

        {extra && extra.steps.length > 0 ? (
          <StepsChecklist
            item={item}
            initial={extra.steps}
            onChanged={() => setStepsChanged(true)}
          />
        ) : (
          !extra && steps && <Progress label="Passos" done={steps.done} total={steps.total} />
        )}

        {detail?.description && (
          <Field label={item.kind === "post" ? "Legenda" : "Descrição"}>
            <p className="whitespace-pre-wrap">{detail.description}</p>
          </Field>
        )}
        {detail?.notes && (
          <Field label="Anotações">
            <p className="whitespace-pre-wrap">{detail.notes}</p>
          </Field>
        )}

        {extra && item.kind === "post" && (
          <ImportedContentDetails post={extra} heading="Conteúdo do post" />
        )}

        {loading && <p className="text-xs text-text-secondary">Carregando detalhes…</p>}
        <ErrorNote message={loadError} />
      </div>

      <ModalActions>
        <Button variant="secondary" type="button" onClick={close}>
          Fechar
        </Button>
        {context && (
          <Link
            href={context.href}
            className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-contrast hover:bg-accent/90"
          >
            {openLabel}
            <ExternalLink size={14} />
          </Link>
        )}
      </ModalActions>
    </Modal>
  );
}
