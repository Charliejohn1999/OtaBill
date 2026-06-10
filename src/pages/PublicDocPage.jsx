import React, { useState, useEffect, useMemo } from "react";
import { Download, AlertCircle, Loader2, Moon, Sun, FileText, ReceiptText } from "lucide-react";
import { api } from "../utils/api";
import { BrandLockup } from "../components/BrandMark";
import { previewDevisPdf, previewFacturePdf, preloadManrope, setPdfUserOverride } from "../utils/generatePdf";
import { EUR } from "../utils";

function buildPdfParams(doc) {
  const lines = (doc.lines || []).map((l) => ({
    label: l.label,
    description: l.description || "",
    qty: Number(l.quantity) || 0,
    price: Number(l.unitPrice) || 0,
  }));
  const base = {
    docId: doc.number,
    date: doc.date || "",
    client: doc.client,
    lines,
    total: Number(doc.amount) || 0,
    payment: doc.payment || "",
    legal: doc.legal || "",
    pdfSettings: doc.pdfSettings || null,
    subtitle: doc.showSubtitle ? doc.subtitle : null,
  };
  if (doc.kind === "facture") {
    return { ...base, amount: Number(doc.amount) || 0, status: doc.status, fromDevis: doc.fromDevisNumber || "" };
  }
  return base;
}

export function PublicDocPage({ token, dark, setDark }) {
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pdfUrl, setPdfUrl] = useState(null);

  useEffect(() => {
    api.public.getDocument(token)
      .then(setDoc)
      .catch((err) => setError(err.message || "Document introuvable ou lien expiré."))
      .finally(() => setLoading(false));
  }, [token]);

  const params = useMemo(() => (doc ? buildPdfParams(doc) : null), [doc]);

  useEffect(() => {
    if (!doc || !params) return;
    let cancelled = false;
    let objectUrl = null;
    const render = async () => {
      try {
        setPdfUserOverride(doc.emitter);
        if (doc.pdfSettings?.pdfTheme === "epure") {
          await preloadManrope().catch(() => {});
        }
        if (cancelled) return;
        const fn = doc.kind === "devis" ? previewDevisPdf : previewFacturePdf;
        objectUrl = fn(params);
        setPdfUrl(objectUrl);
      } catch (err) {
        console.error("[PublicDocPage] PDF render failed:", err);
      } finally {
        setPdfUserOverride(null);
      }
    };
    render();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [doc, params]);

  const download = () => {
    if (!pdfUrl || !doc) return;
    const a = document.createElement("a");
    a.href = pdfUrl;
    a.download = `${doc.number}.pdf`;
    a.click();
  };

  const Icon = doc?.kind === "devis" ? FileText : ReceiptText;

  return (
    <div data-theme={dark ? "dark" : "light"} style={{ background: "var(--bg-app)", color: "var(--text-body)", fontFamily: "var(--font)", minHeight: "100vh" }}>
      <div className="aurora" />
      <div style={{ position: "relative", zIndex: 1 }} className="min-h-screen flex flex-col">
        <header className="flex items-center justify-between px-5 py-4 max-w-[860px] w-full mx-auto">
          <BrandLockup dark={dark} height={36} />
          <button onClick={() => setDark(!dark)} className="grid place-items-center w-9 h-9 rounded-xl"
            style={{ color: "var(--text-muted)", background: "var(--chip-bg)", border: "1px solid var(--chip-border)" }}>
            {dark ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </header>

        <main className="flex-1 w-full max-w-[860px] mx-auto px-5 pb-12">
          {loading && (
            <div className="flex items-center justify-center gap-2 py-24 text-sm" style={{ color: "var(--text-muted)" }}>
              <Loader2 size={16} className="animate-spin" /> Chargement du document…
            </div>
          )}

          {!loading && error && (
            <div className="flex flex-col items-center gap-3 py-24 text-center">
              <AlertCircle size={26} style={{ color: "var(--danger)" }} />
              <div className="text-sm font-medium" style={{ color: "var(--text-strong)" }}>Document introuvable</div>
              <div className="text-[13px] max-w-sm" style={{ color: "var(--text-muted)" }}>
                Ce lien n'est plus valide ou le document a été supprimé. Contactez la personne qui vous l'a envoyé.
              </div>
            </div>
          )}

          {!loading && doc && (
            <>
              <div className="flex flex-wrap items-center gap-3 rounded-2xl p-4 mb-5"
                style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)", boxShadow: "var(--glass-shadow)" }}>
                <div className="grid place-items-center w-10 h-10 rounded-xl shrink-0" style={{ background: "var(--accent-soft)", color: "var(--accent-fg)" }}>
                  <Icon size={18} />
                </div>
                <div className="flex-1 min-w-[180px]">
                  <div className="text-sm font-semibold" style={{ color: "var(--text-strong)", fontFamily: "var(--mono)" }}>
                    {doc.kind === "devis" ? "Devis" : "Facture"} {doc.number}
                  </div>
                  <div className="text-[12px]" style={{ color: "var(--text-muted)" }}>
                    {[doc.emitter?.company || doc.emitter?.name, doc.date].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold" style={{ color: "var(--text-strong)", fontFamily: "var(--mono)" }}>{EUR(Number(doc.amount) || 0)}</div>
                  <div className="text-[11px]" style={{ color: "var(--text-subtle)" }}>Total TTC</div>
                </div>
                <button onClick={download} disabled={!pdfUrl}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all active:scale-[.98]"
                  style={{ background: "var(--accent-grad)", color: "#fff", boxShadow: "0 8px 20px -8px var(--accent-glow)", opacity: pdfUrl ? 1 : 0.6 }}>
                  <Download size={15} /> Télécharger le PDF
                </button>
              </div>

              <div className="rounded-xl overflow-hidden" style={{ background: "#fff", aspectRatio: "210/297", boxShadow: "0 4px 24px rgba(0,0,0,.12)" }}>
                {pdfUrl ? (
                  <iframe src={pdfUrl} className="w-full h-full border-0" title={`${doc.kind} ${doc.number}`} />
                ) : (
                  <div className="grid place-items-center h-full">
                    <Loader2 size={20} className="animate-spin" style={{ color: "var(--accent)" }} />
                  </div>
                )}
              </div>
            </>
          )}
        </main>

        <footer className="py-5 text-center text-[11px]" style={{ color: "var(--text-subtle)" }}>
          Document partagé via OtaBill — devis et factures pour indépendants.
        </footer>
      </div>
    </div>
  );
}
