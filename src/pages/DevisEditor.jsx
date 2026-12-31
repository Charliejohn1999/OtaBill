import React, { useState, useEffect, useCallback, useRef } from "react";
import { validDocumentLines } from "../utils/editorLines";
import { addDays, addMonths, businessDay, formatDayFr } from "../utils/businessCalendar";
import { parseDocumentDate } from "../utils/documentDeadline";
import { TEXT_LIMITS } from "../utils/fieldLimits";
import {
  Pen, FileText, CreditCard, Palette, Plus, History,
  Eye, EyeOff, RotateCcw, Trash2, Send, Copy, CheckCircle2, XCircle, ArrowRight
} from "lucide-react";
import { Btn, Badge, Switch } from "../components/primitives";
import { EditorTopBar, ClientCard, ArticleCard, FinancialSummary, DocPreview, EditorSection, EditorOptionsPanel, EditorFieldset, EditorNotice, DraftCurrencyNotice, useArticleDrag, useVatInfo } from "../components/EditorShared";
import { computeBreakdown } from "../utils/vat";
import { ConfirmModal } from "../modals/ConfirmModal";
import { PdfPreviewModal } from "../modals/PdfPreviewModal";
import { SendDocumentModal } from "../modals/SendDocumentModal";
import { RESEND_LABEL, undeliveredSummary } from "../utils/deliveryIssue";
import { quoteInvoice } from "../utils/quoteInvoice";
import { ClientModal } from "../modals/ClientModal";
import { SuggestionDrawer } from "../components/SuggestionPanel";
import { buildDuplicatePrefill } from "../utils/duplicateDocument";
import { AttachmentsPanel } from "../components/AttachmentsPanel";
import { api } from "../utils/api";
import { renderPreviewUrl } from "../utils/pdfRender";
import { normalizeDocumentSettings } from "../utils/documentSettings";
import { normalizeUnit } from "../utils/units";
import { createLatestSaveQueue } from "../utils/saveQueue";
import { accountCurrency } from "../utils/currency";
import { linesTotal } from "../utils";
import { documentPdfFilename } from "../utils/documentFile";
import { initialLegalMention } from "../utils/legalMention";
import { confirmDiscardChanges, useUnsavedChanges } from "../hooks/useUnsavedChanges";

const emptyLine = () => ({ label: "", description: "", unit: "flat", qty: 1, price: 0 });

const VALIDITY_CHOICES = [
  ["RECEPTION", "À réception"],
  ["ONE_WEEK", "1 semaine"],
  ["ONE_MONTH", "1 mois"],
  ["CUSTOM", "Personnalisé"],
];

// Jour du devis au format du champ date (« AAAA-MM-JJ »), en heure suisse.
function toDateInput(value) {
  const parsed = parseDocumentDate(value);
  if (!parsed) return businessDay();
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
}

// Même règle que le serveur (backend/src/domain/validity.ts) : le délai part
// de la date du devis ; « à réception » laisse jusqu'au lendemain.
function validitySummary(mode, customDate, quoteDay) {
  if (mode === "RECEPTION") return `À réception : le client peut accepter jusqu'au ${formatDayFr(addDays(quoteDay, 1))}.`;
  if (mode === "ONE_WEEK") return `Valable jusqu'au ${formatDayFr(addDays(quoteDay, 7))}.`;
  if (mode === "ONE_MONTH") return `Valable jusqu'au ${formatDayFr(addMonths(quoteDay, 1))}.`;
  if (customDate) return `Valable jusqu'au ${formatDayFr(customDate)}.`;
  return "Choisissez une date de validité personnalisée.";
}

// Statuts définitifs : rien ne les ramène en arrière. Un devis envoyé est
// figé lui aussi, mais se rouvre (« Modifier le devis ») pour être corrigé.
const FINAL_STATUSES = new Set(["accepté", "refusé", "annulé"]);

export function DevisEditor({ go, toast, prefill, id, clients, devis, factures = [], user = {}, documentSettings = {}, onSave, onSend, onDelete, onUpdateStatus, onReopen, onAiDraftUsed, onUploadAttachment, onDeleteAttachment, onCreateClient, onUpdateClient }) {
  const existing = id && devis.find(d => d.id === id);
  const isAiPrefill = Boolean(prefill?.aiDraftId);

  const [searchedClient, setSearchedClient] = useState(null);
  const [clientId, setClientId] = useState(prefill?.clientId || existing?.clientId || clients[0]?.id || "");
  const [lines, setLines] = useState(() => {
    if (existing?.lines?.length) return existing.lines.map(l => ({ ...l, unit: normalizeUnit(l.unit) }));
    if (prefill?.lines?.length) return prefill.lines.map(l => ({ ...l, unit: normalizeUnit(l.unit) }));
    return [emptyLine()];
  });
  const [payment, setPayment] = useState(existing?.payment || prefill?.payment || user.paymentTerms || "Paiement à réception par virement.");
  const [legal, setLegal] = useState(() => initialLegalMention(existing, prefill?.legal, user.legalMentions));
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);
  const [savedId, setSavedId] = useState(existing?.id || null);
  // Devise du document : celle du brouillon, sinon celle du compte. Un
  // brouillon né dans une autre devise que celle du compte peut en changer.
  const accountCur = accountCurrency(user);
  const [originalCurrency] = useState(existing?.currency || null);
  const [currencyChoice, setCurrencyChoice] = useState(null);
  const docCurrency = currencyChoice || existing?.currency || accountCur;
  const savedIdRef = useRef(existing?.id || null);
  const versionRef = useRef(existing?.version ?? 0);
  const [saveState, setSaveState] = useState("saved");
  const [saveError, setSaveError] = useState("");
  const [confirm, setConfirm] = useState(false);
  // Changement de statut manuel (accord signé hors ligne, refus) : confirmé.
  const [statusConfirm, setStatusConfirm] = useState(null);
  const [changingStatus, setChangingStatus] = useState(false);
  const [reopenConfirm, setReopenConfirm] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);
  const [sendDoc, setSendDoc] = useState(null);
  const [sending, setSending] = useState(false);
  const [showClientModal, setShowClientModal] = useState(false);
  const [creatingClient, setCreatingClient] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showOptions, setShowOptions] = useState(false);
  const [pdfSettings, setPdfSettings] = useState(() => normalizeDocumentSettings(existing?.pdfSettings || prefill?.pdfSettings || documentSettings));
  const subtitle = existing?.subtitle || prefill?.subtitle || "";
  const showSubtitle = false;
  const [issueDateInput, setIssueDateInput] = useState(() => toDateInput(existing?.date));
  const [clientReference, setClientReference] = useState(existing?.clientReference || "");
  const [validityMode, setValidityMode] = useState(existing?.validityMode || prefill?.validityMode || "ONE_MONTH");
  const [validityDate, setValidityDate] = useState(() => {
    return existing?.validityDate ? toDateInput(existing.validityDate) : "";
  });
  const [validityError, setValidityError] = useState("");

  useEffect(() => {
    if (prefill?.duplicateOf) toast(`Copie de ${prefill.duplicateOf} : vérifiez puis enregistrez pour créer le nouveau devis.`);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api.services.list().then(setSuggestions).catch((error) => {
      console.error("Service suggestions unavailable:", error);
      toast("Les suggestions de prestations sont indisponibles.");
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const client = clients.find(c => c.id === clientId) || (searchedClient?.id === clientId ? searchedClient : null);
  const savedDevis = (savedId ? devis.find(d => d.id === savedId) : null) || existing || null;
  // Le statut se lit sur le devis enregistré : il découle des actions (envoi,
  // acceptation en ligne ou marquée), jamais d'un champ du formulaire.
  const status = savedDevis?.status || "brouillon";
  const isSent = status === "envoyé";
  const isFinal = FINAL_STATUSES.has(status);
  // Seul un brouillon se modifie : le serveur refuse tout le reste.
  const locked = isSent || isFinal;
  // Un devis part daté du jour de son envoi : tant qu'il est en brouillon,
  // une date passée est remplacée par aujourd'hui (aperçu et validité), comme
  // le serveur le fera à l'envoi.
  const todayDay = businessDay();
  const datedOnSend = !locked && issueDateInput < todayDay;
  const quoteDay = datedOnSend ? todayDay : issueDateInput;
  // Une fois envoyé, le devis affiche la date que le serveur lui a donnée.
  const sentDate = locked ? savedDevis?.date : null;
  useEffect(() => { if (sentDate) setIssueDateInput(toDateInput(sentDate)); }, [sentDate]);
  const invoice = quoteInvoice(savedDevis, factures);
  const total = linesTotal(lines);
  const { vatInfo, vatOptions, vatError } = useVatInfo();
  useEffect(() => { if (vatError) toast("Erreur TVA : " + vatError); }, [vatError]); // eslint-disable-line react-hooks/exhaustive-deps
  const breakdown = computeBreakdown(lines, vatInfo);
  const validLines = validDocumentLines(lines);

  const updateLine = useCallback((i, field, value) => {
    setLines(prev => prev.map((l, idx) => idx === i ? { ...l, [field]: field === "unit" ? normalizeUnit(value) : value } : l));
  }, []);
  const removeLine = useCallback((i) => setLines(prev => prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev), []);
  const duplicateLine = useCallback((i) => setLines(prev => { const copy = { ...prev[i] }; const next = [...prev]; next.splice(i + 1, 0, copy); return next; }), []);
  const addLine = useCallback(() => setLines(prev => [...prev, emptyLine()]), []);
  // Saisie au clavier : Entrée dans le prix de la dernière ligne en ajoute une
  // et place le curseur dans son titre.
  const focusLine = useCallback((index) => {
    requestAnimationFrame(() => document.querySelectorAll(".otb-line__title")[index]?.focus());
  }, []);
  const nextLine = useCallback((index) => {
    if (index >= lines.length - 1) addLine();
    focusLine(index + 1);
  }, [lines.length, addLine, focusLine]);
  const pickSuggestion = useCallback((index, s) => {
    setLines(prev => prev.map((l, idx) => idx === index
      ? { ...l, label: s.label, description: s.description || l.description || "", unit: normalizeUnit(s.unit), price: s.lastPrice }
      : l));
  }, []);
  const handleSuggestionSelect = useCallback((s) => {
    setLines(prev => [...prev, { label: s.label, description: s.description || "", unit: normalizeUnit(s.unit), qty: 1, price: s.lastPrice }]);
  }, []);

  const setMode = (mode) => {
    setValidityMode(mode);
    if (mode !== "CUSTOM") setValidityError("");
  };

  const setCustomValidityDate = (value) => {
    if (value && value < issueDateInput) {
      setValidityError("La date de validité ne peut pas être antérieure à la date d'émission du devis.");
      return;
    }
    setValidityDate(value);
    setValidityError("");
  };

  // `beforeSend` : une validité déjà dépassée n'empêche pas d'enregistrer le
  // brouillon, mais bloque l'envoi (le serveur le refuserait aussi).
  const validateValidity = ({ silent = false, beforeSend = false } = {}) => {
    if (validityMode !== "CUSTOM") return true;
    if (!validityDate) {
      const message = "Choisissez une date de validité personnalisée.";
      setValidityError(message);
      if (!silent) toast("Erreur : " + message);
      return false;
    }
    if (validityDate < issueDateInput) {
      const message = "La date de validité ne peut pas être antérieure à la date d'émission du devis.";
      setValidityError(message);
      if (!silent) toast("Erreur : " + message);
      return false;
    }
    if (beforeSend && validityDate < quoteDay) {
      const message = "La date de validité est déjà passée : choisis une date à partir d'aujourd'hui.";
      setValidityError(message);
      if (!silent) toast("Erreur : " + message);
      return false;
    }
    setValidityError("");
    return true;
  };

  useEffect(() => {
    if (validityMode === "CUSTOM" && validityDate && validityDate < issueDateInput) {
      setValidityDate("");
      setValidityError("La date de validité a été vidée car elle était antérieure à la date d'émission.");
    }
  }, [issueDateInput, validityDate, validityMode]);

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

  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;
  const queueRef = useRef(null);
  if (!queueRef.current) {
    queueRef.current = createLatestSaveQueue(async ({ draft }) => {
      const targetId = savedIdRef.current;
      const result = await onSaveRef.current({
        ...draft,
        id: targetId,
        ...(targetId ? { version: versionRef.current } : {}),
      });
      if (!result?.id) throw new Error("Le devis n'a pas pu être enregistré.");
      savedIdRef.current = result.id;
      versionRef.current = result.version ?? versionRef.current;
      setSavedId(result.id);
      return result;
    }, ({ running, pending }) => setSaving(running || pending));
  }

  const save = async (navigate = true, { silent = false, priority = "manual" } = {}) => {
    if (locked) {
      if (!silent) toast(isSent ? "Ce devis est envoyé : rouvre-le pour le modifier." : `Ce devis est ${status} : son contenu ne peut plus être modifié.`);
      return;
    }
    if (!clientId) { if (!silent) toast("Sélectionnez un client."); return; }
    if (validLines.length === 0) { if (!silent) toast("Ajoutez au moins une ligne."); return; }
    if (!validateValidity({ silent })) return;
    const d = {
      clientId, amount: total, status, currency: docCurrency,
      date: issueDateInput, payment, legal, pdfSettings,
      clientReference: clientReference.trim() || null,
      subtitle: subtitle || null, showSubtitle,
      validityMode, validityDate: validityMode === "CUSTOM" ? (validityDate || null) : null,
      lines: validLines.map(l => ({ label: l.label, description: l.description || "", qty: Number(l.qty), price: Number(l.price), unit: normalizeUnit(l.unit), vatRateCode: l.vatRateCode || null })),
    };
    const signature = formSignatureRef.current;
    setSaveState("saving");
    setSaveError("");
    try {
      const outcome = await queueRef.current.enqueue({ draft: d, signature }, { priority });
      if (outcome.superseded) return undefined;
      const result = outcome.value;
      if (prefill?.aiDraftId && onAiDraftUsed && !aiDraftMarkedRef.current) {
        try {
          await onAiDraftUsed(prefill.aiDraftId, result.id);
          aiDraftMarkedRef.current = true;
        } catch (error) {
          console.error("AI draft linkage failed:", error);
          toast("Devis sauvegardé, mais le brouillon IA n'a pas pu être marqué comme utilisé.");
        }
      }
      setLastSaved(new Date());
      setSaveState(formSignatureRef.current === signature ? "saved" : "dirty");

      if (navigate) { toast(existing ? "Devis mis à jour" : "Devis enregistré"); go("devis"); }
      else if (!silent) toast("Sauvegardé");
      return result;
    } catch (err) {
      setSaveState("error");
      setSaveError(err.message || "Enregistrement impossible");
      toast("Erreur : " + (err.message || "impossible d’enregistrer le devis."));
      return undefined;
    }
  };

  const openSend = async () => {
    if (!clientId) { toast("Sélectionnez un client."); return; }
    if (validLines.length === 0) { toast("Ajoutez au moins une ligne."); return; }
    if (!validateValidity({ beforeSend: true })) return;
    const saved = await save(false, { silent: true });
    const resolved = saved || existing || (savedIdRef.current ? devis.find(d => d.id === savedIdRef.current) : null);
    if (!resolved?.id) { toast("Erreur : enregistre le devis avant de l'envoyer."); return; }
    // E-mail précédent rejeté : le client n'a rien reçu, ce n'est donc pas
    // une relance mais un premier envoi à la bonne adresse.
    const deliveryIssue = resolved.deliveryIssue || null;
    setSendDoc({ id: resolved.id, number: resolved.number, amount: total, payment, currency: resolved.currency, reminder: status === "envoyé" && !deliveryIssue, deliveryIssue });
  };

  // Ouvert depuis « Renvoyer » (liste, accueil) : l'envoi s'ouvre aussitôt.
  const openSendOnMount = useRef(Boolean(prefill?.openSend));
  useEffect(() => {
    if (!openSendOnMount.current || !existing?.id) return;
    openSendOnMount.current = false;
    void openSend();
  }, [existing?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const changeStatus = async (next) => {
    if (!savedDevis?.id || !onUpdateStatus || changingStatus) return;
    setChangingStatus(true);
    try {
      // Les dernières saisies partent avant que le devis ne soit figé.
      if (["dirty", "error"].includes(saveState)) {
        const saved = await save(false, { silent: true });
        if (!saved) throw new Error("la dernière modification n'a pas pu être enregistrée.");
      }
      await onUpdateStatus(savedDevis.id, next);
      setStatusConfirm(null);
      setSaveState("saved");
      toast(next === "accepté" ? "Devis marqué accepté" : "Devis marqué refusé");
    } catch (err) {
      toast("Erreur : " + (err.message || "changement de statut impossible"));
    } finally {
      setChangingStatus(false);
    }
  };

  // Devis envoyé à corriger : il repasse en brouillon et le lien déjà envoyé
  // au client est désactivé. Le prochain envoi crée un nouveau lien.
  const handleReopen = async () => {
    if (!savedDevis?.id || !onReopen || reopening) return;
    setReopening(true);
    try {
      const reopened = await onReopen(savedDevis.id, savedDevis.version);
      versionRef.current = reopened?.version ?? versionRef.current;
      setReopenConfirm(false);
      setSaveState("saved");
      toast("Devis rouvert : le lien envoyé au client est désactivé.");
    } catch (err) {
      toast("Erreur : " + (err.message || "réouverture impossible"));
    } finally {
      setReopening(false);
    }
  };

  const handleSend = async (payload, options = {}) => {
    if (!sendDoc?.id || !onSend) return;
    setSending(true);
    try {
      const result = await onSend(sendDoc.id, payload);
      // Le serveur répond 200 même si la remise a échoué (pour ne pas être
      // masqué par un proxy) : on détecte l'échec via le statut de l'email.
      if (result?.email?.status !== "sent") {
        throw new Error(result?.email?.error || "L'email n'a pas pu être envoyé.");
      }
      setSendDoc(null);
      // Adresse corrigée après un rejet : la fiche du client la reprend, pour
      // que le prochain document ne reparte pas à l'ancienne. Un échec ici
      // n'annule pas l'envoi (il est signalé par son propre message).
      if (options.saveClientEmail && client?.id && onUpdateClient) {
        await onUpdateClient({ ...client, email: result.email.toEmail }).catch(() => {});
      }
      toast(`Devis envoyé à ${result.email.toEmail}`);
      go("devis");
    } finally {
      setSending(false);
    }
  };

  const autoSaveFirstRun = useRef(true);
  const aiDraftMarkedRef = useRef(false);
  const formSignature = JSON.stringify({ clientId, issueDateInput, clientReference, payment, legal, validityMode, validityDate, pdfSettings, lines, currencyChoice });
  const formSignatureRef = useRef(formSignature);
  formSignatureRef.current = formSignature;
  useEffect(() => {
    if (autoSaveFirstRun.current) { autoSaveFirstRun.current = false; return; }
    if (locked) return;
    setSaveState("dirty");
    setSaveError("");
    if (!clientId || validLines.length === 0) return;
    if (validityMode === "CUSTOM" && (!validityDate || validityDate < issueDateInput)) return;
    const timer = setTimeout(() => { save(false, { silent: true, priority: "auto" }); }, 2000);
    return () => clearTimeout(timer);
  }, [formSignature]); // eslint-disable-line react-hooks/exhaustive-deps

  const hasUnsavedChanges = !locked && ["dirty", "saving", "error"].includes(saveState);
  useUnsavedChanges(hasUnsavedChanges);
  const guardedBack = () => {
    if (confirmDiscardChanges(hasUnsavedChanges)) go("devis");
  };
  const duplicate = () => {
    if (savedDevis && confirmDiscardChanges(hasUnsavedChanges)) go("devis-new", null, buildDuplicatePrefill("devis", savedDevis));
  };

  const confirmDelete = async () => {
    if (!existing?.id) return;
    try { await onDelete(existing.id); setConfirm(false); toast("Devis supprimé"); go("devis"); }
    catch (err) { toast("Erreur : " + (err.message || "Suppression impossible")); }
  };

  const previewParams = {
    docId: existing?.number || "APERÇU", date: quoteDay,
    currency: docCurrency,
    client: client || { name: "—", contact: "", email: "", phone: "", city: "" },
    lines: validLines, total, payment, legal, pdfSettings,
    subtitle, showSubtitle, validityMode, validityDate, clientReference,
  };

  const openPreview = async () => {
    if (validLines.length === 0) { toast("Ajoutez au moins une ligne."); return; }
    if (!validateValidity()) return;
    try {
      const url = await renderPreviewUrl("devis", previewParams);
      setPdfPreview({ url, name: documentPdfFilename("devis", existing) });
    } catch (err) {
      toast("Erreur : " + (err.message || "Aperçu PDF indisponible"));
    }
  };

  const pdfParams = previewParams;

  // Pièces jointes : toujours modifiables, y compris sur un devis accepté
  // (preuve de signature, bon de commande), donc hors de la zone figée.
  const attachmentsPanel = (
    <AttachmentsPanel
      devisId={savedDevis?.id || null}
      attachments={savedDevis?.attachments || []}
      onUpload={onUploadAttachment}
      onDelete={onDeleteAttachment}
      toast={toast}
    />
  );

  return (
    <div className="flex flex-col" style={{ height: "100vh" }}>
      <EditorTopBar
        title="Édition du devis"
        onBack={guardedBack}
        onSave={locked ? null : save}
        onPreview={openPreview}
        saving={saving}
        lastSaved={lastSaved}
        saveState={saveState}
        saveError={saveError}
        onRetry={() => save(false, { priority: "manual" })}
        badge={<Badge kind={status}>{status}</Badge>}
        steps={["refusé", "annulé"].includes(status) ? null : {
          labels: ["Rédaction", "Envoi", "Accord du client", "Facturation"],
          current: invoice ? 4 : status === "accepté" ? 3 : status === "envoyé" ? 2 : validLines.length > 0 && clientId ? 1 : 0,
        }}
        primaryAction={
          status === "accepté" ? (
            invoice ? (
              <Btn size="sm" icon={ArrowRight} onClick={() => go("facture-edit", invoice.id)} label="Voir la facture">
                <span className="hidden sm:inline">Voir la facture</span>
              </Btn>
            ) : (
              <Btn size="sm" icon={ArrowRight} onClick={() => go("facture-new", null, { fromDevis: savedDevis.id })} label="Créer la facture">
                <span className="hidden sm:inline">Créer la facture</span>
              </Btn>
            )
          ) : !isFinal && onSend ? (
            <Btn size="sm" icon={Send} onClick={openSend} disabled={saving || sending} label={status === "envoyé" ? "Relancer" : "Envoyer"}>
              <span className="hidden sm:inline">{status === "envoyé" ? "Relancer" : "Envoyer"}</span>
            </Btn>
          ) : null
        }
        menuActions={[
          ...(savedDevis ? [{ label: "Dupliquer", icon: Copy, onSelect: duplicate, disabled: saving }] : []),
          ...(savedDevis && isSent && onReopen ? [{ label: "Modifier le devis", icon: Pen, onSelect: () => setReopenConfirm(true) }] : []),
          ...(savedDevis && !isFinal && onUpdateStatus ? [
            { label: "Marquer accepté", icon: CheckCircle2, onSelect: () => setStatusConfirm("accepté") },
            { label: "Marquer refusé", icon: XCircle, onSelect: () => setStatusConfirm("refusé") },
          ] : []),
          // Un devis envoyé ou accepté engage le client : il ne se supprime pas.
          ...(existing && onDelete && !isSent && status !== "accepté" ? [{ label: "Supprimer", icon: Trash2, danger: true, onSelect: () => setConfirm(true) }] : []),
        ]}
      />

      <div className="flex flex-1 min-h-0">
        <div className="w-full lg:w-[52%] xl:w-[50%] 2xl:w-[48%] lg:shrink-0 flex flex-col" style={{ borderRight: "1px solid var(--border)", background: "var(--bg)" }}>
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {status === "accepté" && (
              <EditorNotice
                title="Devis accepté"
                action={invoice ? null : (
                  <Btn size="sm" icon={ArrowRight} onClick={() => go("facture-new", null, { fromDevis: savedDevis.id })}>Créer la facture</Btn>
                )}
              >
                {invoice
                  ? <>son contenu est figé. {invoice.number ? `Il est facturé par ${invoice.number}.` : "Sa facture est en brouillon."}</>
                  : <>son contenu est figé. Prochaine étape : créer la facture, pré-remplie avec ses lignes.</>}
              </EditorNotice>
            )}
            {savedDevis?.deliveryIssue && (
              <EditorNotice
                title="E-mail non remis"
                action={<Btn size="sm" variant="soft" icon={Send} onClick={openSend} disabled={saving || sending}>{RESEND_LABEL}</Btn>}
              >
                {undeliveredSummary(savedDevis.deliveryIssue)} Le client n'a rien reçu.
              </EditorNotice>
            )}
            {isSent && (
              <EditorNotice
                title="Devis envoyé"
                action={onReopen ? <Btn size="sm" variant="soft" icon={Pen} onClick={() => setReopenConfirm(true)}>Modifier le devis</Btn> : null}
              >
                son contenu est figé, comme le PDF reçu par le client. Pour le corriger, rouvre-le : le lien déjà envoyé sera désactivé.
              </EditorNotice>
            )}
            {!locked && status === "brouillon" && (
              <DraftCurrencyNotice original={originalCurrency} current={docCurrency} account={accountCur} onChange={setCurrencyChoice} />
            )}
            {(status === "refusé" || status === "annulé") && (
              <EditorNotice title={`Devis ${status}`}>
                il ne peut plus être modifié. Dupliquez-le pour repartir de son contenu.
              </EditorNotice>
            )}
            {locked && (
              <section className="rounded-2xl p-4 sm:p-5" style={{ background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--shadow-sm)" }}>
                {attachmentsPanel}
              </section>
            )}
            <EditorFieldset locked={locked}>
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
                  onChangeClient={(id, selected) => { setClientId(id); setSearchedClient(selected || null); }}
                  onCreate={onCreateClient && !locked ? () => setShowClientModal(true) : undefined}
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
                    <input
                      type="date"
                      value={issueDateInput}
                      onChange={e => setIssueDateInput(e.target.value || businessDay())}
                      className="w-full px-3 py-2 rounded-xl text-sm outline-none"
                      style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}
                    />
                    {datedOnSend && (
                      <p className="text-[11px] mt-1.5" style={{ color: "var(--faint)" }}>
                        Date passée : le devis sera daté du jour de son envoi.
                      </p>
                    )}
                  </div>
                </div>
                <div>
                  <label className="text-[12px] font-medium mb-1 block" style={{ color: "var(--muted)" }}>Référence client <span style={{ color: "var(--faint)" }}>(optionnel)</span></label>
                  <input
                    type="text"
                    value={clientReference}
                    onChange={e => setClientReference(e.target.value)}
                    maxLength={TEXT_LIMITS.clientReference}
                    placeholder="Exemple : numéro de commande du client"
                    className="w-full px-3 py-2 rounded-xl text-sm outline-none"
                    style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}
                  />
                </div>
                <div>
                  <label className="text-[12px] font-medium mb-1.5 block" style={{ color: "var(--muted)" }}>Validité du devis</label>
                  <div className="flex flex-wrap gap-1.5">
                    {VALIDITY_CHOICES.map(([value, label]) => (
                      <button key={value} type="button" onClick={() => setMode(value)}
                        className="px-3 py-2 rounded-lg text-[12px] font-medium transition-all"
                        style={{ border: `1.5px solid ${validityMode === value ? "var(--accent)" : "var(--border)"}`, background: validityMode === value ? "var(--accent-soft)" : "var(--surface2)", color: validityMode === value ? "var(--accent-text)" : "var(--muted)" }}>
                        {label}
                      </button>
                    ))}
                  </div>
                  {validityMode === "CUSTOM" && (
                    <input type="date" min={issueDateInput} value={validityDate} onChange={e => setCustomValidityDate(e.target.value)}
                      className="mt-2 px-3 py-2 rounded-xl text-sm outline-none" style={{ background: "var(--surface2)", border: `1px solid ${validityError ? "var(--red)" : "var(--border)"}`, color: "var(--text)" }} />
                  )}
                  <p className="text-[11px] mt-1.5" style={{ color: validityError ? "var(--red)" : "var(--faint)" }}>
                    {validityError || validitySummary(validityMode, validityDate, quoteDay)}
                  </p>
                </div>
                {!locked && <div className="pt-4" style={{ borderTop: "1px solid var(--border)" }}>{attachmentsPanel}</div>}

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
              <div className="flex flex-col gap-2">
                {lines.map((l, i) => (
                  <ArticleCard
                    key={i}
                    line={l}
                    index={i}
                    onUpdate={(field, val) => updateLine(i, field, val)}
                    onRemove={() => removeLine(i)}
                    onDuplicate={() => duplicateLine(i)}
                    dragHandlers={locked ? undefined : getDragHandlers(i)}
                    isDragging={dragIdx === i}
                    isDragOver={dragOverIdx === i && dragIdx !== i}
                    vatOptions={vatOptions}
                    currency={docCurrency}
                    suggestions={suggestions}
                    onPick={(sug) => pickSuggestion(i, sug)}
                    onNext={() => nextLine(i)}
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
                <span className="otb-line-hint">Tapez un titre pour retrouver une prestation déjà facturée. <kbd className="otb-kbd">↵</kbd> passe au champ suivant, puis à une nouvelle ligne.</span>
              </div>
              <FinancialSummary total={total} breakdown={breakdown} currency={docCurrency} />
            </EditorSection>

            <EditorOptionsPanel open={showOptions} onToggle={() => setShowOptions(v => !v)}>
              <div className="grid gap-5">
                <div className="grid gap-4">
                  <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>
                    <CreditCard size={14} /> Paiement
                  </div>
                  <div>
                    <label className="text-[12px] font-medium mb-1.5 block" style={{ color: "var(--muted)" }}>Conditions de paiement</label>
                    <textarea value={payment} onChange={e => setPayment(e.target.value)} rows={3} maxLength={TEXT_LIMITS.paymentTerms} placeholder="Exemple : 30 jours"
                      className="w-full px-3 py-2.5 rounded-xl text-sm outline-none resize-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium mb-1.5 block" style={{ color: "var(--muted)" }}>Mention légale</label>
                    <textarea value={legal} onChange={e => setLegal(e.target.value)} rows={2} maxLength={TEXT_LIMITS.legalMentions} placeholder="Exemple : autoliquidation de la TVA"
                      className="w-full px-3 py-2.5 rounded-xl text-sm outline-none resize-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
                    <p className="text-[12px] mt-1.5" style={{ color: "var(--faint)" }}>Imprimée en bas du devis. La mention de TVA s'ajoute d'elle-même selon votre pays et votre régime.</p>
                  </div>
                </div>

                <div className="grid gap-2">
                  <div className="text-[12px] font-semibold uppercase tracking-wide mt-2 mb-1" style={{ color: "var(--faint)" }}>Options PDF</div>
                  <ToggleLine label="Afficher le titre du devis" checked={pdfSettings.showDocumentTitle !== false} onChange={v => setPdfSettings(p => ({ ...p, showDocumentTitle: v }))} />
                  <ToggleLine label="Bon pour accord" checked={pdfSettings.showApprovalMention !== false} onChange={v => setPdfSettings(p => ({ ...p, showApprovalMention: v }))} />
                  <ToggleLine label="Mention TVA" checked={pdfSettings.showVatMention !== false} onChange={v => setPdfSettings(p => ({ ...p, showVatMention: v }))} />
                  <ToggleLine label="Conditions générales" checked={!!pdfSettings.termsAndConditions} onChange={v => setPdfSettings(p => ({ ...p, termsAndConditions: v ? (documentSettings.termsAndConditions || " ") : "" }))} />
                  <ToggleLine label="Mention médiateur" checked={!!pdfSettings.mediatorMention} onChange={v => setPdfSettings(p => ({ ...p, mediatorMention: v ? (documentSettings.mediatorMention || " ") : "" }))} />

                  <div className="text-[12px] font-semibold uppercase tracking-wide mt-2 mb-1" style={{ color: "var(--faint)" }}>Coordonnées</div>
                  <ToggleLine label="Email" checked={pdfSettings.showEmail !== false} onChange={v => setPdfSettings(p => ({ ...p, showEmail: v }))} />
                  <ToggleLine label="Téléphone" checked={pdfSettings.showPhone !== false} onChange={v => setPdfSettings(p => ({ ...p, showPhone: v }))} />
                  <ToggleLine label="Adresse" checked={pdfSettings.showAddress !== false} onChange={v => setPdfSettings(p => ({ ...p, showAddress: v }))} />
                  <ToggleLine label="SIRET" checked={pdfSettings.showSiret !== false} onChange={v => setPdfSettings(p => ({ ...p, showSiret: v }))} />
                  <ToggleLine label="IBAN" checked={pdfSettings.showIbanOnQuotes === true} onChange={v => setPdfSettings(p => ({ ...p, showIbanOnQuotes: v }))} />
                  <ToggleLine label="BIC" checked={pdfSettings.showBicOnQuotes === true} onChange={v => setPdfSettings(p => ({ ...p, showBicOnQuotes: v }))} />
                </div>

                <div className="grid gap-3 pt-2" style={{ borderTop: "1px solid var(--border)" }}>
                  <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wide" style={{ color: "var(--faint)" }}>
                    <Palette size={14} /> Apparence
                  </div>
                  <ApparenceTab pdfSettings={pdfSettings} setPdfSettings={setPdfSettings} globalSettings={documentSettings} />
                </div>
              </div>
            </EditorOptionsPanel>
            </EditorFieldset>
          </div>
        </div>

        <div className="hidden lg:flex flex-1 min-w-0">
          <DocPreview type="devis" params={pdfParams} disabled={Boolean(validityError)} />
        </div>
      </div>

      {statusConfirm && (
        <ConfirmModal
          title={statusConfirm === "accepté" ? "Marquer le devis accepté" : "Marquer le devis refusé"}
          message={statusConfirm === "accepté"
            ? `À utiliser si le client a donné son accord hors d'OtaBill (signature papier, email). ${savedDevis?.number || "Le devis"} sera figé et pourra être facturé.`
            : `${savedDevis?.number || "Le devis"} sera figé et ne pourra plus être envoyé ni modifié.`}
          confirmLabel={statusConfirm === "accepté" ? "Marquer accepté" : "Marquer refusé"}
          danger={statusConfirm === "refusé"}
          icon={statusConfirm === "accepté" ? CheckCircle2 : XCircle}
          busy={changingStatus}
          onCancel={() => setStatusConfirm(null)}
          onConfirm={() => changeStatus(statusConfirm)}
        />
      )}
      {reopenConfirm && (
        <ConfirmModal
          title="Modifier ce devis envoyé"
          message={`${savedDevis?.number || "Le devis"} repasse en brouillon et garde son numéro. Le lien déjà envoyé au client cesse de fonctionner : après ta correction, renvoie le devis pour lui donner un nouveau lien.`}
          confirmLabel="Rouvrir le devis"
          danger={false}
          icon={Pen}
          busy={reopening}
          onCancel={() => setReopenConfirm(false)}
          onConfirm={handleReopen}
        />
      )}
      {confirm && <ConfirmModal title="Supprimer le devis" message={`Supprimer "${existing?.number}" ?`} onCancel={() => setConfirm(false)} onConfirm={confirmDelete} />}
      {pdfPreview && <PdfPreviewModal blobUrl={pdfPreview.url} fileName={pdfPreview.name} onClose={() => setPdfPreview(null)} />}
      {showClientModal && (
        <ClientModal
          onClose={() => setShowClientModal(false)}
          onSave={handleCreateClient}
          saving={creatingClient}
          defaultCountry={user?.countryCode}
        />
      )}
      {showSuggestions && <SuggestionDrawer suggestions={suggestions} onSelect={handleSuggestionSelect} onClose={() => setShowSuggestions(false)} />}
      {sendDoc && (
        <SendDocumentModal
          docType="devis"
          doc={sendDoc}
          client={client}
          emitter={user}
          onClose={() => setSendDoc(null)}
          onSend={handleSend}
          loadTimeline={() => api.devis.timeline(sendDoc.id)}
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

const COLORS = ["#1A73E8", "#2563EB", "#5B57E0", "#0F766E", "#C2410C", "#7C3AED", "#111827", "#DB2777"];

function ApparenceTab({ pdfSettings, setPdfSettings, globalSettings }) {
  const set = (key, value) => setPdfSettings(p => ({ ...p, [key]: value }));
  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="text-[12px] font-semibold mb-2" style={{ color: "var(--muted)" }}>Couleur principale</div>
        <div className="flex flex-wrap gap-1.5">
          {COLORS.map(c => (
            <button key={c} onClick={() => set("primaryColor", c)} className="w-7 h-7 rounded-lg transition-transform hover:scale-110"
              style={{ background: c, border: pdfSettings.primaryColor === c ? "2.5px solid var(--text)" : "1px solid var(--border)", boxShadow: pdfSettings.primaryColor === c ? "0 0 0 2px var(--bg)" : "none" }} />
          ))}
          <label className="inline-flex items-center rounded-lg px-2 cursor-pointer" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
            <input type="color" value={pdfSettings.primaryColor || "#1A73E8"} onChange={e => set("primaryColor", e.target.value)} className="w-5 h-5 bg-transparent cursor-pointer" />
          </label>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="text-[12px] font-semibold mb-1" style={{ color: "var(--muted)" }}>Éléments visuels</div>
        <ToggleLine label="Décorations" checked={pdfSettings.showDecorations !== false} onChange={v => set("showDecorations", v)} />
        <ToggleLine label="Colonne numéro (#)" checked={pdfSettings.showColumnNumber !== false} onChange={v => set("showColumnNumber", v)} />
      </div>

      <button onClick={() => setPdfSettings(normalizeDocumentSettings(globalSettings))}
        className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-2 rounded-lg self-start"
        style={{ color: "var(--accent-text)", background: "var(--accent-soft)" }}>
        <RotateCcw size={12} /> Réinitialiser (réglages globaux)
      </button>
    </div>
  );
}

