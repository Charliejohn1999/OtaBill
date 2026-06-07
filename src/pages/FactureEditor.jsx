import React, { useState, useEffect } from "react";
import { ChevronLeft, Trash2, AlertCircle, Save, Eye, Plus, History } from "lucide-react";
import { Badge, Btn, Card, selStyle } from "../components/primitives";
import { ConfirmModal } from "../modals/ConfirmModal";
import { PdfPreviewModal } from "../modals/PdfPreviewModal";
import { LabelAutocomplete } from "../components/ServicePicker";
import { SuggestionDrawer } from "../components/SuggestionPanel";
import { AskOtarieLineButton, AskOtarieLineDialog } from "../components/AskOtarieLineDialog";
import { PdfLivePreview } from "../components/PdfLivePreview";
import { EUR, today } from "../utils";
import { api } from "../utils/api";
import { previewFacturePdf } from "../utils/generatePdf";
import { DocPdfSettings } from "../components/DocPdfSettings";
import { normalizeDocumentSettings, getCachedDocumentSettings } from "../utils/documentSettings";

const emptyLine = () => ({ label: "", description: "", qty: 1, price: 0 });

export function FactureEditor({ go, toast, id, clients, devis, factures, onSave, onDelete }) {
  const existing = id && factures.find(x => x.id === id);
  const acceptedDevis = devis.filter(d => d.status === "accepté");
  const [mode, setMode] = useState(existing?.fromDevis ? "convert" : "manual");
  const [src, setSrc] = useState(existing?.fromDevis || acceptedDevis[0]?.id || "");
  const [clientId, setClientId] = useState(existing?.clientId || clients[0]?.id || "");
  const [lines, setLines] = useState(() => {
    if (existing?.lines?.length) return existing.lines.map(l => ({ ...l }));
    return [emptyLine()];
  });
  const userProfile = (() => { try { return JSON.parse(localStorage.getItem("otabill_user") || "{}"); } catch { return {}; } })();
  const [payment, setPayment] = useState(existing?.payment || userProfile.paymentTerms || "Paiement à réception par virement.");
  const [legal, setLegal] = useState(existing?.legal || userProfile.legalMentions || "TVA non applicable, art. 293 B du CGI.");
  const [status, setStatus] = useState(existing?.status || "impayé");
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

  const srcDevis = devis.find(d => d.id === src);
  const alreadyConverted = (devisId) => factures.some(f => f.fromDevis === devisId && f.id !== existing?.id);
  const srcAlreadyConverted = mode === "convert" && src && alreadyConverted(src);

  const effectiveLines = mode === "convert" && srcDevis ? srcDevis.lines : lines;
  const effectiveClient = mode === "convert" && srcDevis ? srcDevis.clientId : clientId;
  const total = effectiveLines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.price) || 0), 0);
  const validLines = effectiveLines.filter(l => l.label.trim() && Number(l.price) > 0);

  const canSave = existing
    ? true
    : mode === "convert" ? (srcDevis && !srcAlreadyConverted && validLines.length > 0) : (validLines.length > 0);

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

  const importFromDevis = () => {
    if (srcDevis?.lines?.length) {
      setLines(srcDevis.lines.map(l => ({ ...l })));
      setMode("manual");
      setClientId(srcDevis.clientId);
      if (srcDevis.payment) setPayment(srcDevis.payment);
      if (srcDevis.legal) setLegal(srcDevis.legal);
    }
  };

  const save = async () => {
    if (!canSave) return;
    const f = {
      id: existing?.id || null,
      clientId: effectiveClient,
      fromDevis: mode === "convert" ? src : null,
      amount: total,
      status,
      date: existing?.date || today(),
      due: status === "payé" ? "Réglée" : "À réception",
      payment,
      legal,
      pdfSettings,
      lines: validLines.map(l => ({ label: l.label, description: l.description || "", qty: Number(l.qty), price: Number(l.price) })),
    };
    try {
      const result = await onSave(f);
      toast(existing ? "Facture mise à jour" : "Facture " + (result?.number || "") + " créée");
      api.services.memorize(validLines.map(l => ({ label: l.label, description: l.description || null, unitPrice: Number(l.price), unit: null }))).catch(() => {});
      go("factures");
    } catch (err) {
      toast(err.message || "Impossible d’enregistrer la facture. Un numéro existe déjà, réessaie.");
    }
  };

  const confirmDelete = async () => {
    if (!existing?.id) return;
    try {
      await onDelete(existing.id);
      setConfirm(false);
      toast("Facture supprimée");
      go("factures");
    } catch (err) {
      toast("Erreur : " + (err.message || "Suppression impossible"));
    }
  };

  return (
    <div className="p-5 md:p-8 max-w-[1180px] xl:max-w-[1400px] mx-auto w-full">
      <button onClick={() => go("factures")} className="inline-flex items-center gap-1 text-sm mb-4" style={{ color: "var(--muted)" }}><ChevronLeft size={16} /> Factures</button>

      <div className="grid lg:grid-cols-[1fr_340px] xl:grid-cols-[1fr_440px] gap-5">
        <div className="flex flex-col gap-4">
          {!existing && (
            <Card>
              <div className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: "var(--faint)" }}>Mode de création</div>
              <div className="flex gap-2 mb-4">
                {[["convert", "Depuis un devis accepté"], ["manual", "Création manuelle"]].map(([m, label]) => (
                  <button key={m} onClick={() => setMode(m)} className="flex-1 px-4 py-3 rounded-xl text-sm font-medium text-left transition-all"
                    style={{ background: mode === m ? "var(--accent-soft)" : "var(--surface2)", border: `1px solid ${mode === m ? "var(--accent)" : "var(--border)"}`, color: mode === m ? "var(--accent-text)" : "var(--muted)" }}>
                    {label}
                  </button>
                ))}
              </div>

              {mode === "convert" && (
                <div>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Devis source (statut accepté)</span>
                    <select value={src} onChange={e => setSrc(e.target.value)} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
                      {acceptedDevis.length === 0 && <option>Aucun devis accepté</option>}
                      {acceptedDevis.map(d => <option key={d.id} value={d.id} disabled={alreadyConverted(d.id)}>{d.number} — {clients.find(c => c.id === d.clientId)?.name} · {EUR(d.amount)}{alreadyConverted(d.id) ? " (déjà facturé)" : ""}</option>)}
                    </select>
                  </label>
                  {srcAlreadyConverted && (
                    <div className="flex items-center gap-2 mt-2 px-3 py-2 rounded-xl text-[13px]" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
                      <AlertCircle size={14} /> Ce devis a déjà été converti en facture.
                    </div>
                  )}
                  {acceptedDevis.length === 0 && (
                    <div className="flex items-center gap-2 mt-2 px-3 py-2 rounded-xl text-[13px]" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
                      <AlertCircle size={14} /> Aucun devis avec le statut « accepté ».
                    </div>
                  )}
                </div>
              )}

              {mode === "manual" && (
                <label className="flex flex-col gap-1.5">
                  <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Client</span>
                  <select value={clientId} onChange={e => setClientId(e.target.value)} className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
                    {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
              )}
            </Card>
          )}

          {mode === "convert" && !existing && srcDevis && srcDevis.lines?.length > 0 && (
            <Card pad={false}>
              <div className="px-5 pt-4 pb-2 flex items-center justify-between">
                <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>Lignes du devis</div>
              </div>
              <div className="px-5 pb-4">
                {srcDevis.lines.map((l, i) => (
                  <div key={i} className="flex items-center gap-3 py-2.5 text-sm" style={{ borderTop: i ? "1px solid var(--border2)" : "none" }}>
                    <div className="flex-1">
                      <span style={{ color: "var(--text)" }}>{l.label}</span>
                      {l.description && <span className="ml-2 text-xs" style={{ color: "var(--faint)" }}>— {l.description}</span>}
                    </div>
                    <span className="font-mono text-xs" style={{ color: "var(--faint)" }}>{l.qty} ×</span>
                    <span className="font-mono w-20 text-right" style={{ color: "var(--faint)" }}>{EUR(l.price)}</span>
                    <span className="font-mono font-medium w-20 text-right" style={{ color: "var(--text)" }}>{EUR((Number(l.qty) || 0) * (Number(l.price) || 0))}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {(mode === "manual" || existing) && (
            <Card pad={false}>
              <div className="px-5 pt-4 pb-2 flex items-center justify-between">
                <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>Lignes de facturation</div>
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
          )}

          <Card>
            <div className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: "var(--faint)" }}>Conditions</div>
            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Conditions de paiement</span>
                <input value={payment} onChange={e => setPayment(e.target.value)} placeholder="Ex : Paiement à réception par virement."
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
            docType="facture"
          />
        </div>

        <div className="flex flex-col gap-4 lg:sticky lg:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto h-fit">
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>Récapitulatif</div>
              {existing && <Badge kind={existing.status}>{existing.status}</Badge>}
            </div>
            <div className="text-[13px] flex flex-col gap-1.5" style={{ color: "var(--muted)" }}>
              <div className="flex justify-between"><span>Client</span><span style={{ color: "var(--text)" }}>{clients.find(c => c.id === effectiveClient)?.name || "—"}</span></div>
              <div className="flex justify-between"><span>Numéro</span><span className="font-mono" style={{ color: "var(--text)" }}>{existing?.number || "Attribué à la création"}</span></div>
              {mode === "convert" && srcDevis && <div className="flex justify-between"><span>Devis source</span><span className="font-mono" style={{ color: "var(--text)" }}>{srcDevis.number}</span></div>}
              <div className="flex justify-between"><span>Lignes</span><span style={{ color: "var(--text)" }}>{validLines.length}</span></div>
            </div>

            <label className="flex flex-col gap-1.5 mt-4">
              <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Statut</span>
              <select value={status} onChange={e => setStatus(e.target.value)} className="px-3 py-2.5 rounded-xl text-sm outline-none capitalize" style={selStyle}>
                {["impayé", "payé"].map(s => <option key={s}>{s}</option>)}
              </select>
            </label>

            <div className="flex justify-between items-baseline px-4 py-3 rounded-xl mt-4" style={{ background: "var(--accent)" }}>
              <span className="text-sm font-medium text-white/90">Total à régler</span>
              <span className="font-mono text-xl font-semibold text-white">{EUR(total)}</span>
            </div>

            <div className="flex flex-col gap-2 mt-4">
              <Btn icon={Save} onClick={save} disabled={!canSave}>{existing ? "Mettre à jour" : "Créer la facture"}</Btn>
              <div className="xl:hidden">
                {existing && <Btn variant="soft" icon={Eye} onClick={() => {
                  if (validLines.length === 0) { toast("Ajoutez au moins une ligne."); return; }
                  const cl = clients.find(c => c.id === effectiveClient);
                  const url = previewFacturePdf({
                    docId: existing.number,
                    date: existing.date || today(),
                    client: cl || { name: "—", contact: "", email: "", phone: "", city: "" },
                    amount: total,
                    status,
                    fromDevis: srcDevis?.number || existing.fromDevisNumber || "",
                    lines: validLines,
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
              type="facture"
              params={{
                docId: existing?.number || "APERÇU",
                date: existing?.date || today(),
                client: clients.find(c => c.id === effectiveClient) || { name: "—", contact: "", email: "", phone: "", city: "" },
                amount: total,
                status,
                fromDevis: srcDevis?.number || existing?.fromDevisNumber || "",
                lines: validLines,
                payment,
                legal,
                pdfSettings,
              }}
              fileName={(existing?.number || "facture") + ".pdf"}
              disabled={!effectiveClient || validLines.length === 0}
              onFullscreen={(url) => setPdfPreview({ url, name: (existing?.number || "facture") + ".pdf" })}
            />
          </div>
        </div>
      </div>

      {confirm && <ConfirmModal title="Supprimer la facture" message={`Supprimer "${existing?.number}" ?`}
        onCancel={() => setConfirm(false)} onConfirm={confirmDelete} />}
      {pdfPreview && <PdfPreviewModal blobUrl={pdfPreview.url} fileName={pdfPreview.name} onClose={() => setPdfPreview(null)} />}
      {showSuggestions && <SuggestionDrawer suggestions={suggestions} onSelect={handleSuggestionSelect} onClose={() => setShowSuggestions(false)} />}
      <AskOtarieLineDialog open={showAskOtarie} onClose={() => setShowAskOtarie(false)} onInsert={handleAskLineInsert} />
    </div>
  );
}
