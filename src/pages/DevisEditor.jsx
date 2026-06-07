import React, { useState, useEffect } from "react";
import { ChevronLeft, Trash2, Save, Eye, Plus, History } from "lucide-react";
import { Btn, Card, selStyle } from "../components/primitives";
import { ConfirmModal } from "../modals/ConfirmModal";
import { PdfPreviewModal } from "../modals/PdfPreviewModal";
import { LabelAutocomplete } from "../components/ServicePicker";
import { SuggestionDrawer } from "../components/SuggestionPanel";
import { AskOtarieLineButton, AskOtarieLineDialog } from "../components/AskOtarieLineDialog";
import { PdfLivePreview } from "../components/PdfLivePreview";
import { EUR, today } from "../utils";
import { api } from "../utils/api";
import { previewDevisPdf } from "../utils/generatePdf";
import { DocPdfSettings } from "../components/DocPdfSettings";
import { normalizeDocumentSettings, getCachedDocumentSettings } from "../utils/documentSettings";

const emptyLine = () => ({ label: "", description: "", qty: 1, price: 0 });

export function DevisEditor({ go, toast, prefill, id, clients, devis, onSave, onDelete, onAiDraftUsed }) {
  const existing = id && devis.find(d => d.id === id);
  const isAiPrefill = Boolean(prefill?.aiDraftId);
  const [clientId, setClientId] = useState(prefill?.clientId || existing?.clientId || clients[0]?.id || "");
  const [lines, setLines] = useState(() => {
    if (existing?.lines?.length) return existing.lines.map(l => ({ ...l }));
    if (prefill?.lines?.length) return prefill.lines.map(l => ({ ...l }));
    return [emptyLine()];
  });
  const userProfile = (() => { try { return JSON.parse(localStorage.getItem("otabill_user") || "{}"); } catch { return {}; } })();
  const [payment, setPayment] = useState(existing?.payment || prefill?.payment || userProfile.paymentTerms || "Paiement à réception par virement.");
  const [legal, setLegal] = useState(existing?.legal || prefill?.legal || userProfile.legalMentions || "TVA non applicable, art. 293 B du CGI.");
  const [status, setStatus] = useState(existing?.status || "brouillon");
  const [confirm, setConfirm] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showAskOtarie, setShowAskOtarie] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  useEffect(() => { api.services.list().then(setSuggestions).catch(() => {}); }, []);
  const globalDocSettings = getCachedDocumentSettings();
  const [pdfSettings, setPdfSettings] = useState(() => {
    return normalizeDocumentSettings(existing?.pdfSettings || globalDocSettings);
  });

  const updateLine = (i, field, value) => {
    setLines(prev => prev.map((l, idx) => idx === i ? { ...l, [field]: value } : l));
  };
  const removeLine = (i) => setLines(prev => prev.filter((_, idx) => idx !== i));
  const addLine = () => setLines(prev => [...prev, emptyLine()]);

  const handleSuggestionSelect = (s) => {
    setLines(prev => [...prev, { label: s.label, description: s.description || "", qty: 1, price: s.lastPrice }]);
  };
  const handleAskLineInsert = (line) => {
    setLines(prev => [...prev, line]);
  };

  const total = lines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.price) || 0), 0);
  const validLines = lines.filter(l => l.label.trim() && Number(l.price) > 0);

  const save = async () => {
    if (!clientId) { toast("Sélectionnez un client avant d'enregistrer le devis."); return; }
    if (validLines.length === 0) { toast("Ajoutez au moins une ligne."); return; }
    const d = {
      id: existing?.id || null,
      clientId,
      amount: total,
      status,
      date: existing?.date || today(),
      payment,
      legal,
      pdfSettings,
      lines: validLines.map(l => ({ label: l.label, description: l.description || "", qty: Number(l.qty), price: Number(l.price) })),
    };
    try {
      const result = await onSave(d);
      if (!result?.id) throw new Error("Le devis n'a pas pu être enregistré.");
      if (!existing && prefill?.aiDraftId && onAiDraftUsed) {
        try { await onAiDraftUsed(prefill.aiDraftId, result.id); } catch { /* Le devis est créé, l'historique pourra être relancé plus tard. */ }
      }
      toast(existing ? "Devis mis à jour" : "Devis enregistré avec succès");
      api.services.memorize(validLines.map(l => ({ label: l.label, description: l.description || null, unitPrice: Number(l.price), unit: null }))).catch(() => {});
      go("devis");
    } catch (err) {
      toast(err.message || "Impossible d’enregistrer le devis. Un numéro existe déjà, réessaie.");
    }
  };

  const confirmDelete = async () => {
    if (!existing?.id) return;
    try {
      await onDelete(existing.id);
      setConfirm(false);
      toast("Devis supprimé");
      go("devis");
    } catch (err) {
      toast("Erreur : " + (err.message || "Suppression impossible"));
    }
  };

  if (clients.length === 0) return <div className="p-8 text-center" style={{ color: "var(--muted)" }}>Créez d'abord un client.</div>;

  return (
    <div className="p-5 md:p-8 max-w-[1180px] xl:max-w-[1400px] mx-auto w-full">
      <button onClick={() => go("devis")} className="inline-flex items-center gap-1 text-sm mb-4" style={{ color: "var(--muted)" }}><ChevronLeft size={16} /> Devis</button>
      {isAiPrefill && !existing && (
        <div className="mb-4 rounded-xl px-4 py-3 text-sm" style={{ background: "var(--accent-soft)", color: "var(--accent-text)", border: "1px solid var(--accent)" }}>
          <span className="font-semibold">Brouillon IA</span> — sélectionnez un client puis cliquez sur Enregistrer le devis.
        </div>
      )}
      <div className="grid lg:grid-cols-[1fr_340px] xl:grid-cols-[1fr_440px] gap-5">
        <div className="flex flex-col gap-4">
          <Card>
            <div className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: "var(--faint)" }}>1 · Client</div>
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Client</span>
              <select value={clientId} onChange={e => setClientId(e.target.value)} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
                <option value="">Sélectionner un client</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          </Card>

          <Card pad={false}>
            <div className="px-5 pt-4 pb-2 flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>2 · Lignes de prestation</div>
            </div>
            <div className="px-5 pb-4">
              {lines.map((l, i) => (
                <div key={i} className="py-3 flex flex-col gap-2" style={{ borderTop: i ? "1px solid var(--border2)" : "none" }}>
                  <div className="flex items-start gap-2">
                    <div className="flex-1 flex flex-col gap-2">
                      <LabelAutocomplete value={l.label} onChange={v => updateLine(i, "label", v)} suggestions={suggestions}
                        onSelect={(s) => setLines(prev => prev.map((line, idx) => idx === i ? { ...line, label: s.label, description: s.description || "", price: s.lastPrice } : line))} />
                      <input value={l.description} onChange={e => updateLine(i, "description", e.target.value)} placeholder="Description (optionnel)"
                        className="px-3 py-1.5 rounded-lg text-xs outline-none w-full" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--muted)" }} />
                    </div>
                    {lines.length > 1 && (
                      <button onClick={() => removeLine(i)} className="mt-2 shrink-0" title="Supprimer">
                        <Trash2 size={14} style={{ color: "var(--faint)" }} />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-xs" style={{ color: "var(--muted)" }}>
                      Qté
                      <input type="number" min="0.01" step="0.01" value={l.qty} onChange={e => updateLine(i, "qty", e.target.value)}
                        className="w-16 px-2 py-1.5 rounded-lg text-sm outline-none font-mono text-center" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
                    </label>
                    <label className="flex items-center gap-1.5 text-xs" style={{ color: "var(--muted)" }}>
                      Prix unit.
                      <input type="number" min="0" step="0.01" value={l.price} onChange={e => updateLine(i, "price", e.target.value)}
                        className="w-24 px-2 py-1.5 rounded-lg text-sm outline-none font-mono text-right" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
                    </label>
                    <span className="ml-auto font-mono text-sm font-medium" style={{ color: "var(--text)" }}>
                      {EUR((Number(l.qty) || 0) * (Number(l.price) || 0))}
                    </span>
                  </div>
                </div>
              ))}
              <div className="mt-3 pt-3 flex flex-col sm:flex-row sm:items-center gap-2" style={{ borderTop: "1px solid var(--border2)" }}>
                <button onClick={addLine} className="inline-flex items-center justify-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
                  <Plus size={13} /> Ajouter une ligne
                </button>
                <button onClick={() => setShowSuggestions(true)} className="inline-flex items-center justify-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg" style={{ background: "var(--surface2)", color: "var(--muted)", border: "1px solid var(--border)" }}>
                  <History size={13} /> Réutiliser une ligne
                </button>
                <AskOtarieLineButton onClick={() => setShowAskOtarie(true)} />
              </div>
            </div>
          </Card>

          <Card>
            <div className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: "var(--faint)" }}>3 · Conditions</div>
            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Conditions de paiement</span>
                <input value={payment} onChange={e => setPayment(e.target.value)} placeholder="Ex : 30% à la commande, solde à la livraison"
                  className="px-3 py-2 rounded-xl text-sm outline-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Mentions légales</span>
                <input value={legal} onChange={e => setLegal(e.target.value)} placeholder="Ex : TVA non applicable, art. 293 B du CGI."
                  className="px-3 py-2 rounded-xl text-sm outline-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
              </label>
            </div>
          </Card>

          <DocPdfSettings
            settings={pdfSettings}
            onChange={setPdfSettings}
            globalSettings={globalDocSettings}
            docType="devis"
          />
        </div>

        <div className="flex flex-col gap-4 lg:sticky lg:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto h-fit">
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>Récapitulatif</div>
              <select value={status} onChange={e => setStatus(e.target.value)} className="text-xs px-2 py-1 rounded-lg outline-none capitalize" style={selStyle}>
                {["brouillon", "envoyé", "accepté", "refusé"].map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="text-[13px] flex flex-col gap-1.5" style={{ color: "var(--muted)" }}>
              <div className="flex justify-between"><span>Client</span><span style={{ color: "var(--text)" }}>{clients.find(c => c.id === clientId)?.name || "—"}</span></div>
              <div className="flex justify-between"><span>Numéro</span><span className="font-mono" style={{ color: "var(--text)" }}>{existing?.number || "Attribué à la création"}</span></div>
              <div className="flex justify-between"><span>Lignes</span><span style={{ color: "var(--text)" }}>{validLines.length}</span></div>
            </div>
            <div className="flex justify-between items-baseline px-4 py-3 rounded-xl mt-4" style={{ background: "var(--accent)" }}>
              <span className="text-sm font-medium text-white/90">Total HT</span>
              <span className="font-mono text-xl font-semibold text-white">{EUR(total)}</span>
            </div>
            <div className="flex flex-col gap-2 mt-4">
              <Btn icon={Save} onClick={save}>{existing ? "Mettre à jour" : "Enregistrer le devis"}</Btn>
              <div className="xl:hidden">
                {existing && <Btn variant="soft" icon={Eye} onClick={() => {
                  if (validLines.length === 0) { toast("Ajoutez au moins une ligne."); return; }
                  const client = clients.find(c => c.id === clientId);
                  const url = previewDevisPdf({
                    docId: existing.number,
                    date: existing.date || today(),
                    client,
                    lines: validLines,
                    total,
                    payment,
                    legal,
                    pdfSettings,
                  });
                  setPdfPreview({ url, name: existing.number + ".pdf" });
                }}>Aperçu PDF</Btn>}
              </div>
              {existing && <Btn variant="danger" icon={Trash2} onClick={() => setConfirm(true)}>Supprimer</Btn>}
            </div>
          </Card>

          <div className="hidden xl:block">
            <PdfLivePreview
              type="devis"
              params={{
                docId: existing?.number || "APERÇU",
                date: existing?.date || today(),
                client: clients.find(c => c.id === clientId) || { name: "—", contact: "", email: "", phone: "", city: "" },
                lines: validLines,
                total,
                payment,
                legal,
                pdfSettings,
              }}
              fileName={(existing?.number || "devis") + ".pdf"}
              disabled={!clientId || validLines.length === 0}
              onFullscreen={(url) => setPdfPreview({ url, name: (existing?.number || "devis") + ".pdf" })}
            />
          </div>
        </div>
      </div>
      {confirm && <ConfirmModal title="Supprimer le devis" message={`Supprimer "${existing?.number}" ?`}
        onCancel={() => setConfirm(false)} onConfirm={confirmDelete} />}
      {pdfPreview && <PdfPreviewModal blobUrl={pdfPreview.url} fileName={pdfPreview.name} onClose={() => setPdfPreview(null)} />}
      {showSuggestions && <SuggestionDrawer suggestions={suggestions} onSelect={handleSuggestionSelect} onClose={() => setShowSuggestions(false)} />}
      <AskOtarieLineDialog open={showAskOtarie} onClose={() => setShowAskOtarie(false)} onInsert={handleAskLineInsert} />
    </div>
  );
}
