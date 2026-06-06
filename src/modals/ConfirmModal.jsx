import React from "react";
import { Trash2 } from "lucide-react";
import { Button, Dialog } from "../design-system";

export function ConfirmModal({ title, message, onConfirm, onCancel }) {
  return (
    <div className="otb-ds-scope">
      <Dialog
        open
        title={title}
        onClose={onCancel}
        width={400}
        footer={(
          <>
            <Button variant="ghost" onClick={onCancel}>Annuler</Button>
            <Button variant="danger" iconLeft={<Trash2 />} onClick={onConfirm}>Supprimer</Button>
          </>
        )}
      >
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>{message}</p>
      </Dialog>
    </div>
  );
}
