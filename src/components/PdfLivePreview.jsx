import React, { useState, useEffect, useRef } from "react";
import { Download, Maximize2, Loader2, AlertCircle } from "lucide-react";
import { previewDevisPdf, previewFacturePdf, preloadManrope } from "../utils/generatePdf";

export function PdfLivePreview({ type, params, fileName, disabled, onFullscreen }) {
  const [url, setUrl] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(false);
  const [fontReady, setFontReady] = useState(false);
  const prevUrlRef = useRef(null);

  const isEpure = params?.pdfSettings?.pdfTheme === "epure";
  const canGenerate = !disabled && params?.client?.name && params?.lines?.length > 0;
  const serialized = canGenerate ? JSON.stringify(params) : null;

  useEffect(() => {
    if (isEpure && !fontReady) {
      preloadManrope().then(() => setFontReady(true)).catch(() => setFontReady(true));
    }
  }, [isEpure]);

  useEffect(() => {
    if (!canGenerate) {
      if (prevUrlRef.current) {
        URL.revokeObjectURL(prevUrlRef.current);
        prevUrlRef.current = null;
      }
      setUrl(null);
      setGenerating(false);
      setError(false);
      return;
    }

    if (isEpure && !fontReady) return;

    setGenerating(true);
    setError(false);

    const timer = setTimeout(() => {
      try {
        const fn = type === "devis" ? previewDevisPdf : previewFacturePdf;
        const newUrl = fn(params);
        if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
        prevUrlRef.current = newUrl;
        setUrl(newUrl);
        setError(false);
      } catch (e) {
        console.error("[PdfLivePreview] PDF generation failed:", e);
        if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
        prevUrlRef.current = null;
        setUrl(null);
        setError(true);
      }
      setGenerating(false);
    }, 400);

    return () => clearTimeout(timer);
  }, [serialized, type, fontReady]);

  useEffect(() => {
    return () => {
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
    };
  }, []);

  const handleDownload = () => {
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName || "document.pdf";
    a.click();
  };

  const handleFullscreen = () => {
    if (!canGenerate) return;
    try {
      const fn = type === "devis" ? previewDevisPdf : previewFacturePdf;
      const modalUrl = fn(params);
      if (onFullscreen) onFullscreen(modalUrl);
      else window.open(modalUrl, "_blank");
    } catch (e) { console.error("[PdfLivePreview] Fullscreen generation failed:", e); }
  };

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>
          Aperçu PDF
        </div>
        {canGenerate && (
          <div className="flex gap-0.5">
            <button onClick={handleFullscreen} disabled={generating}
              className="grid place-items-center w-7 h-7 rounded-lg transition-colors hover:opacity-70"
              style={{ color: "var(--muted)" }} title="Ouvrir en grand">
              <Maximize2 size={13} />
            </button>
            <button onClick={handleDownload} disabled={!url || generating}
              className="grid place-items-center w-7 h-7 rounded-lg transition-colors hover:opacity-70"
              style={{ color: "var(--muted)" }} title="Télécharger">
              <Download size={13} />
            </button>
          </div>
        )}
      </div>

      <div className="relative rounded-lg overflow-hidden" style={{ background: "#525659", aspectRatio: "210/297", minHeight: 280 }}>
        {!canGenerate && (
          <div className="absolute inset-0 grid place-items-center" style={{ background: "#525659" }}>
            <div className="text-center px-4">
              <div className="text-[11px] text-white/50 leading-relaxed">
                Sélectionnez un client et ajoutez des lignes pour voir l'aperçu.
              </div>
            </div>
          </div>
        )}

        {canGenerate && generating && (
          <div className="absolute inset-0 grid place-items-center z-10" style={{ background: "rgba(82,86,89,.7)" }}>
            <div className="flex flex-col items-center gap-1.5">
              <Loader2 size={18} className="animate-spin" style={{ color: "white" }} />
              <span className="text-[10px] text-white/50">Génération…</span>
            </div>
          </div>
        )}

        {canGenerate && error && !generating && (
          <div className="absolute inset-0 grid place-items-center z-10" style={{ background: "#525659" }}>
            <div className="flex flex-col items-center gap-1.5">
              <AlertCircle size={18} style={{ color: "#ef4444" }} />
              <span className="text-[10px] text-white/50">Aperçu indisponible</span>
            </div>
          </div>
        )}

        {url && (
          <iframe src={url} className="w-full h-full border-0" title="Aperçu PDF" style={{ minHeight: 280 }} />
        )}
      </div>
    </div>
  );
}
