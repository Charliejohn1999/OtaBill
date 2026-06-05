import React, { useEffect } from "react";
import { Download, X } from "lucide-react";
import { Btn } from "../components/primitives";

export function PdfPreviewModal({ blobUrl, fileName, onClose }) {
  useEffect(() => {
    return () => { if (blobUrl) URL.revokeObjectURL(blobUrl); };
  }, [blobUrl]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const download = () => {
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = fileName || "document.pdf";
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 md:p-8" style={{ background: "rgba(0,0,0,.55)" }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} className="w-full max-w-4xl flex flex-col rounded-2xl overflow-hidden"
        style={{ background: "var(--surface)", boxShadow: "var(--shadow-lg)", border: "1px solid var(--border)", height: "min(90vh, 900px)" }}>
        <div className="flex items-center justify-between px-5 py-3 shrink-0" style={{ borderBottom: "1px solid var(--border)" }}>
          <span className="text-sm font-semibold" style={{ color: "var(--text)" }}>{fileName}</span>
          <div className="flex items-center gap-2">
            <Btn variant="soft" icon={Download} onClick={download}>Telecharger</Btn>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:opacity-70" style={{ color: "var(--muted)" }}>
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="flex-1 min-h-0" style={{ background: "#525659" }}>
          <iframe src={blobUrl} title="Apercu PDF" className="w-full h-full border-0" />
        </div>
      </div>
    </div>
  );
}
