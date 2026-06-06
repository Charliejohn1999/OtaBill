import React, { useEffect } from "react";
import { Download } from "lucide-react";
import { Button, Dialog } from "../design-system";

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
    <div className="otb-ds-scope">
      <Dialog
        open
        title={fileName || "Aperçu PDF"}
        onClose={onClose}
        width="min(960px, calc(100vw - 32px))"
        footer={<Button variant="secondary" iconLeft={<Download />} onClick={download}>Télécharger</Button>}
      >
        <div className="overflow-hidden rounded-lg" style={{ height: "min(72vh, 760px)", background: "#525659", border: "1px solid var(--border)" }}>
          <iframe src={blobUrl} title="Apercu PDF" className="w-full h-full border-0" />
        </div>
      </Dialog>
    </div>
  );
}
