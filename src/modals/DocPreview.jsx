import React, { useEffect, useState } from "react";
import { Download, Pencil } from "lucide-react";
import { Btn } from "../components/primitives";
import { DialogShell } from "../components/DialogShell";
import { StatusBadge } from "../components/ListFoundations";
import { AttachmentsPanel } from "../components/AttachmentsPanel";
import { getDocumentPdfBlob } from "../utils/pdfRender";
import { getInvoiceDisplayStatus } from "../utils/invoiceActions";
import { formatMoney } from "../utils/dashboardStats";
import { documentNumber } from "../utils";
import { documentPdfFilename } from "../utils/documentFile";

const DP_CSS = `
.dp__meta{display:flex; align-items:center; gap:12px; margin:-4px 0 14px; flex-wrap:wrap}
.dp__meta-num{font-weight:650; font-size:15px; color:var(--text-strong); letter-spacing:-.02em}
.dp__meta-client{font-size:13px; color:var(--text-muted)}
.dp__meta-amt{font-family:var(--mono); font-weight:700; font-size:15px; color:var(--text-strong); margin-left:auto; font-variant-numeric:tabular-nums}
.dp__pdf{height:min(56vh, 580px); margin:0 -20px; background:#525659; position:relative}
.dp__pdf iframe{width:100%; height:100%; border:none}
.dp__pdf-state{position:absolute; inset:0; display:grid; place-items:center; color:#fff; font-size:13px}
.dp__att{margin:16px -20px -16px; padding:16px 20px; border-top:1px solid var(--hairline); background:var(--bg-app)}
`;

export function DocPreview({ kind, doc, client, go, onClose, onUploadAttachment, onDeleteAttachment, toast }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [error, setError] = useState(false);
  const isDevis = kind === "devis";
  const status = isDevis ? (doc.status === "accepté" ? "signé" : doc.status) : getInvoiceDisplayStatus(doc);

  useEffect(() => {
    if (typeof document !== "undefined" && !document.getElementById("dp-css")) {
      const s = document.createElement("style"); s.id = "dp-css"; s.textContent = DP_CSS; document.head.appendChild(s);
    }
  }, []);

  useEffect(() => {
    let url = null;
    let cancelled = false;
    setError(false);
    setBlobUrl(null);
    getDocumentPdfBlob(kind, doc, client)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setBlobUrl(url);
      })
      .catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [kind, doc, client]);

  const editView = isDevis ? "devis-edit" : "facture-edit";

  const download = () => {
    if (!blobUrl) return;
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = documentPdfFilename(kind, doc);
    a.click();
  };

  return (
    <DialogShell
      open
      onClose={onClose}
      title={`Aperçu ${isDevis ? "du devis" : "de la facture"}`}
      description={documentNumber(doc)}
      width={960}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>Fermer</Btn>
          <Btn variant="ghost" icon={Pencil} onClick={() => { onClose(); go(editView, doc.id); }}>Modifier</Btn>
          <Btn variant="primary" icon={Download} onClick={download} disabled={!blobUrl}>
            Télécharger
          </Btn>
        </>
      }
    >
      <div className="dp__meta">
        <span className="dp__meta-num">{documentNumber(doc)}</span>
        <StatusBadge status={status} />
        <span className="dp__meta-client">{client?.name || "—"}</span>
        <span className="dp__meta-amt">{formatMoney(doc.amount, doc.currency)}</span>
      </div>

      <div className="dp__pdf">
        {blobUrl ? (
          <iframe src={blobUrl} title="Aperçu PDF" />
        ) : (
          <div className="dp__pdf-state">{error ? "Aperçu indisponible." : "Génération de l'aperçu…"}</div>
        )}
      </div>

      {isDevis && (
        <div className="dp__att">
          <AttachmentsPanel
            devisId={doc.id}
            attachments={doc.attachments}
            onUpload={onUploadAttachment}
            onDelete={onDeleteAttachment}
            toast={toast}
          />
        </div>
      )}
    </DialogShell>
  );
}
