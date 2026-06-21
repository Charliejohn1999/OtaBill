import React, { useState, useRef, useEffect } from "react";
import { Download, Upload, Trash2, Paperclip, FileText, ExternalLink } from "lucide-react";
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

const ATT_CSS = `
.att-h{display:flex; align-items:center; gap:10px}
.att-t{display:inline-flex; align-items:center; gap:7px; font-size:13.5px; font-weight:650; color:var(--text-strong); letter-spacing:-.02em}
.att-c{font-family:var(--mono); font-size:11px; font-weight:600; padding:2px 8px; border-radius:99px; background:var(--chip-bg); color:var(--text-muted)}
.att-add{display:inline-flex; align-items:center; gap:7px; height:32px; padding:0 12px; border-radius:10px; cursor:pointer;
  font-family:inherit; font-size:12.5px; font-weight:600; letter-spacing:-.01em; border:1px solid transparent;
  background:var(--accent-grad); color:#fff; box-shadow:0 8px 18px -8px var(--accent-glow); transition:.16s}
.att-add:hover{filter:brightness(1.05); transform:translateY(-1px)}
.att-add:disabled{opacity:.6; cursor:default; transform:none}
.att-empty{margin-top:12px; padding:18px; text-align:center; border:1px dashed var(--chip-border); border-radius:12px; color:var(--text-subtle); font-size:12.5px}
.att-list{list-style:none; margin:12px 0 0; padding:0; display:flex; flex-direction:column; gap:8px}
.att-row{display:flex; align-items:center; gap:10px; padding:9px 11px; border:1px solid var(--card-border); border-radius:11px; background:var(--card-bg)}
.att-ic{flex:none; width:30px; height:30px; border-radius:8px; display:grid; place-items:center; background:var(--accent-soft); color:var(--accent-fg)}
.att-name{flex:1; min-width:0; font-size:13px; font-weight:550; color:var(--text-strong); overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.att-size{font-family:var(--mono); font-size:11.5px; color:var(--text-subtle); white-space:nowrap}
.att-btn{flex:none; width:30px; height:30px; display:grid; place-items:center; border-radius:8px; cursor:pointer;
  border:1px solid var(--chip-border); background:var(--chip-bg); color:var(--text-muted); transition:.16s; text-decoration:none}
.att-btn:hover{color:var(--text-strong); transform:translateY(-1px)}
.att-btn--danger:hover{color:var(--danger); border-color:var(--danger-subtle); background:var(--danger-subtle)}
`;

export function AttachmentsPanel({ devisId, attachments = [], onUpload, onDelete, toast, title = "Pièces jointes" }) {
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (typeof document !== "undefined" && !document.getElementById("att-css")) {
      const s = document.createElement("style"); s.id = "att-css"; s.textContent = ATT_CSS; document.head.appendChild(s);
    }
  }, []);

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length || !devisId) return;
    setBusy(true);
    try {
      for (const file of files) {
        if (file.size > MAX_BYTES) { toast?.(`Erreur : ${file.name} dépasse 10 Mo`); continue; }
        if (!ALLOWED_TYPES.has(file.type)) { toast?.(`Erreur : ${file.name} — image ou PDF uniquement`); continue; }
        const data = await readAsBase64(file);
        await onUpload(devisId, { filename: file.name, mimeType: file.type || "application/octet-stream", data });
      }
      toast?.("Pièce jointe ajoutée");
    } catch (err) {
      toast?.("Erreur : " + (err?.message || "envoi impossible"));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleDelete = async (att) => {
    setBusy(true);
    try {
      await onDelete(devisId, att.id);
      toast?.("Pièce jointe supprimée");
    } catch (err) {
      toast?.("Erreur : " + (err?.message || "suppression impossible"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="att-h">
        <span className="att-t"><Paperclip size={15} /> {title}</span>
        <span className="att-c">{attachments.length}</span>
        <span style={{ flex: 1 }} />
        <button className="att-add" disabled={busy || !devisId} onClick={() => inputRef.current?.click()}>
          <Upload size={14} /> Joindre un fichier
        </button>
        <input ref={inputRef} type="file" multiple hidden accept={ACCEPT_ATTR} onChange={(e) => handleFiles(e.target.files)} />
      </div>

      {!devisId ? (
        <div className="att-empty">Enregistrez le devis pour pouvoir joindre des fichiers.</div>
      ) : attachments.length === 0 ? (
        <div className="att-empty">Aucune pièce jointe. Ajoutez la preuve de signature, un bon de commande…</div>
      ) : (
        <ul className="att-list">
          {attachments.map((att) => (
            <li className="att-row" key={att.id}>
              <span className="att-ic"><FileText size={16} /></span>
              <span className="att-name" title={att.filename}>{att.filename}</span>
              <span className="att-size">{formatSize(att.size)}</span>
              <a className="att-btn" href={api.devis.attachments.url(devisId, att.id)} target="_blank" rel="noreferrer" title="Ouvrir">
                <ExternalLink size={14} />
              </a>
              <a className="att-btn" href={api.devis.attachments.url(devisId, att.id, { download: true })} title="Télécharger">
                <Download size={14} />
              </a>
              <button className="att-btn att-btn--danger" disabled={busy} onClick={() => handleDelete(att)} title="Supprimer">
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
