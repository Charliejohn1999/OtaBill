import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Pen, FileText, CreditCard, Palette, Plus, History,
  Eye, EyeOff, RotateCcw, Trash2, AlertCircle, ArrowRight, Send
} from "lucide-react";
import { Btn, Badge, Switch, selStyle } from "../components/primitives";
import { EditorTopBar, ClientCard, ArticleCard, FinancialSummary, DocPreview, EditorSection, EditorOptionsPanel, useArticleDrag, useVatInfo } from "../components/EditorShared";
import { computeBreakdown } from "../utils/vat";
import { ConfirmModal } from "../modals/ConfirmModal";
import { PdfPreviewModal } from "../modals/PdfPreviewModal";
import { SendDocumentModal } from "../modals/SendDocumentModal";
import { SuggestionDrawer } from "../components/SuggestionPanel";
import { AskOtaLineButton, AskOtaLineDialog } from "../components/AskOtaLineDialog";
import { EUR, today } from "../utils";
import { qrBillHint } from "../utils/qrBill";
import { api } from "../utils/api";
import { renderPreviewUrl } from "../utils/pdfRender";
import { normalizeDocumentSettings, getCachedDocumentSettings, DEFAULT_DOCUMENT_SETTINGS } from "../utils/documentSettings";

const emptyLine = () => ({ label: "", description: "", unit: "", qty: 1, price: 0 });

export function FactureEditor({ go, toast, id, clients, devis, factures, onSave, onSend, onDelete, onCreateAvoir }) {
  const existing = id && factures.find(x => x.id === id);
  // Facture émise : contenu inaltérable (loi FR/CH). L'éditeur passe en
  // lecture seule et propose la correction par avoir.
  const isIssued = Boolean(existing?.issuedAt);
  const acceptedDevis = devis.filter(d => d.status === "accepté");

  const [mode, setMode] = useState(existing?.fromDevis ? "convert" : "manual");
  const [src, setSrc] = useState(existing?.fromDevis || acceptedDevis[0]?.id || "");
  const [clientId, setClientId] = useState(existing?.clientId || clients[0]?.id || "");
  const [lines, setLines] = useState(() => {
    if (existing?.lines?.length) return existing.lines.map(l => ({ ...l, unit: l.unit || "" }));
    return [emptyLine()];
  });
  const userProfile = (() => { try { return JSON.parse(localStorage.getItem("otabill_user") || "{}"); } catch { return {}; } })();
  const [payment, setPayment] = useState(existing?.payment || userProfile.paymentTerms || "Paiement à réception par virement.");
  const [legal, setLegal] = useState(existing?.legal || userProfile.legalMentions || "TVA non applicable, art. 293 B du CGI.");
  const [status, setStatus] = useState(existing?.status || "impayé");
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);
  const [savedId, setSavedId] = useState(existing?.id || null);
  // Miroir synchrone de savedId : l'état React est mis à jour de façon
  // asynchrone, donc deux sauvegardes rapprochées (auto-save + clic « Émettre »)
  // pouvaient recréer une 2e facture → 409 (numéro/devis déjà pris).
  const savedIdRef = useRef(existing?.id || null);
  const creatingRef = useRef(false);
  const [confirm, setConfirm] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);
  const [sendDoc, setSendDoc] = useState(null);
  const [sending, setSending] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showAskOta, setShowAskOta] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showOptions, setShowOptions] = useState(false);
  const globalDocSettings = getCachedDocumentSettings();
  const [pdfSettings, setPdfSettings] = useState(() => normalizeDocumentSettings(existing?.pdfSettings || globalDocSettings));
  const [subtitle, setSubtitle] = useState(existing?.subtitle || "");
  const [showSubtitle, setShowSubtitle] = useState(existing?.showSubtitle || false);

  useEffect(() => { api.services.list().then(setSuggestions).catch(() => {}); }, []);

  const srcDevis = devis.find(d => d.id === src);
  const alreadyConverted = (devisId) => factures.some(f => f.fromDevis === devisId && f.id !== existing?.id);
  const srcAlreadyConverted = mode === "convert" && src && alreadyConverted(src);

  const effectiveLines = mode === "convert" && srcDevis && !existing ? srcDevis.lines : lines;
  const effectiveClient = mode === "convert" && srcDevis && !existing ? srcDevis.clientId : clientId;
  const client = clients.find(c => c.id === effectiveClient);
  const total = effectiveLines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.price) || 0), 0);
  const { vatInfo, vatOptions } = useVatInfo();
  const breakdown = computeBreakdown(effectiveLines, vatInfo);
  const validLines = effectiveLines.filter(l => l.label.trim() && Number(l.price) > 0);
  const canSave = (existing || savedId) ? true : mode === "convert" ? (srcDevis && !srcAlreadyConverted && validLines.length > 0) : validLines.length > 0;

  const updateLine = useCallback((i, field, value) => {
    setLines(prev => prev.map((l, idx) => idx === i ? { ...l, [field]: value } : l));
  }, []);
  const removeLine = useCallback((i) => setLines(prev => prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev), []);
  const duplicateLine = useCallback((i) => setLines(prev => { const copy = { ...prev[i] }; const next = [...prev]; next.splice(i + 1, 0, copy); return next; }), []);
  const addLine = useCallback(() => setLines(prev => [...prev, emptyLine()]), []);
  const handleSuggestionSelect = useCallback((s) => {
    setLines(prev => [...prev, { label: s.label, description: s.description || "", unit: "", qty: 1, price: s.lastPrice }]);
  }, []);
  const handleAskLineInsert = useCallback((generatedLines) => {
    setLines(prev => [...prev, ...generatedLines.map(line => ({ ...line, unit: "" }))]);
  }, []);

  const { dragIdx, dragOverIdx, getDragHandlers } = useArticleDrag(lines, setLines);

  const importFromDevis = () => {
    if (srcDevis?.lines?.length) {
      setLines(srcDevis.lines.map(l => ({ ...l, unit: l.unit || "" })));
      setMode("manual");
      setClientId(srcDevis.clientId);
      if (srcDevis.payment) setPayment(srcDevis.payment);
      if (srcDevis.legal) setLegal(srcDevis.legal);
    }
  };

  const save = async (navigate = true, { silent = false } = {}) => {
    if (!canSave) return;
    if (isIssued) {
      toast("Cette facture est émise et ne peut plus être modifiée. Crée un avoir pour la corriger.");
      return;
    }
    const targetId = existing?.id || savedIdRef.current || savedId;
    // Réutilise l'id déjà créé : un auto-save ne doit jamais recréer un doublon.
    if (!targetId && creatingRef.current) return;
    if (!targetId) creatingRef.current = true;
    setSaving(true);
    const f = {
      id: targetId, clientId: effectiveClient,
      fromDevis: mode === "convert" ? src : null, amount: total, status,
      date: existing?.date || today(), due: status === "payée" || status === "payé" ? "Réglée" : "À réception",
      payment, legal, pdfSettings,
      subtitle: subtitle || null, showSubtitle,
      lines: validLines.map(l => ({ label: l.label, description: l.description || "", qty: Number(l.qty), price: Number(l.price) })),
    };
    try {
      const result = await onSave(f);
      if (result?.id) { savedIdRef.current = result.id; setSavedId(result.id); }
      setLastSaved(new Date());
      api.services.memorize(validLines.map(l => ({ label: l.label, description: l.description || null, unitPrice: Number(l.price), unit: null }))).catch(() => {});
      if (navigate) { toast(existing ? "Facture mise à jour" : "Facture " + (result?.number || "") + " créée"); go("factures"); }
      else if (!silent) toast("Sauvegardé");
      return result;
    } catch (err) {
      // Toujours visible (même pendant un auto-save), et préfixé "Erreur" pour
      // s'afficher en rouge (l'AppToast déduit le ton du préfixe).
      toast("Erreur : " + (err.message || "impossible d’enregistrer la facture."));
      return undefined;
    }
    finally { creatingRef.current = false; setSaving(false); }
  };

  // Envoi par email : émet la facture (contenu figé) puis joint le PDF de
  // référence. On persiste d'abord les modifications si elle est encore
  // en brouillon ; une facture déjà émise est renvoyée telle quelle.
  const openSend = async () => {
    let resolved = existing;
    if (!isIssued) {
      if (!canSave) { toast("Complète la facture avant de l'envoyer."); return; }
      const saved = await save(false, { silent: true });
      resolved = saved || existing || (savedIdRef.current ? factures.find(f => f.id === savedIdRef.current) : null);
    }
    if (!resolved?.id) { toast("Erreur : enregistre la facture avant de l'envoyer."); return; }
    setSendDoc({ id: resolved.id, number: resolved.number, amount: total, payment });
  };

  const handleSend = async (payload) => {
    if (!sendDoc?.id || !onSend) return;
    setSending(true);
    try {
      const result = await onSend(sendDoc.id, payload);
      setSendDoc(null);
      toast(`Facture envoyée à ${result.email.toEmail}`);
      go("factures");
    } catch (err) {
      throw err; // le modal affiche l'erreur et reste ouvert
    } finally {
      setSending(false);
    }
  };

  // Auto-save : sauvegarde silencieuse 2 s après la dernière modification.
  // On n'auto-crée pas une facture neuve issue d'une conversion (ce flux se
  // termine par un enregistrement explicite + navigation).
  const autoSaveFirstRun = useRef(true);
  const formSignature = JSON.stringify({ mode, src, clientId, status, payment, legal, subtitle, showSubtitle, pdfSettings, lines });
  useEffect(() => {
    if (autoSaveFirstRun.current) { autoSaveFirstRun.current = false; return; }
    if (isIssued) return;
    if (!canSave) return;
    if (!existing && !savedId && mode === "convert") return;
    const timer = setTimeout(() => { save(false, { silent: true }); }, 2000);
    return () => clearTimeout(timer);
  }, [formSignature]); // eslint-disable-line react-hooks/exhaustive-deps

  const [creatingAvoir, setCreatingAvoir] = useState(false);
  const handleCreateAvoir = async () => {
    if (!existing?.id || !onCreateAvoir) return;
    setCreatingAvoir(true);
    try {
      const result = await onCreateAvoir(existing.id);
      toast(`Avoir ${result.avoir.number} créé${result.originalStatus ? " — facture annulée" : ""}`);
      go("factures");
    } catch (err) {
      toast("Erreur : " + (err.message || "Création de l'avoir impossible"));
    } finally {
      setCreatingAvoir(false);
    }
  };

  const confirmDelete = async () => {
    if (!existing?.id) return;
    try { await onDelete(existing.id); setConfirm(false); toast("Facture supprimée"); go("factures"); }
    catch (err) { toast("Erreur : " + (err.message || "Suppression impossible")); }
  };

  const openPreview = async () => {
    if (validLines.length === 0) { toast("Ajoutez au moins une ligne."); return; }
    try {
      const url = await renderPreviewUrl("facture", {
        docId: existing?.number || "APERÇU", date: existing?.date || today(),
        client: client || { name: "—" }, amount: total, status,
        fromDevis: srcDevis?.number || existing?.fromDevisNumber || "",
        lines: validLines, payment, legal, pdfSettings,
        subtitle: showSubtitle ? subtitle : null,
      });
      setPdfPreview({ url, name: (existing?.number || "facture") + ".pdf" });
    } catch (err) {
      toast("Erreur : " + (err.message || "Aperçu PDF indisponible"));
    }
  };

  const pdfParams = {
    docId: existing?.number || "APERÇU", date: existing?.date || today(),
    client: client || { name: "—", contact: "", email: "", phone: "", city: "" },
    amount: total, status, fromDevis: srcDevis?.number || existing?.fromDevisNumber || "",
    lines: validLines, payment, legal, pdfSettings,
    subtitle: showSubtitle ? subtitle : null,
  };

  return (
    <div className="flex flex-col" style={{ height: "100vh" }}>
      <EditorTopBar
        title="Édition de la facture"
        onBack={() => go("factures")}
        onSave={save}
        onPreview={openPreview}
        saving={saving}
        lastSaved={lastSaved}
        status={status}
        statusOptions={["impayé", "payé"]}
        onStatusChange={setStatus}
        extraActions={
          <>
            {existing && <Badge kind={existing.status}>{existing.status}</Badge>}
            {onSend && (
              <Btn variant="soft" size="sm" icon={Send} onClick={openSend} disabled={saving || sending}>
                <span className="hidden sm:inline">Envoyer</span>
              </Btn>
            )}
          </>
        }
      />

      <div className="flex flex-1 min-h-0">
        <div className="w-full lg:w-[52%] xl:w-[50%] 2xl:w-[48%] lg:shrink-0 flex flex-col" style={{ borderRight: "1px solid var(--border)", background: "var(--bg)" }}>
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {isIssued && (
              <div role="status" className="rounded-xl px-4 py-3 text-[13px] flex flex-wrap items-center gap-3"
                style={{ background: "var(--chip-bg)", border: "1px solid var(--chip-border)", color: "var(--text-body)" }}>
                <span style={{ flex: 1, minWidth: 220 }}>
                  <strong style={{ color: "var(--text-strong)" }}>Facture émise{existing.kind === "CREDIT_NOTE" ? " (avoir)" : ""}</strong>
                  {" — "}son contenu est définitif et son PDF est figé. Pour corriger : crée un avoir.
                </span>
                {existing.kind !== "CREDIT_NOTE" && onCreateAvoir && (
                  <button
                    type="button"
                    disabled={creatingAvoir}
                    onClick={handleCreateAvoir}
                    className="px-3 py-1.5 rounded-lg text-[13px] font-semibold"
                    style={{ background: "var(--accent-grad)", color: "#fff", cursor: "pointer", opacity: creatingAvoir ? 0.7 : 1 }}
                  >
                    {creatingAvoir ? "Création…" : "Créer un avoir"}
                  </button>
                )}
              </div>
            )}
            <EditorSection icon={Pen} title="Informations générales">
              <div className="grid gap-4">
                {!existing && (
                  <div>
                    <div className="text-[12px] font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--faint)" }}>Mode de création</div>
                    <div className="flex gap-2">
                      {[["convert", "Depuis un devis"], ["manual", "Création manuelle"]].map(([m, label]) => (
                        <button key={m} onClick={() => setMode(m)} className="flex-1 px-3 py-2.5 rounded-xl text-[12px] font-medium text-center transition-all"
                          style={{ background: mode === m ? "var(--accent-soft)" : "var(--surface2)", border: `1.5px solid ${mode === m ? "var(--accent)" : "var(--border)"}`, color: mode === m ? "var(--accent-text)" : "var(--muted)" }}>
                          {label}
                        </button>
                      ))}
                    </div>

                    {mode === "convert" && (
                      <div className="mt-3">
                        <label className="text-[12px] font-medium mb-1 block" style={{ color: "var(--muted)" }}>Devis source</label>
                        <select value={src} onChange={e => setSrc(e.target.value)} className="w-full px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
                          {acceptedDevis.length === 0 && <option>Aucun devis accepté</option>}
                          {acceptedDevis.map(d => (
                            <option key={d.id} value={d.id} disabled={alreadyConverted(d.id)}>
                              {d.number} — {clients.find(c => c.id === d.clientId)?.name} · {EUR(d.amount)}{alreadyConverted(d.id) ? " (déjà facturé)" : ""}
                            </option>
                          ))}
                        </select>
                        {srcAlreadyConverted && (
                          <div className="flex items-center gap-2 mt-2 px-3 py-2 rounded-xl text-[12px]" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
                            <AlertCircle size={13} /> Ce devis a déjà été facturé.
                          </div>
                        )}
                        {srcDevis && !srcAlreadyConverted && (
                          <button onClick={importFromDevis} className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-lg" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
                            <ArrowRight size={12} /> Importer et modifier les lignes
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {(mode === "manual" || existing) ? (
                  existing?.fromDevis ? (
                    <div>
                      <div className="text-[12px] font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--faint)" }}>Client</div>
                      <div className="rounded-xl p-3 text-sm font-medium" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}>
                        {client?.name || "—"}
                      </div>
                    </div>
                  ) : (
                    <ClientCard client={client} clients={clients} clientId={clientId} onChangeClient={setClientId} />
                  )
                ) : (
                  mode === "convert" && srcDevis && (
                    <div>
                      <div className="text-[12px] font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--faint)" }}>Client</div>
                      <div className="rounded-xl p-3 text-sm font-medium" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}>
                        {clients.find(c => c.id === srcDevis.clientId)?.name || "—"}
                      </div>
                    </div>
                  )
                )}

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[12px] font-medium mb-1 block" style={{ color: "var(--muted)" }}>Numéro</label>
                    <div className="px-3 py-2 rounded-xl text-sm font-mono" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}>
                      {existing?.number || "Attribué automatiquement"}
                    </div>
                  </div>
                  <div>
                    <label className="text-[12px] font-medium mb-1 block" style={{ color: "var(--muted)" }}>Date</label>
                    <div className="px-3 py-2 rounded-xl text-sm" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}>
                      {existing?.date || today()}
                    </div>
                  </div>
                  {existing?.fromDevisNumber && (
                    <div>
                      <label className="text-[12px] font-medium mb-1 block" style={{ color: "var(--muted)" }}>Devis source</label>
                      <div className="px-3 py-2 rounded-xl text-sm font-mono" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}>
                        {existing.fromDevisNumber}
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[12px] font-medium" style={{ color: "var(--muted)" }}>Objet de la facture</label>
                    <Switch checked={showSubtitle} onChange={setShowSubtitle} />
                  </div>
                  {showSubtitle && (
                    <input type="text" value={subtitle} onChange={e => setSubtitle(e.target.value)} placeholder="Ex : Développement du site"
                      className="w-full px-3 py-2 rounded-xl text-sm outline-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
                  )}
                </div>
                {existing && (
                  <div className="mt-5">
                    <Btn variant="danger" size="sm" icon={Trash2} onClick={() => setConfirm(true)}>Supprimer cette facture</Btn>
                  </div>
                )}
              </div>
            </EditorSection>

            <EditorSection
              icon={FileText}
              title="Prestations"
              actions={(mode === "manual" || existing) && (
                <button onClick={addLine} className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-2 rounded-lg transition-colors" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
                  <Plus size={13} /> Ajouter une ligne
                </button>
              )}
            >
              <div className="hidden sm:grid grid-cols-[1fr_72px_96px_96px] gap-3 px-3 py-2 mb-2 rounded-xl text-[10px] font-semibold uppercase tracking-wide" style={{ background: "var(--surface2)", color: "var(--faint)", border: "1px solid var(--border)" }}>
                <div>Description</div>
                <div className="text-center">Qté</div>
                <div className="text-right">Prix unit. HT</div>
                <div className="text-right">Total HT</div>
              </div>
                {mode === "convert" && !existing && srcDevis && srcDevis.lines?.length > 0 && (
                  <div className="mb-4">
                    <div className="text-[11px] font-medium mb-2" style={{ color: "var(--faint)" }}>Lignes du devis source (lecture seule)</div>
                    {srcDevis.lines.map((l, i) => (
                      <div key={i} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm mb-1" style={{ background: "var(--surface2)" }}>
                        <span className="text-[11px] font-bold w-5 text-center" style={{ color: "var(--muted)" }}>{i + 1}</span>
                        <span className="flex-1 truncate" style={{ color: "var(--text)" }}>{l.label}</span>
                        <span className="font-mono text-[12px]" style={{ color: "var(--faint)" }}>{l.qty} ×</span>
                        <span className="font-mono text-[12px]" style={{ color: "var(--faint)" }}>{EUR(l.price)}</span>
                        <span className="font-mono text-[12px] font-medium" style={{ color: "var(--text)" }}>{EUR((Number(l.qty) || 0) * (Number(l.price) || 0))}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Editable lines */}
                {(mode === "manual" || existing) && (
                  <>
                    <div className="flex flex-col gap-2">
                      {lines.map((l, i) => (
                        <ArticleCard
                          key={i}
                          line={l}
                          index={i}
                          onUpdate={(field, val) => updateLine(i, field, val)}
                          onRemove={() => removeLine(i)}
                          onDuplicate={() => duplicateLine(i)}
                          dragHandlers={getDragHandlers(i)}
                          isDragging={dragIdx === i}
                          isDragOver={dragOverIdx === i && dragIdx !== i}
                          vatOptions={vatOptions}
                        />
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      <button onClick={addLine} className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-2 rounded-lg transition-colors" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
                        <Plus size={13} /> Ajouter une ligne
                      </button>
                      <button onClick={() => setShowSuggestions(true)} className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-2 rounded-lg" style={{ background: "var(--surface2)", color: "var(--muted)", border: "1px solid var(--border)" }}>
                        <History size={13} /> Réutiliser
                      </button>
                      <AskOtaLineButton onClick={() => setShowAskOta(true)} />
                    </div>
                  </>
                )}

                <FinancialSummary total={total} validCount={validLines.length} breakdown={breakdown} />
                {qrBillHint(userProfile) && (
                  <div role="note" className="rounded-xl px-3 py-2.5 mt-2 text-[12px] flex items-start gap-2"
                    style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--muted)" }}>
                    <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{qrBillHint(userProfile)}</span>
                  </div>
                )}
            </EditorSection>

            <EditorOptionsPanel open={showOptions} onToggle={() => setShowOptions(v => !v)}>
              <div className="grid gap-5">
                <div className="grid gap-4">
                  <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>
                    <CreditCard size={14} /> Paiement
                  </div>
                <div>
                  <label className="text-[12px] font-medium mb-1.5 block" style={{ color: "var(--muted)" }}>Conditions de paiement</label>
                  <textarea value={payment} onChange={e => setPayment(e.target.value)} rows={3} placeholder="Exemple : 30 jours"
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none resize-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
                </div>
                <div>
                  <label className="text-[12px] font-medium mb-1.5 block" style={{ color: "var(--muted)" }}>Mentions légales</label>
                  <textarea value={legal} onChange={e => setLegal(e.target.value)} rows={2} placeholder="Mention légale à afficher"
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none resize-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
                </div>
                </div>

                <div className="grid gap-2">
                <div className="text-[12px] font-semibold uppercase tracking-wide mt-2 mb-1" style={{ color: "var(--faint)" }}>Options PDF</div>
                <ToggleLine label="Référence devis source" checked={pdfSettings.showSourceQuoteRef} onChange={v => setPdfSettings(p => ({ ...p, showSourceQuoteRef: v }))} />
                <ToggleLine label="Mention TVA" checked={pdfSettings.showVatMention} onChange={v => setPdfSettings(p => ({ ...p, showVatMention: v }))} />
                <ToggleLine label="Conditions générales" checked={!!pdfSettings.termsAndConditions} onChange={v => setPdfSettings(p => ({ ...p, termsAndConditions: v ? (globalDocSettings.termsAndConditions || " ") : "" }))} />
                <ToggleLine label="Mention médiateur" checked={!!pdfSettings.mediatorMention} onChange={v => setPdfSettings(p => ({ ...p, mediatorMention: v ? (globalDocSettings.mediatorMention || " ") : "" }))} />

                <div className="text-[12px] font-semibold uppercase tracking-wide mt-2 mb-1" style={{ color: "var(--faint)" }}>Coordonnées</div>
                <ToggleLine label="Email" checked={pdfSettings.showEmail} onChange={v => setPdfSettings(p => ({ ...p, showEmail: v }))} />
                <ToggleLine label="Téléphone" checked={pdfSettings.showPhone} onChange={v => setPdfSettings(p => ({ ...p, showPhone: v }))} />
                <ToggleLine label="Adresse" checked={pdfSettings.showAddress} onChange={v => setPdfSettings(p => ({ ...p, showAddress: v }))} />
                <ToggleLine label="SIRET" checked={pdfSettings.showSiret} onChange={v => setPdfSettings(p => ({ ...p, showSiret: v }))} />
                <ToggleLine label="IBAN" checked={pdfSettings.showIbanOnInvoices} onChange={v => setPdfSettings(p => ({ ...p, showIbanOnInvoices: v }))} />
                <ToggleLine label="BIC" checked={pdfSettings.showBicOnInvoices} onChange={v => setPdfSettings(p => ({ ...p, showBicOnInvoices: v }))} />
                </div>

                <div className="grid gap-3 pt-2" style={{ borderTop: "1px solid var(--border)" }}>
                  <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>
                    <Palette size={14} /> Apparence
                  </div>
                  <ApparenceTab pdfSettings={pdfSettings} setPdfSettings={setPdfSettings} globalSettings={globalDocSettings} />
                </div>
              </div>
            </EditorOptionsPanel>
          </div>
        </div>

        <div className="hidden lg:flex flex-1 min-w-0">
          <DocPreview type="facture" params={pdfParams} disabled={!effectiveClient || validLines.length === 0} />
        </div>
      </div>

      {confirm && <ConfirmModal title="Supprimer la facture" message={`Supprimer "${existing?.number}" ?`} onCancel={() => setConfirm(false)} onConfirm={confirmDelete} />}
      {pdfPreview && <PdfPreviewModal blobUrl={pdfPreview.url} fileName={pdfPreview.name} onClose={() => setPdfPreview(null)} />}
      {showSuggestions && <SuggestionDrawer suggestions={suggestions} onSelect={handleSuggestionSelect} onClose={() => setShowSuggestions(false)} />}
      <AskOtaLineDialog open={showAskOta} onClose={() => setShowAskOta(false)} onInsert={handleAskLineInsert} />
      {sendDoc && (
        <SendDocumentModal
          docType="facture"
          doc={sendDoc}
          client={client}
          emitter={userProfile}
          warning={!isIssued ? "L'envoi émet la facture : son contenu et son PDF deviennent définitifs. Toute correction ultérieure passera par un avoir." : null}
          onClose={() => setSendDoc(null)}
          onSend={handleSend}
          loadEmails={() => api.factures.emails(sendDoc.id)}
        />
      )}
    </div>
  );
}

function ToggleLine({ label, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5" style={{ background: "var(--surface2)" }}>
      <button type="button" onClick={() => onChange(!checked)} className="text-[13px] font-medium text-left flex items-center gap-2" style={{ color: "var(--text)" }}>
        {checked ? <Eye size={13} style={{ color: "var(--accent)" }} /> : <EyeOff size={13} style={{ color: "var(--faint)" }} />}
        {label}
      </button>
      <Switch checked={checked} onChange={onChange} />
    </div>
  );
}

const THEMES = [
  { value: "default", label: "Classique" },
  { value: "epure", label: "Épuré" },
];

const DECORATIONS = [
  { value: "none", label: "Aucun" },
  { value: "geometric", label: "Géométrique" },
  { value: "sidebar", label: "Bande latérale" },
  { value: "abstract", label: "Abstrait" },
  { value: "header-deco", label: "En-tête" },
  { value: "footer-deco", label: "Pied de page" },
];

const COLORS = ["#5B57E0", "#2563EB", "#0F766E", "#C2410C", "#7C3AED", "#111827", "#DB2777", "#059669"];

function ApparenceTab({ pdfSettings, setPdfSettings, globalSettings }) {
  const set = (key, value) => setPdfSettings(p => ({ ...p, [key]: value }));
  const isEpure = pdfSettings.pdfTheme === "epure";
  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="text-[12px] font-semibold mb-2" style={{ color: "var(--muted)" }}>Thème</div>
        <div className="flex gap-2">
          {THEMES.map(t => (
            <button key={t.value} onClick={() => set("pdfTheme", t.value)}
              className="flex-1 px-3 py-2 rounded-lg text-[12px] font-medium text-center transition-all"
              style={{ border: `1.5px solid ${pdfSettings.pdfTheme === t.value ? "var(--accent)" : "var(--border)"}`, background: pdfSettings.pdfTheme === t.value ? "var(--accent-soft)" : "var(--surface2)", color: pdfSettings.pdfTheme === t.value ? "var(--accent-text)" : "var(--muted)" }}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {!isEpure && (
        <>
          <div>
            <div className="text-[12px] font-semibold mb-2" style={{ color: "var(--muted)" }}>Couleur</div>
            <div className="flex flex-wrap gap-1.5">
              {COLORS.map(c => (
                <button key={c} onClick={() => set("primaryColor", c)} className="w-7 h-7 rounded-lg transition-transform hover:scale-110"
                  style={{ background: c, border: pdfSettings.primaryColor === c ? "2.5px solid var(--text)" : "1px solid var(--border)", boxShadow: pdfSettings.primaryColor === c ? "0 0 0 2px var(--bg)" : "none" }} />
              ))}
              <label className="inline-flex items-center rounded-lg px-2 cursor-pointer" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
                <input type="color" value={pdfSettings.primaryColor || "#5B57E0"} onChange={e => set("primaryColor", e.target.value)} className="w-5 h-5 bg-transparent cursor-pointer" />
              </label>
            </div>
          </div>

          <div>
            <div className="text-[12px] font-semibold mb-2" style={{ color: "var(--muted)" }}>Décoration</div>
            <div className="grid grid-cols-3 gap-1.5">
              {DECORATIONS.map(d => (
                <button key={d.value} onClick={() => set("decorationStyle", d.value)}
                  className="px-2 py-1.5 rounded-lg text-[11px] font-medium text-center transition-all"
                  style={{ border: `1.5px solid ${pdfSettings.decorationStyle === d.value ? "var(--accent)" : "var(--border)"}`, background: pdfSettings.decorationStyle === d.value ? "var(--accent-soft)" : "var(--surface2)", color: pdfSettings.decorationStyle === d.value ? "var(--accent-text)" : "var(--muted)" }}>
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[12px] font-semibold mb-2" style={{ color: "var(--muted)" }}>Colonnes du tableau</div>
            <div className="flex flex-col gap-1.5">
              <ToggleLine label="Numéro (#)" checked={pdfSettings.showColumnNumber !== false} onChange={v => set("showColumnNumber", v)} />
              <ToggleLine label="Unité" checked={!!pdfSettings.showColumnUnit} onChange={v => set("showColumnUnit", v)} />
              <ToggleLine label="Montant TTC" checked={!!pdfSettings.showColumnAmountTTC} onChange={v => set("showColumnAmountTTC", v)} />
            </div>
          </div>
        </>
      )}

      <button onClick={() => setPdfSettings(normalizeDocumentSettings(globalSettings))}
        className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-2 rounded-lg self-start"
        style={{ color: "var(--accent-text)", background: "var(--accent-soft)" }}>
        <RotateCcw size={12} /> Réinitialiser (réglages globaux)
      </button>
    </div>
  );
}
