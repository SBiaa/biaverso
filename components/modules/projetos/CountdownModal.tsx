"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import {
  Button,
  ErrorNote,
  Field,
  fieldBaseClass,
  fieldClass,
  IconButton,
  Modal,
  ModalActions,
  notify,
} from "@/components/ui";
import { api, errorMessage } from "@/lib/client-api";
import { formatDateBR } from "@/lib/utils";
import {
  buildCountdown,
  countdownKinds,
  type CountdownKind,
  type CountdownTask,
} from "@/lib/countdown";

type Row = CountdownTask & { key: string };

/**
 * Contagem regressiva de lançamento: ela diz a celebração e a data, e a modal
 * mostra as tarefas de preparo já com data, contadas para trás. Dá para
 * renomear, mudar a data ou tirar uma etapa antes de criar.
 */
export function CountdownModal({
  projectId,
  onClose,
}: {
  projectId: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [kind, setKind] = useState<CountdownKind>("completa");
  const [noArDays, setNoArDays] = useState(countdownKinds.completa.noArDays);
  const [rows, setRows] = useState<Row[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Refaz a lista do zero sempre que muda o que a define: ajustes feitos à mão
  // numa lista antiga não fariam sentido com outra data ou outro tipo.
  function rebuild(next: { name?: string; date?: string; kind?: CountdownKind; noArDays?: number }) {
    const n = next.name ?? name;
    const d = next.date ?? date;
    const k = next.kind ?? kind;
    const days = next.noArDays ?? noArDays;
    setRows(
      n.trim() && d
        ? buildCountdown(k, n, d, days).map((t, i) => ({ ...t, key: `${k}-${i}` }))
        : [],
    );
  }

  function updateRow(key: string, patch: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  async function handleSubmit() {
    if (!name.trim() || !date) {
      setError("Diga a celebração e a data.");
      return;
    }
    if (rows.length === 0) {
      setError("Nenhuma etapa para criar.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { count } = await api.post<{ count: number }>(`/api/projects/${projectId}/countdown`, {
        label: name.trim(),
        date,
        tasks: rows.map(({ title, dueDate, type }) => ({ title, dueDate, type })),
      });
      router.refresh();
      notify(`${count} tarefas criadas.`);
      onClose();
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  }

  return (
    <Modal title="Contagem regressiva de lançamento" size="md" onClose={onClose} onSubmit={handleSubmit}>
      <p className="text-xs text-text-secondary">
        Diga a celebração e a data. As tarefas de preparo são contadas para trás a partir do dia em
        que a coleção entra no ar.
      </p>

      <Field label="Celebração">
        <input
          value={name}
          placeholder="Ex.: Lammas, Oxóssi, Dia das Mães"
          onChange={(e) => {
            setName(e.target.value);
            rebuild({ name: e.target.value });
          }}
          className={fieldClass}
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Data da celebração">
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              rebuild({ date: e.target.value });
            }}
            className={fieldClass}
          />
        </Field>
        <Field label="No ar quantos dias antes">
          <input
            type="number"
            min={0}
            max={120}
            value={noArDays}
            onChange={(e) => {
              const v = Math.max(0, Number(e.target.value) || 0);
              setNoArDays(v);
              rebuild({ noArDays: v });
            }}
            className={fieldClass}
          />
        </Field>
      </div>

      <Field label="Tipo">
        <select
          value={kind}
          onChange={(e) => {
            const k = e.target.value as CountdownKind;
            setKind(k);
            setNoArDays(countdownKinds[k].noArDays);
            rebuild({ kind: k, noArDays: countdownKinds[k].noArDays });
          }}
          className={fieldClass}
        >
          {(Object.keys(countdownKinds) as CountdownKind[]).map((k) => (
            <option key={k} value={k}>
              {countdownKinds[k].label}
            </option>
          ))}
        </select>
      </Field>

      {rows.length > 0 && (
        <div className="flex flex-col gap-1.5 border-t border-border pt-3">
          <span className="text-xs font-medium text-text-secondary">
            {rows.length} tarefas · data da celebração {formatDateBR(new Date(`${date}T00:00:00Z`))}
          </span>
          {rows.map((r) => (
            <div key={r.key} className="flex items-center gap-2">
              <input
                type="date"
                value={r.dueDate}
                aria-label={`Data de ${r.title}`}
                onChange={(e) => updateRow(r.key, { dueDate: e.target.value })}
                className={`${fieldBaseClass} w-36 shrink-0 px-2`}
              />
              <input
                value={r.title}
                aria-label="Título da tarefa"
                onChange={(e) => updateRow(r.key, { title: e.target.value })}
                className={`${fieldBaseClass} min-w-0 flex-1 ${r.launch ? "font-medium" : ""}`}
              />
              <IconButton
                title="Tirar esta etapa"
                tone="danger"
                onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
              >
                <Trash2 size={14} />
              </IconButton>
            </div>
          ))}
        </div>
      )}

      <ErrorNote message={error} />

      <ModalActions>
        <Button type="submit" disabled={saving || rows.length === 0}>
          Criar tarefas
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
      </ModalActions>
    </Modal>
  );
}
