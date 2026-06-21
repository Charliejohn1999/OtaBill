import React, { useEffect, useState, useRef } from "react";
import { Download, Pencil, Upload, Trash2, Paperclip, FileText, ExternalLink } from "lucide-react";
import { Btn } from "../components/primitives";
import { DialogShell } from "../components/DialogShell";
import { StatusBadge } from "../components/ListFoundations";
import { getDocumentPdfBlob } from "../utils/pdfRender";
import { getInvoiceDisplayStatus } from "../utils/invoiceActions";
import { formatEUR } from "../utils/dashboardStats";
import { api } from "../utils/api";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif", "image/heic", "image/heif", "application/pdf",
]);
const ACCEPT_ATTR = "image/png,image/jpeg,image/webp,image/gif,image/heic,image/heif,application/pdf";

function formatSize(bytes) {
  if (!bytes && bytes !== 0) return "";
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

function readAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      resolve(result.includes(",") ? result.slice(result.indexOf(",") + 1) : result);
    };
    reader.onerror = () => reject(new Error("Lecture du fichier impossible"));
    reader.readAsDataURL(file);
  });
}

function AttachmentsPanel({ devis, onUploadAttachment, onDeleteAttachment, toast }) {
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const attachments = devis.attachments || [];

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    setBusy(true);
    try {
      for (const file of files) {
        if (file.size > MAX_BYTES) {
          toast(`Erreur : ${file.name} dépasse 10 Mo`);
          continue;
        }
        if (!ALLOWED_TYPES.has(file.type)) {
          toast(`Erreur : ${file.name} — image ou PDF uniquement`);
          continue;
        }
        const data = await readAsBase64(file);
        await onUploadAttachment(devis.id, {
          filename: file.name,
          mimeType: file.type || "application/octet-stream",
          data,
        });
      }
      toast("Pièce jointe ajoutée");
    } catch (err) {
      toast("Erreur : " + (err?.message || "envoi impossible"));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleDelete = async (att) => {
    setBusy(true);
    try {
      await onDeleteAttachment(devis.id, att.id);
      toast("Pièce jointe supprimée");
    } catch (err) {
      toast("Erreur : " + (err?.message || "suppression impossible"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="dp__att">
      <div className="dp__att-h">
        <span className="dp__att-t"><Paperclip size={15} /> Pièces jointes</span>
        <span className="dp__att-c">{attachments.length}</span>
        <span style={{ flex: 1 }} />
        <button className="dp__att-add" disabled={busy} onClick={() => inputRef.current?.click()}>
          <Upload size={14} /> Joindre un fichier
        </button>
        <input ref={inputRef} type="file" multiple hidden accept={ACCEPT_ATTR} onChange={(e) => handleFiles(e.target.files)} />
      </div>

      {attachments.length === 0 ? (
        <div className="dp__att-empty">
          Aucune pièce jointe. Glissez la preuve de signature, un bon de commande…
        </div>
      ) : (
        <ul className="dp__att-list">
          {attachments.map((att) => (
            <li className="dp__att-row" key={att.id}>
              <span className="dp__att-ic"><FileText size={16} /></span>
              <span className="dp__att-name" title={att.filename}>{att.filename}</span>
              <span className="dp__att-size">{formatSize(att.size)}</span>
              <a
                className="dp__att-btn"
                href={api.devis.attachments.url(devis.id, att.id)}
                target="_blank"
                rel="noreferrer"
                title="Ouvrir"
              >
                <ExternalLink size={14} />
              </a>
              <a
                className="dp__att-btn"
                href={api.devis.attachments.url(devis.id, att.id, { download: true })}
                title="Télécharger"
              >
                <Download size={14} />
              </a>
              <button className="dp__att-btn dp__att-btn--danger" disabled={busy} onClick={() => handleDelete(att)} title="Supprimer">
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const DP_CSS = `
.dp__meta{display:flex; align-items:center; gap:12px; margin:-4px 0 14px; flex-wrap:wrap}
.dp__meta-num{font-weight:650; font-size:15px; color:var(--text-strong); letter-spacing:-.02em}
.dp__meta-client{font-size:13px; color:var(--text-muted)}
.dp__meta-amt{font-family:var(--mono); font-weight:700; font-size:15px; color:var(--text-strong); margin-left:auto; font-variant-numeric:tabular-nums}
.dp__pdf{height:min(56vh, 580px); margin:0 -20px; background:#525659; position:relative}
.dp__pdf iframe{width:100%; height:100%; border:none}
.dp__pdf-state{position:absolute; inset:0; display:grid; place-items:center; color:#fff; font-size:13px}
.dp__att{margin:16px -20px -16px; padding:16px 20px; border-top:1px solid var(--hairline); background:var(--bg-app)}
.dp__att-h{display:flex; align-items:center; gap:10px}
.dp__att-t{display:inline-flex; align-items:center; gap:7px; font-size:13.5px; font-weight:650; color:var(--text-strong); letter-spacing:-.02em}
.dp__att-c{font-family:var(--mono); font-size:11px; font-weight:600; padding:2px 8px; border-radius:99px; background:var(--chip-bg); color:var(--text-muted)}
.dp__att-add{display:inline-flex; align-items:center; gap:7px; height:32px; padding:0 12px; border-radius:10px; cursor:pointer;
  font-family:inherit; font-size:12.5px; font-weight:600; letter-spacing:-.01em; border:1px solid transparent;
  background:var(--accent-grad); color:#fff; box-shadow:0 8px 18px -8px var(--accent-glow); transition:.16s}
.dp__att-add:hover{filter:brightness(1.05); transform:translateY(-1px)}
.dp__att-add:disabled{opacity:.6; cursor:default; transform:none}
.dp__att-empty{margin-top:12px; padding:18px; text-align:center; border:1px dashed var(--chip-border); border-radius:12px;
  color:var(--text-subtle); font-size:12.5px}
.dp__att-list{list-style:none; margin:12px 0 0; padding:0; display:flex; flex-direction:column; gap:8px}
.dp__att-row{display:flex; align-items:center; gap:10px; padding:9px 11px; border:1px solid var(--card-border);
  border-radius:11px; background:var(--card-bg)}
.dp__att-ic{flex:none; width:30px; height:30px; border-radius:8px; display:grid; place-items:center; background:var(--accent-soft); color:var(--accent-fg)}
.dp__att-name{flex:1; min-width:0; font-size:13px; font-weight:550; color:var(--text-strong); overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.dp__att-size{font-family:var(--mono); font-size:11.5px; color:var(--text-subtle); white-space:nowrap}
.dp__att-btn{flex:none; width:30px; height:30px; display:grid; place-items:center; border-radius:8px; cursor:pointer;
  border:1px solid var(--chip-border); background:var(--chip-bg); color:var(--text-muted); transition:.16s; text-decoration:none}
.dp__att-btn:hover{color:var(--text-strong); transform:translateY(-1px)}
.dp__att-btn--danger:hover{color:var(--danger); border-color:var(--danger-subtle); background:var(--danger-subtle)}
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
    a.download = `${doc.number || "document"}.pdf`;
    a.click();
  };

  return (
    <DialogShell
      open
      onClose={onClose}
      title={`Aperçu ${isDevis ? "du devis" : "de la facture"}`}
      description={doc.number}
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
        <span className="dp__meta-num">{doc.number}</span>
        <StatusBadge status={status} />
        <span className="dp__meta-client">{client?.name || "—"}</span>
        <span className="dp__meta-amt">{formatEUR(doc.amount)}</span>
      </div>

      <div className="dp__pdf">
        {blobUrl ? (
          <iframe src={blobUrl} title="Aperçu PDF" />
        ) : (
          <div className="dp__pdf-state">{error ? "Aperçu indisponible." : "Génération de l'aperçu…"}</div>
        )}
      </div>

      {isDevis && (
        <AttachmentsPanel
          devis={doc}
          onUploadAttachment={onUploadAttachment}
          onDeleteAttachment={onDeleteAttachment}
          toast={toast}
        />
      )}
    </DialogShell>
  );
}
