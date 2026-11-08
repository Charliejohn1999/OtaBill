import React, { useState, useEffect, useRef } from "react";
import { Loader2, AlertCircle } from "lucide-react";
import { rasterizePdf } from "../utils/pdfRaster";

/**
 * Aperçu PDF « premium » : rastérise le PDF en images de pages (pdf.js) et les
 * échange de façon fluide (cross-fade, scroll préservé, sans chrome de lecteur
 * natif ni flash de rechargement).
 *
 * props:
 *  - getBlob: async ({ signal }) => Blob   (rendu du PDF, moteur au choix de l'appelant)
 *  - serialized: string | null             (clé de dépendance ; null = rien à générer)
 *  - disabled, debounce, placeholder
 *  - className / style : style du cadre extérieur (taille, ratio, fond…)
 */
export function PdfCanvasPreview({ getBlob, serialized, disabled = false, debounce = 500, placeholder = null, className = "", style = {} }) {
  const [current, setCurrent] = useState(null); // { id, pages: string[] }
  const [incoming, setIncoming] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(false);

  const scrollRef = useRef(null);
  const overlayRef = useRef(null);
  const currentRef = useRef(null);
  const incomingRef = useRef(null);
  const reqRef = useRef(0);

  const canGenerate = !disabled && serialized != null;

  useEffect(() => { currentRef.current = current; }, [current]);
  useEffect(() => { incomingRef.current = incoming; }, [incoming]);

  useEffect(() => {
    if (!canGenerate) {
      setCurrent(null); setIncoming(null);
      currentRef.current = null; incomingRef.current = null;
      setGenerating(false); setError(false);
      return;
    }
    setGenerating(true);
    setError(false);
    const controller = new AbortController();
    const myReq = ++reqRef.current;
    const stale = () => controller.signal.aborted || myReq !== reqRef.current;

    const timer = setTimeout(async () => {
      try {
        const blob = await getBlob({ signal: controller.signal });
        if (stale()) return;
        const buf = await blob.arrayBuffer();
        if (stale()) return;
        const width = scrollRef.current?.clientWidth || 720;
        const { pages } = await rasterizePdf(buf, { targetWidth: width });
        if (stale()) return;
        const next = { id: myReq, pages };
        if (!currentRef.current) {
          currentRef.current = next;
          setCurrent(next);
          setGenerating(false);
        } else {
          setIncoming(next); // cross-fade (cf. effet ci-dessous)
        }
      } catch (e) {
        if (stale()) return;
        console.error("[PdfCanvasPreview] rendu échoué:", e);
        setError(true);
        setGenerating(false);
      }
    }, debounce);

    return () => { controller.abort(); clearTimeout(timer); };
  }, [serialized]); // eslint-disable-line react-hooks/exhaustive-deps

  const promote = () => {
    if (incomingRef.current) {
      currentRef.current = incomingRef.current;
      setCurrent(incomingRef.current);
      incomingRef.current = null;
      setIncoming(null);
    }
    setGenerating(false);
  };

  // Cross-fade de la couche entrante par-dessus l'aperçu courant.
  useEffect(() => {
    if (!incoming) return;
    const el = overlayRef.current;
    if (!el) return;
    el.style.opacity = "0";
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => {
      if (overlayRef.current) overlayRef.current.style.opacity = "1";
    }));
    // Filet de sécurité si transitionend ne se déclenche pas (onglet en arrière-plan…).
    const fallback = setTimeout(promote, 450);
    return () => { cancelAnimationFrame(raf); clearTimeout(fallback); };
  }, [incoming]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { /* cleanup : dataURLs, rien à révoquer */ }, []);

  const renderPages = (pages) => (
    <div className="flex flex-col gap-3">
      {pages.map((src, i) => (
        <img key={i} src={src} alt={`Page ${i + 1}`} draggable={false}
          className="w-full block rounded-[3px]"
          style={{ boxShadow: "0 2px 12px rgba(0,0,0,.18), 0 0 0 1px rgba(0,0,0,.04)" }} />
      ))}
    </div>
  );

  return (
    <div className={`relative overflow-hidden ${className}`} style={style}>
      {!canGenerate && (
        <div className="absolute inset-0 grid place-items-center">{placeholder}</div>
      )}

      {canGenerate && (
        <div ref={scrollRef} className="absolute inset-0 overflow-y-auto p-4">
          <div className="relative">
            {current ? renderPages(current.pages) : <div style={{ aspectRatio: "210/297" }} />}

            {incoming && (
              <div ref={overlayRef} onTransitionEnd={promote}
                className="absolute inset-0 overflow-hidden"
                style={{ opacity: 0, transition: "opacity 260ms ease" }}>
                {renderPages(incoming.pages)}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Premier rendu : loader plein */}
      {canGenerate && generating && !current && !error && (
        <div className="absolute inset-0 grid place-items-center">
          <Loader2 size={22} className="animate-spin" style={{ color: "var(--accent)" }} />
        </div>
      )}

      {/* Régénération : puce discrète, l'aperçu courant reste visible */}
      {canGenerate && generating && current && (
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full backdrop-blur-sm"
          style={{ background: "rgba(17,17,17,.6)" }}>
          <Loader2 size={11} className="animate-spin" style={{ color: "#fff" }} />
          <span className="text-[10px] font-medium text-white/90">Mise à jour…</span>
        </div>
      )}

      {canGenerate && error && !current && (
        <div className="absolute inset-0 grid place-items-center">
          <div className="flex flex-col items-center gap-1.5">
            <AlertCircle size={20} style={{ color: "var(--danger)" }} />
            <span className="text-[11px]" style={{ color: "var(--faint)" }}>Aperçu indisponible</span>
          </div>
        </div>
      )}
    </div>
  );
}
