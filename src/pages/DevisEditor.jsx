import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Pen, FileText, CreditCard, Palette, Plus, History,
  Eye, EyeOff, RotateCcw, Trash2, Send
} from "lucide-react";
import { Btn, Switch } from "../components/primitives";
import { EditorTopBar, ClientCard, ArticleCard, FinancialSummary, DocPreview, EditorSection, EditorOptionsPanel, useArticleDrag, useVatInfo } from "../components/EditorShared";
import { computeBreakdown } from "../utils/vat";
import { ConfirmModal } from "../modals/ConfirmModal";
import { PdfPreviewModal } from "../modals/PdfPreviewModal";
import { SendDocumentModal } from "../modals/SendDocumentModal";
import { ClientModal } from "../modals/ClientModal";
import { SuggestionDrawer } from "../components/SuggestionPanel";
import { AttachmentsPanel } from "../components/AttachmentsPanel";
import { EUR, today } from "../utils";
import { api } from "../utils/api";
import { renderPreviewUrl } from "../utils/pdfRender";
import { normalizeDocumentSettings, getCachedDocumentSettings, DEFAULT_DOCUMENT_SETTINGS } from "../utils/documentSettings";

const emptyLine = () => ({ label: "", description: "", unit: "flat", qty: 1, price: 0 });

const VALIDITY_CHOICES = [
  ["RECEPTION", "À réception"],
  ["ONE_WEEK", "1 semaine"],
  ["ONE_MONTH", "1 mois"],
  ["CUSTOM", "Personnalisé"],
];

export function DevisEditor({ go, toast, prefill, id, clients, devis, onSave, onSend, onDelete, onAiDraftUsed, onUploadAttachment, onDeleteAttachment, onCreateClient }) {
  const existing = id && devis.find(d => d.id === id);
  const isAiPrefill = Boolean(prefill?.aiDraftId);

  const [clientId, setClientId] = useState(prefill?.clientId || existing?.clientId || clients[0]?.id || "");
  const [lines, setLines] = useState(() => {
    if (existing?.lines?.length) return existing.lines.map(l => ({ ...l, unit: l.unit || "" }));
    if (prefill?.lines?.length) return prefill.lines.map(l => ({ ...l, unit: l.unit || "" }));
    return [emptyLine()];
  });
  const userProfile = (() => { try { return JSON.parse(localStorage.getItem("otabill_user") || "{}"); } catch { return {}; } })();
  const [payment, setPayment] = useState(existing?.payment || prefill?.payment || userProfile.paymentTerms || "Paiement à réception par virement.");
  const [legal, setLegal] = useState(existing?.legal || prefill?.legal || userProfile.legalMentions || "TVA non applicable, art. 293 B du CGI.");
  const [status, setStatus] = useState(existing?.status || "brouillon");
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);
  const [savedId, setSavedId] = useState(existing?.id || null);
  // Miroir synchrone de l'id enregistré : un envoi juste après une sauvegarde
  // doit lire l'id sans attendre le prochain rendu React.
  const savedIdRef = useRef(existing?.id || null);
  const creatingRef = useRef(false);
  const [confirm, setConfirm] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);
  const [sendDoc, setSendDoc] = useState(null);
  const [sending, setSending] = useState(false);
  const [showClientModal, setShowClientModal] = useState(false);
  const [creatingClient, setCreatingClient] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showOptions, setShowOptions] = useState(false);
  const globalDocSettings = getCachedDocumentSettings();
  const [pdfSettings, setPdfSettings] = useState(() => normalizeDocumentSettings(existing?.pdfSettings || globalDocSettings));
  const [subtitle, setSubtitle] = useState(existing?.subtitle || "");
  // Objet du devis affiché par défaut (désactivable dans les options).
  const [showSubtitle, setShowSubtitle] = useState(existing ? existing.showSubtitle !== false : true);
  const [validityMode, setValidityMode] = useState(existing?.validityMode || "ONE_MONTH");
  const [validityDate, setValidityDate] = useState(() => {
    const d = existing?.validityDate ? new Date(existing.validityDate) : null;
    return d && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : "";
  });

  useEffect(() => { api.services.list().then(setSuggestions).catch(() => {}); }, []);

  const client = clients.find(c => c.id === clientId);
  // Le devis enregistré (édition directe, ou créé via l'auto-save) : nécessaire
  // pour les pièces jointes, qui ont besoin d'un id et d'une liste à jour.
  const savedDevis = existing || (savedId ? devis.find(d => d.id === savedId) : null);
  const total = lines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.price) || 0), 0);
  const { vatInfo, vatOptions } = useVatInfo();
  const breakdown = computeBreakdown(lines, vatInfo);
  const validLines = lines.filter(l => l.label.trim() && Number(l.price) > 0);

  const updateLine = useCallback((i, field, value) => {
    setLines(prev => prev.map((l, idx) => idx === i ? { ...l, [field]: value } : l));
  }, []);
  const removeLine = useCallback((i) => setLines(prev => prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev), []);
  const duplicateLine = useCallback((i) => setLines(prev => { const copy = { ...prev[i] }; const next = [...prev]; next.splice(i + 1, 0, copy); return next; }), []);
  const addLine = useCallback(() => setLines(prev => [...prev, emptyLine()]), []);
  const handleSuggestionSelect = useCallback((s) => {
    setLines(prev => [...prev, { label: s.label, description: s.description || "", unit: "flat", qty: 1, price: s.lastPrice }]);
  }, []);
  const handleCreateClient = useCallback(async (payload) => {
    if (!onCreateClient || creatingClient) return;
    setCreatingClient(true);
    try {
      const created = await onCreateClient(payload);
      if (created?.id) {
        setClientId(created.id);
        setShowClientModal(false);
        toast("Client créé et sélectionné");
      }
    } catch (err) {
      toast("Erreur : " + (err.message || "Création du client impossible"));
    } finally {
      setCreatingClient(false);
    }
  }, [creatingClient, onCreateClient, toast]);

  const { dragIdx, dragOverIdx, getDragHandlers } = useArticleDrag(lines, setLines);

  const save = async (navigate = true, { silent = false } = {}) => {
    if (!clientId) { if (!silent) toast("Sélectionnez un client."); return; }
    if (validLines.length === 0) { if (!silent) toast("Ajoutez au moins une ligne."); return; }
    const targetId = existing?.id || savedId;
    // Réutilise l'id déjà créé : un auto-save ne doit jamais recréer un doublon.
    if (!targetId && creatingRef.current) return;
    if (!targetId) creatingRef.current = true;
    setSaving(true);
    const d = {
      id: targetId, clientId, amount: total, status,
      date: existing?.date || today(), payment, legal, pdfSettings,
      subtitle: subtitle || null, showSubtitle,
      validityMode, validityDate: validityMode === "CUSTOM" ? (validityDate || null) : null,
      lines: validLines.map(l => ({ label: l.label, description: l.description || "", qty: Number(l.qty), price: Number(l.price), unit: l.unit || null, vatRateCode: l.vatRateCode || null })),
    };
    try {
      const result = await onSave(d);
      if (!result?.id) throw new Error("Le devis n'a pas pu être enregistré.");
      savedIdRef.current = result.id;
      setSavedId(result.id);
      if (!targetId && prefill?.aiDraftId && onAiDraftUsed) {
        try { await onAiDraftUsed(prefill.aiDraftId, result.id); } catch {}
      }
      setLastSaved(new Date());
      api.services.memorize(validLines.map(l => ({ label: l.label, description: l.description || null, unitPrice: Number(l.price), unit: null }))).catch(() => {});
      if (navigate) { toast(existing ? "Devis mis à jour" : "Devis enregistré"); go("devis"); }
      else if (!silent) toast("Sauvegardé");
      return result;
    } catch (err) {
      // Toujours visible, préfixé "Erreur" pour s'afficher en rouge.
      toast("Erreur : " + (err.message || "impossible d’enregistrer le devis."));
      return undefined;
    }
    finally { creatingRef.current = false; setSaving(false); }
  };

  // Envoi par email : on persiste d'abord les modifications (le PDF joint est
  // rendu côté serveur à partir du devis enregistré), puis on ouvre le modal.
  const openSend = async () => {
    if (!clientId) { toast("Sélectionnez un client."); return; }
    if (validLines.length === 0) { toast("Ajoutez au moins une ligne."); return; }
    const saved = await save(false, { silent: true });
    const resolved = saved || existing || (savedIdRef.current ? devis.find(d => d.id === savedIdRef.current) : null);
    if (!resolved?.id) { toast("Erreur : enregistre le devis avant de l'envoyer."); return; }
    setSendDoc({ id: resolved.id, number: resolved.number, amount: total, payment });
  };

  const handleSend = async (payload) => {
    if (!sendDoc?.id || !onSend) return;
    setSending(true);
    try {
      const result = await onSend(sendDoc.id, payload);
      setSendDoc(null);
      toast(`Devis envoyé à ${result.email.toEmail}`);
      go("devis");
    } catch (err) {
      throw err; // le modal affiche l'erreur et reste ouvert
    } finally {
      setSending(false);
    }
  };

  // Auto-save : sauvegarde silencieuse 2 s après la dernière modification.
  const autoSaveFirstRun = useRef(true);
  const formSignature = JSON.stringify({ clientId, status, payment, legal, subtitle, showSubtitle, validityMode, validityDate, pdfSettings, lines });
  useEffect(() => {
    if (autoSaveFirstRun.current) { autoSaveFirstRun.current = false; return; }
    if (!clientId || validLines.length === 0) return;
    const timer = setTimeout(() => { save(false, { silent: true }); }, 2000);
    return () => clearTimeout(timer);
  }, [formSignature]); // eslint-disable-line react-hooks/exhaustive-deps

  const confirmDelete = async () => {
    if (!existing?.id) return;
    try { await onDelete(existing.id); setConfirm(false); toast("Devis supprimé"); go("devis"); }
    catch (err) { toast("Erreur : " + (err.message || "Suppression impossible")); }
  };

  const openPreview = async () => {
    if (validLines.length === 0) { toast("Ajoutez au moins une ligne."); return; }
    try {
      const url = await renderPreviewUrl("devis", {
        docId: existing?.number || "APERÇU", date: existing?.date || today(),
        client: client || { name: "—" }, lines: validLines, total, payment, legal, pdfSettings,
        subtitle, showSubtitle, validityMode, validityDate,
      });
      setPdfPreview({ url, name: (existing?.number || "devis") + ".pdf" });
    } catch (err) {
      toast("Erreur : " + (err.message || "Aperçu PDF indisponible"));
    }
  };

  const pdfParams = {
    docId: existing?.number || "APERÇU", date: existing?.date || today(),
    client: client || { name: "—", contact: "", email: "", phone: "", city: "" },
    lines: validLines, total, payment, legal, pdfSettings,
    subtitle, showSubtitle, validityMode, validityDate,
  };

  return (
    <div className="flex flex-col" style={{ height: "100vh" }}>
      <EditorTopBar
        title="Édition du devis"
        onBack={() => go("devis")}
        onSave={save}
        onPreview={openPreview}
        saving={saving}
        lastSaved={lastSaved}
        status={status}
        statusOptions={["brouillon", "envoyé", "accepté", "refusé"]}
        onStatusChange={setStatus}
        extraActions={onSend && (
          <Btn variant="soft" size="sm" icon={Send} onClick={openSend} disabled={saving || sending}>
            <span className="hidden sm:inline">Envoyer</span>
          </Btn>
        )}
      />

      <div className="flex flex-1 min-h-0">
        <div className="w-full lg:w-[52%] xl:w-[50%] 2xl:w-[48%] lg:shrink-0 flex flex-col" style={{ borderRight: "1px solid var(--border)", background: "var(--bg)" }}>
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {isAiPrefill && !existing && (
              <div className="mb-4 rounded-xl px-3 py-2.5 text-[12px]" style={{ background: "var(--accent-soft)", color: "var(--accent-text)", border: "1px solid var(--accent)" }}>
                <span className="font-semibold">Brouillon IA</span> — vérifiez puis enregistrez.
              </div>
            )}

            <EditorSection icon={Pen} title="Informations générales">
              <div className="grid gap-4">
                <ClientCard
                  client={client}
                  clients={clients}
                  clientId={clientId}
                  onChangeClient={setClientId}
                  onCreate={onCreateClient ? () => setShowClientModal(true) : undefined}
                />
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[12px] font-medium mb-1 block" style={{ color: "var(--muted)" }}>Numéro</label>
                    <div className="px-3 py-2 rounded-xl text-sm font-mono" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}>
                      {existing?.number || "Attribué automatiquement"}
                    </div>
                  </div>
                  <div>
                    <label className="text-[12px] font-medium mb-1 block" style={{ color: "var(--muted)" }}>Date d'émission</label>
                    <div className="px-3 py-2 rounded-xl text-sm" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}>
                      {existing?.date || today()}
                    </div>
                  </div>
                </div>
                <div>
                  <label className="text-[12px] font-medium mb-1 block" style={{ color: "var(--muted)" }}>Objet du devis</label>
                  <input type="text" value={subtitle} onChange={e => setSubtitle(e.target.value)} placeholder="Ex : Refonte du site vitrine"
                    className="w-full px-3 py-2 rounded-xl text-sm outline-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
                  {!showSubtitle && (
                    <p className="text-[11px] mt-1" style={{ color: "var(--faint)" }}>Masqué sur le document — réactivable dans les options.</p>
                  )}
                </div>
                <div>
                  <label className="text-[12px] font-medium mb-1.5 block" style={{ color: "var(--muted)" }}>Validité du devis</label>
                  <div className="flex flex-wrap gap-1.5">
                    {VALIDITY_CHOICES.map(([value, label]) => (
                      <button key={value} type="button" onClick={() => setValidityMode(value)}
                        className="px-3 py-2 rounded-lg text-[12px] font-medium transition-all"
                        style={{ border: `1.5px solid ${validityMode === value ? "var(--accent)" : "var(--border)"}`, background: validityMode === value ? "var(--accent-soft)" : "var(--surface2)", color: validityMode === value ? "var(--accent-text)" : "var(--muted)" }}>
                        {label}
                      </button>
                    ))}
                  </div>
                  {validityMode === "CUSTOM" && (
                    <input type="date" value={validityDate} onChange={e => setValidityDate(e.target.value)}
                      className="mt-2 px-3 py-2 rounded-xl text-sm outline-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
                  )}
                </div>
                <div className="pt-4" style={{ borderTop: "1px solid var(--border)" }}>
                  <AttachmentsPanel
                    devisId={savedDevis?.id || null}
                    attachments={savedDevis?.attachments || []}
                    onUpload={onUploadAttachment}
                    onDelete={onDeleteAttachment}
                    toast={toast}
                  />
                </div>

                {existing && (
                  <div className="mt-5">
                    <Btn variant="danger" size="sm" icon={Trash2} onClick={() => setConfirm(true)}>Supprimer ce devis</Btn>
                  </div>
                )}
              </div>
            </EditorSection>

            <EditorSection
              icon={FileText}
              title="Prestations"
              actions={
                <button onClick={addLine} className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-2 rounded-lg transition-colors" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
                  <Plus size={13} /> Ajouter une ligne
                </button>
              }
            >
              <div className="hidden sm:grid grid-cols-[1fr_72px_96px_96px] gap-3 px-3 py-2 mb-2 rounded-xl text-[10px] font-semibold uppercase tracking-wide" style={{ background: "var(--surface2)", color: "var(--faint)", border: "1px solid var(--border)" }}>
                <div>Description</div>
                <div className="text-center">Qté</div>
                <div className="text-right">Prix unit. HT</div>
                <div className="text-right">Total HT</div>
              </div>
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
                </div>
                <FinancialSummary total={total} validCount={validLines.length} breakdown={breakdown} />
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
                <ToggleLine label="Afficher l'objet du devis" checked={showSubtitle} onChange={setShowSubtitle} />
                <ToggleLine label="Bon pour accord" checked={pdfSettings.showApprovalMention} onChange={v => setPdfSettings(p => ({ ...p, showApprovalMention: v }))} />
                <ToggleLine label="Mention TVA" checked={pdfSettings.showVatMention} onChange={v => setPdfSettings(p => ({ ...p, showVatMention: v }))} />
                <ToggleLine label="Conditions générales" checked={!!pdfSettings.termsAndConditions} onChange={v => setPdfSettings(p => ({ ...p, termsAndConditions: v ? (globalDocSettings.termsAndConditions || " ") : "" }))} />
                <ToggleLine label="Mention médiateur" checked={!!pdfSettings.mediatorMention} onChange={v => setPdfSettings(p => ({ ...p, mediatorMention: v ? (globalDocSettings.mediatorMention || " ") : "" }))} />

                <div className="text-[12px] font-semibold uppercase tracking-wide mt-2 mb-1" style={{ color: "var(--faint)" }}>Coordonnées</div>
                <ToggleLine label="Email" checked={pdfSettings.showEmail} onChange={v => setPdfSettings(p => ({ ...p, showEmail: v }))} />
                <ToggleLine label="Téléphone" checked={pdfSettings.showPhone} onChange={v => setPdfSettings(p => ({ ...p, showPhone: v }))} />
                <ToggleLine label="Adresse" checked={pdfSettings.showAddress} onChange={v => setPdfSettings(p => ({ ...p, showAddress: v }))} />
                <ToggleLine label="SIRET" checked={pdfSettings.showSiret} onChange={v => setPdfSettings(p => ({ ...p, showSiret: v }))} />
                <ToggleLine label="IBAN" checked={pdfSettings.showIbanOnQuotes} onChange={v => setPdfSettings(p => ({ ...p, showIbanOnQuotes: v }))} />
                <ToggleLine label="BIC" checked={pdfSettings.showBicOnQuotes} onChange={v => setPdfSettings(p => ({ ...p, showBicOnQuotes: v }))} />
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
          <DocPreview type="devis" params={pdfParams} disabled={!clientId || validLines.length === 0} />
        </div>
      </div>

      {confirm && <ConfirmModal title="Supprimer le devis" message={`Supprimer "${existing?.number}" ?`} onCancel={() => setConfirm(false)} onConfirm={confirmDelete} />}
      {pdfPreview && <PdfPreviewModal blobUrl={pdfPreview.url} fileName={pdfPreview.name} onClose={() => setPdfPreview(null)} />}
      {showClientModal && (
        <ClientModal
          onClose={() => setShowClientModal(false)}
          onSave={handleCreateClient}
          saving={creatingClient}
        />
      )}
      {showSuggestions && <SuggestionDrawer suggestions={suggestions} onSelect={handleSuggestionSelect} onClose={() => setShowSuggestions(false)} />}
      {sendDoc && (
        <SendDocumentModal
          docType="devis"
          doc={sendDoc}
          client={client}
          emitter={userProfile}
          onClose={() => setSendDoc(null)}
          onSend={handleSend}
          loadEmails={() => api.devis.emails(sendDoc.id)}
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
