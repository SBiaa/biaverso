"use client";

import { useState } from "react";
import { Settings2 } from "lucide-react";
import { Modal } from "@/components/ui";
import { BusinessPillarPicker } from "./BusinessPillarPicker";

/**
 * "Editar pilares" no título do card de metas. A escolha morava num
 * "▸ Escolher pilares" no meio do card, e tirar um pilar era clicar de novo num
 * botão que parecia só um rótulo.
 */
export function BusinessPillarsButton({
  businessId,
  pillarIds,
}: {
  businessId: string;
  pillarIds: string[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="-my-2 flex items-center gap-1 py-2 text-xs font-medium text-accent-ink hover:underline"
      >
        <Settings2 size={13} />
        Editar pilares
      </button>
      {open && (
        <Modal title="Pilares deste negócio" onClose={() => setOpen(false)}>
          <p className="text-sm text-text-secondary">
            Marque os pilares da Central de Visão que este negócio alimenta. Clique de novo
            para tirar.
          </p>
          <BusinessPillarPicker businessId={businessId} pillarIds={pillarIds} />
        </Modal>
      )}
    </>
  );
}
