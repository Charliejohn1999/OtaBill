import React, { useEffect } from "react";
import { Download } from "lucide-react";
import { Btn } from "../components/primitives";
import { DialogShell } from "../components/DialogShell";

export function PdfPreviewModal({ blobUrl, fileName, onClose }) {
  useEffect(() => {
    return () => { if (blobUrl) URL.revokeObjectURL(blobUrl); };
  }, [blobUrl]);

  const download = () => {
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = fileName || "document.pdf";
    a.click();
  };

  return (
    <DialogShell
      open
      onClose={onClose}
      title={fileName}
      width={900}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>Fermer</Btn>
          <Btn variant="primary" icon={Download} onClick={download}>Télécharger</Btn>
        </>
      }
    >
      <div style={{ height: "min(70vh, 700px)", margin: "-16px -20px", background: "var(--bg-app)" }}>
        <iframe src={blobUrl} title="Aperçu PDF" style={{ width: "100%", height: "100%", border: "none" }} />
      </div>
    </DialogShell>
  );
}
