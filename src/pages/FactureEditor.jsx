import React, { useState, useEffect, useCallback, useRef } from "react";
import { validDocumentLines } from "../utils/editorLines";
import { TEXT_LIMITS } from "../utils/fieldLimits";
import {
  Pen, FileText, CreditCard, Palette, Plus, History,
  Eye, EyeOff, RotateCcw, Trash2, AlertCircle, ArrowRight, Send, Copy, CheckCircle2
} from "lucide-react";
import { Btn, Badge, Switch, selStyle } from "../components/primitives";
import { EditorTopBar, ClientCard, ArticleCard, FinancialSummary, DocPreview, EditorSection, EditorOptionsPanel, EditorFieldset, EditorNotice, DraftCurrencyNotice, useArticleDrag, useVatInfo } from "../components/EditorShared";
import { DialogShell } from "../components/DialogShell";
import { PaymentModal } from "../modals/PaymentModal";
import { formatListDate } from "../utils/documentDeadline";
import { getInvoiceDisplayStatus } from "../utils/invoiceActions";
import { computeBreakdown } from "../utils/vat";
import { ConfirmModal } from "../modals/ConfirmModal";
import { PdfPreviewModal } from "../modals/PdfPreviewModal";
import { SendDocumentModal } from "../modals/SendDocumentModal";
import { RESEND_LABEL, undeliveredSummary } from "../utils/deliveryIssue";
import { isQuoteInvoiced, quoteInvoice } from "../utils/quoteInvoice";
import { SuggestionDrawer } from "../components/SuggestionPanel";
import { lineTotal, linesTotal, money, today } from "../utils";
import { qrBillHint } from "../utils/qrBill";
import { api } from "../utils/api";
import { renderPreviewUrl } from "../utils/pdfRender";
import { normalizeDocumentSettings } from "../utils/documentSettings";
import { normalizeUnit } from "../utils/units";
import { DUE_MODES, resolveDuePreview } from "../utils/dueTerms";
import { businessDay } from "../utils/businessCalendar";
import { createLatestSaveQueue } from "../utils/saveQueue";
import { accountCurrency } from "../utils/currency";
import { cleanLegalMention, initialLegalMention } from "../utils/legalMention";
import { documentPdfFilename } from "../utils/documentFile";
import { confirmDiscardChanges, useUnsavedChanges } from "../hooks/useUnsavedChanges";
import { buildDuplicatePrefill, canDuplicate } from "../utils/duplicateDocument";

const emptyLine = () => ({ label: "", description: "", unit: "flat", qty: 1, price: 0 });
const normalizeEditorLine = (line) => ({ ...line, unit: normalizeUnit(line.unit) });

export function FactureEditor({ go, toast, id, prefill, clients, devis, factures, user = {}, documentSettings = {}, onSave, onIssue, onSend, onDelete, onCreateAvoir, onUpdateStatus, onUpdateClient, onMergeDevis }) {
  const existing = id && factures.find(x => x.id === id);
  const isIssued = Boolean(existing?.issuedAt);
  // Devis acceptés, ceux qui restent à facturer en premier.
  const acceptedDevis = devis.filter(d => d.status === "accepté")
    .sort((a, b) => Number(isQuoteInvoiced(a, factures)) - Number(isQuoteInvoiced(b, factures)));

  // Les listes ne chargent que les documents récents : la conversion demande
  // au serveur tous les devis acceptés qui n'ont pas encore de facture, quel
  // que soit leur âge (audit de décembre 2026, FE-01).
  useEffect(() => {
    if (existing || !onMergeDevis) return undefined;
    let cancelled = false;
    (async () => {
      let cursor = null;
      for (let pageIndex = 0; pageIndex < 10; pageIndex += 1) {
        const page = await api.devis.listPage({ status: "accepté", uninvoiced: true, limit: 100, cursor });
        if (cancelled) return;
        onMergeDevis(page.items);
        cursor = page.nextCursor;
        if (!cursor) break;
      }
    })().catch(() => {});
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // prefill.fromDevis / prefill.mode : ouverture depuis le tableau de bord,
  // directement en conversion d'un devis accepté.
  const [mode, setMode] = useState(existing?.fromDevis || (!existing && (prefill?.fromDevis || prefill?.mode === "convert")) ? "convert" : "manual");
  const [src, setSrc] = useState(existing?.fromDevis || prefill?.fromDevis || acceptedDevis[0]?.id || "");
  // Aucun devis à facturer n'était chargé à l'ouverture : prendre le premier
  // que le serveur renvoie (un devis déjà facturé ne se choisit pas).
  useEffect(() => {
    if (existing || prefill?.fromDevis) return;
    const current = acceptedDevis.find(d => d.id === src);
    const next = acceptedDevis[0];
    if (next && (!current || (isQuoteInvoiced(current, factures) && !isQuoteInvoiced(next, factures)))) setSrc(next.id);
  }, [acceptedDevis.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const [searchedClient, setSearchedClient] = useState(null);
  const [clientId, setClientId] = useState(existing?.clientId || prefill?.clientId || clients[0]?.id || "");
  const [lines, setLines] = useState(() => {
    if (existing?.lines?.length) return existing.lines.map(normalizeEditorLine);
    if (prefill?.lines?.length) return prefill.lines.map(normalizeEditorLine);
    return [emptyLine()];
  });
  const [payment, setPayment] = useState(existing?.payment || prefill?.payment || user.paymentTerms || "Paiement à réception par virement.");
  const [dueMode, setDueMode] = useState(existing?.dueMode || prefill?.dueMode || "RECEPTION");
  const [dueCustomDate, setDueCustomDate] = useState(existing?.dueDate ? String(existing.dueDate).slice(0, 10) : "");
  const [legal, setLegal] = useState(() => initialLegalMention(existing, prefill?.legal, user.legalMentions));
  // La saisie et l'autosave restent toujours en brouillon. Le statut n'est
  // jamais un raccourci d'émission depuis l'éditeur.
  const status = existing?.status || "brouillon";
  // Statut affiché (dont « en retard », dérivé de l'échéance) et étapes
  // possibles : émettre, envoyer, relancer, marquer payée.
  const displayStatus = existing ? getInvoiceDisplayStatus(existing) : "brouillon";
  const isCreditNote = existing?.kind === "CREDIT_NOTE";
  const isClosed = ["payée", "annulée"].includes(displayStatus);
  const canRemind = isIssued && !isCreditNote && ["envoyée", "en retard"].includes(displayStatus);
  const canMarkPaid = isIssued && !isCreditNote && !isClosed && Boolean(onUpdateStatus);
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);
  const [savedId, setSavedId] = useState(existing?.id || null);
  const savedIdRef = useRef(existing?.id || null);
  const versionRef = useRef(existing?.version ?? 0);
  const [saveState, setSaveState] = useState("saved");
  const [saveError, setSaveError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);
  const [sendDoc, setSendDoc] = useState(null);
  const [sending, setSending] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [issueDialog, setIssueDialog] = useState(false);
  const [paying, setPaying] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showOptions, setShowOptions] = useState(false);
  const [pdfSettings, setPdfSettings] = useState(() => normalizeDocumentSettings(existing?.pdfSettings || prefill?.pdfSettings || documentSettings));
  const [subtitle, setSubtitle] = useState(existing?.subtitle || prefill?.subtitle || "");
  const [showSubtitle, setShowSubtitle] = useState(existing ? existing.showSubtitle !== false : prefill ? prefill.showSubtitle !== false : true);

  useEffect(() => {
    if (prefill?.duplicateOf) toast(`Copie de ${prefill.duplicateOf} : vérifiez puis enregistrez pour créer la nouvelle facture.`);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api.services.list().then(setSuggestions).catch((error) => {
      console.error("Service suggestions unavailable:", error);
      toast("Les suggestions de prestations sont indisponibles.");
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const srcDevis = devis.find(d => d.id === src);
  // Devise du document : celle du devis d'origine, sinon celle du brouillon,
  // sinon celle du compte. Seul un brouillon sans devis d'origine peut en
  // changer (le serveur impose celle du devis à sa facture).
  const accountCur = accountCurrency(user);
  const fromQuote = Boolean(srcDevis || existing?.fromDevis);
  const [originalCurrency] = useState(existing?.currency || null);
  const [currencyChoice, setCurrencyChoice] = useState(null);
  const docCurrency = fromQuote
    ? (existing?.currency || srcDevis?.currency || accountCur)
    : (currencyChoice || existing?.currency || accountCur);
  const alreadyConverted = (devisId) => {
    const invoice = quoteInvoice(devis.find(d => d.id === devisId) || { id: devisId }, factures);
    return Boolean(invoice && invoice.id !== existing?.id);
  };
  const srcAlreadyConverted = mode === "convert" && src && alreadyConverted(src);

  const effectiveLines = mode === "convert" && srcDevis && !existing ? srcDevis.lines.map(normalizeEditorLine) : lines;
  const effectiveClient = mode === "convert" && srcDevis && !existing ? srcDevis.clientId : clientId;
  const client = clients.find(c => c.id === effectiveClient) || (searchedClient?.id === effectiveClient ? searchedClient : null);
  // Client du devis source absent des fiches chargées : on va le chercher.
  useEffect(() => {
    if (!effectiveClient || client) return undefined;
    let cancelled = false;
    api.clients.get(effectiveClient).then((found) => { if (!cancelled) setSearchedClient(found); }).catch(() => {});
    return () => { cancelled = true; };
  }, [effectiveClient, Boolean(client)]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = linesTotal(effectiveLines);
  const { vatInfo, vatOptions, vatError } = useVatInfo();
  useEffect(() => { if (vatError) toast("Erreur TVA : " + vatError); }, [vatError]); // eslint-disable-line react-hooks/exhaustive-deps
  const breakdown = computeBreakdown(effectiveLines, vatInfo);
  const validLines = validDocumentLines(effectiveLines);
  const canSave = (existing || savedId) ? true : mode === "convert" ? (srcDevis && !srcAlreadyConverted && validLines.length > 0) : validLines.length > 0;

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
      if (!result?.id) throw new Error("La facture n'a pas pu être enregistrée.");
      savedIdRef.current = result.id;
      versionRef.current = result.version ?? versionRef.current;
      setSavedId(result.id);
      return result;
    }, ({ running, pending }) => setSaving(running || pending));
  }

  const importFromDevis = () => {
    if (srcDevis?.lines?.length) {
      setLines(srcDevis.lines.map(normalizeEditorLine));
      setMode("manual");
      setClientId(srcDevis.clientId);
      if (srcDevis.payment) setPayment(srcDevis.payment);
      if (cleanLegalMention(srcDevis.legal)) setLegal(cleanLegalMention(srcDevis.legal));
    }
  };

  // Vrai pendant l'émission : aucun autre enregistrement ne part (voir handleIssue).
  const issuingRef = useRef(false);
  const autoSaveTimerRef = useRef(null);

  const save = async (navigate = true, { silent = false, priority = "manual", forIssue = false } = {}) => {
    if (!canSave) return;
    if (issuingRef.current && !forIssue) return undefined;
    if (isIssued) {
      toast("Cette facture est émise et ne peut plus être modifiée. Crée un avoir pour la corriger.");
      return;
    }
    const f = {
      clientId: effectiveClient,
      fromDevis: mode === "convert" ? src : null, amount: total, status: "brouillon", currency: docCurrency,
      // La date est posée par le serveur (jour d'émission) ; ce champ n'est
      // plus lu, il reste pour les anciennes versions de l'API.
      date: today(),
      dueMode, dueDays: resolveDuePreview(dueMode, new Date(), dueCustomDate).dueDays, dueDate: resolveDuePreview(dueMode, new Date(), dueCustomDate).dueDate,
      payment, legal, pdfSettings,
      subtitle: subtitle || null, showSubtitle,
      lines: validLines.map(l => ({ label: l.label, description: l.description || "", qty: Number(l.qty), price: Number(l.price), unit: normalizeUnit(l.unit), vatRateCode: l.vatRateCode || null })),
    };
    const signature = formSignatureRef.current;
    setSaveState("saving");
    setSaveError("");
    try {
      const outcome = await queueRef.current.enqueue({ draft: f, signature }, { priority });
      if (outcome.superseded) return undefined;
      const result = outcome.value;
      setLastSaved(new Date());
      setSaveState(formSignatureRef.current === signature ? "saved" : "dirty");

      if (navigate) { toast(existing ? "Facture mise à jour" : "Brouillon de facture enregistré"); go("factures"); }
      else if (!silent) toast("Sauvegardé");
      return result;
    } catch (err) {
      setSaveState("error");
      setSaveError(err.message || "Enregistrement impossible");
      toast("Erreur : " + (err.message || "impossible d’enregistrer la facture."));
      return undefined;
    }
  };

  // E-mail précédent rejeté : le client n'a rien reçu, ce n'est donc pas une
  // relance mais un premier envoi à la bonne adresse.
  const sendPayload = (doc, reminder = false) => ({
    id: doc.id, number: doc.number, amount: doc.amount ?? total, outstandingAmount: doc.outstandingAmount, currency: doc.currency, payment,
    deliveryIssue: doc.deliveryIssue || null,
    // Avoir : texte d'e-mail propre, qui nomme la facture corrigée.
    kind: doc.kind || "INVOICE", relatedNumber: doc.relatedFactureNumber || null,
    reminder: reminder && !doc.deliveryIssue, dueLabel: doc.dueDate && doc.dueMode !== "RECEPTION" ? formatListDate(doc.dueDate) : null,
  });

  const openSend = async () => {
    if (!isIssued) {
      toast("Émettez explicitement la facture avant de l'envoyer.");
      return;
    }
    const resolved = existing;
    if (!resolved?.id) { toast("Erreur : enregistre la facture avant de l'envoyer."); return; }
    setSendDoc(sendPayload(resolved, canRemind));
  };

  // Facture émise depuis un nouveau brouillon avec « Émettre et envoyer » :
  // l'éditeur est rouvert sur la facture émise, on enchaîne sur l'envoi.
  const openSendOnMount = useRef(Boolean(prefill?.openSend));
  useEffect(() => {
    if (!openSendOnMount.current || !existing?.issuedAt) return;
    openSendOnMount.current = false;
    // Depuis « Émettre et envoyer » : premier envoi ; depuis « Relancer »
    // (suivi financier) : facture déjà envoyée, donc email de relance.
    setSendDoc(sendPayload(existing, canRemind));
  }, [existing?.issuedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const requestIssue = () => {
    if (!canSave) { toast("Complète la facture avant de l'émettre."); return; }
    setIssueDialog(true);
  };

  const handleIssue = async ({ andSend = false } = {}) => {
    if (!onIssue || issuing) return;
    if (!canSave) { toast("Complète la facture avant de l'émettre."); return; }
    setIssuing(true);
    issuingRef.current = true;
    clearTimeout(autoSaveTimerRef.current);
    try {
      // L'émission s'exécute seule : l'enregistrement automatique déjà parti
      // se termine d'abord, aucun autre ne part avant la fin. Sinon il
      // arrivait sur une facture en cours d'émission et affichait une erreur
      // alors que rien n'était perdu. La version envoyée est celle que vient
      // de rendre le dernier enregistrement : le serveur émet ce contenu-là.
      const issued = await queueRef.current.exclusive(async () => {
        const saved = await save(false, { silent: true, forIssue: true });
        const targetId = saved?.id;
        if (!targetId) throw new Error("La dernière sauvegarde a échoué : la facture n'a pas été émise.");
        return onIssue(targetId, saved.version ?? versionRef.current);
      });
      setIssueDialog(false);
      toast(`Facture ${issued.number} émise — son contenu est maintenant définitif.`);
      if (!existing?.id) go("facture-edit", issued.id, andSend ? { openSend: true } : null);
      else if (andSend) setSendDoc(sendPayload(issued));
    } catch (err) {
      // Le refus dit quoi corriger : on referme la fenêtre pour laisser
      // l'utilisateur lire le message et revenir au formulaire.
      setIssueDialog(false);
      toast("Erreur : " + (err.message || "Émission impossible"));
    } finally {
      issuingRef.current = false;
      setIssuing(false);
    }
  };

  const handlePayment = async (payment) => {
    if (!existing?.id || !onUpdateStatus) return;
    try {
      await onUpdateStatus(existing.id, { status: "payée", ...payment });
      setPaying(false);
      toast(`Facture ${existing.number} marquée payée`);
    } catch {
      // Le message d'erreur est déjà affiché par App (updateFactureStatus).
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
      // Adresse corrigée après un rejet : la fiche du client la reprend. Un
      // échec ici n'annule pas l'envoi (il est signalé par son propre message).
      if (options.saveClientEmail && client?.id && onUpdateClient) {
        await onUpdateClient({ ...client, email: result.email.toEmail }).catch(() => {});
      }
      toast(`Facture envoyée à ${result.email.toEmail}`);
      go("factures");
    } finally {
      setSending(false);
    }
  };

  const autoSaveFirstRun = useRef(true);
  const formSignature = JSON.stringify({ mode, src, clientId, status, payment, dueMode, dueCustomDate, legal, subtitle, showSubtitle, pdfSettings, lines, currencyChoice });
  const formSignatureRef = useRef(formSignature);
  formSignatureRef.current = formSignature;
  useEffect(() => {
    if (autoSaveFirstRun.current) { autoSaveFirstRun.current = false; return; }
    // Une facture émise n'a plus rien à enregistrer : le changement de statut
    // qui suit l'émission ne doit pas afficher « Modifications non enregistrées ».
    if (isIssued) { setSaveState("saved"); setSaveError(""); return; }
    setSaveState("dirty");
    setSaveError("");
    if (!canSave) return;
    if (!existing && !savedId && mode === "convert") return;
    const timer = setTimeout(() => { save(false, { silent: true, priority: "auto" }); }, 2000);
    autoSaveTimerRef.current = timer;
    return () => clearTimeout(timer);
  }, [formSignature]); // eslint-disable-line react-hooks/exhaustive-deps

  const hasUnsavedChanges = !isIssued && ["dirty", "saving", "error"].includes(saveState);
  useUnsavedChanges(hasUnsavedChanges);
  const guardedBack = () => {
    if (confirmDiscardChanges(hasUnsavedChanges)) go("factures");
  };
  const duplicate = () => {
    if (canDuplicate("factures", existing) && confirmDiscardChanges(hasUnsavedChanges)) go("facture-new", null, buildDuplicatePrefill("factures", existing));
  };

  const [creatingAvoir, setCreatingAvoir] = useState(false);
  const creditIntentRef = useRef(globalThis.crypto?.randomUUID?.() || `credit-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const handleCreateAvoir = async () => {
    if (!existing?.id || !onCreateAvoir) return;
    setCreatingAvoir(true);
    try {
      const result = await onCreateAvoir(existing.id, { idempotencyKey: creditIntentRef.current });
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

  // Une facture porte la date du jour où elle est émise : un brouillon
  // affiche donc la date d'aujourd'hui et l'échéance qui en découle, celles
  // qu'il aurait s'il était émis maintenant. Le serveur les fixe à l'émission.
  const documentDate = isIssued ? (existing?.date || today()) : today();
  const duePreview = resolveDuePreview(dueMode, new Date(), dueCustomDate);
  const dueInPast = !isIssued && dueMode === "CUSTOM" && Boolean(duePreview.dueDate) && duePreview.dueDate < businessDay();

  const previewParams = {
    docId: existing?.number || "APERÇU", date: documentDate,
    currency: docCurrency,
    client: client || { name: "—", contact: "", email: "", phone: "", city: "" },
    amount: total, status, fromDevis: srcDevis?.number || existing?.fromDevisNumber || "",
    lines: validLines, payment, legal, pdfSettings,
    dueDate: duePreview.dueDate, due: duePreview.dueDate ? null : duePreview.dueLabel,
    subtitle, showSubtitle,
  };

  const openPreview = async () => {
    if (validLines.length === 0) { toast("Ajoutez au moins une ligne."); return; }
    try {
      const url = await renderPreviewUrl("facture", previewParams);
      setPdfPreview({ url, name: documentPdfFilename("facture", existing) });
    } catch (err) {
      toast("Erreur : " + (err.message || "Aperçu PDF indisponible"));
    }
  };

  const pdfParams = previewParams;

  return (
    <div className="flex flex-col" style={{ height: "100vh" }}>
      <EditorTopBar
        title={isCreditNote ? "Avoir" : "Édition de la facture"}
        steps={isCreditNote || displayStatus === "annulée" ? null : {
          labels: ["Rédaction", "Émission", "Envoi", "Encaissement"],
          current: displayStatus === "payée" ? 4 : ["envoyée", "en retard"].includes(displayStatus) ? 3 : isIssued ? 2 : 0,
        }}
        onBack={guardedBack}
        onSave={isIssued ? null : save}
        onPreview={openPreview}
        saving={saving}
        lastSaved={lastSaved}
        saveState={saveState}
        saveError={saveError}
        onRetry={() => save(false, { priority: "manual" })}
        badge={<Badge kind={displayStatus}>{displayStatus}</Badge>}
        extraActions={canMarkPaid && (
          <Btn variant="soft" size="sm" icon={CheckCircle2} onClick={() => setPaying(true)} label="Marquer payée">
            <span className="hidden sm:inline">Marquer payée</span>
          </Btn>
        )}
        primaryAction={
          !isIssued && onIssue ? (
            <Btn size="sm" icon={FileText} onClick={requestIssue} disabled={saving || issuing} label={issuing ? "Émission…" : "Émettre"}>
              <span className="hidden sm:inline">{issuing ? "Émission…" : "Émettre"}</span>
            </Btn>
          ) : isIssued && !isClosed && onSend && (canRemind || displayStatus === "émise") ? (
            <Btn size="sm" icon={Send} onClick={openSend} disabled={saving || sending} label={canRemind ? "Relancer" : "Envoyer"}>
              <span className="hidden sm:inline">{canRemind ? "Relancer" : "Envoyer"}</span>
            </Btn>
          ) : null
        }
        menuActions={[
          ...(canDuplicate("factures", existing) ? [{ label: "Dupliquer", icon: Copy, onSelect: duplicate, disabled: saving || issuing }] : []),
          ...(existing && !isIssued && onDelete ? [{ label: "Supprimer", icon: Trash2, danger: true, onSelect: () => setConfirm(true) }] : []),
        ]}
      />

      <div className="flex flex-1 min-h-0">
        <div className="w-full lg:w-[52%] xl:w-[50%] 2xl:w-[48%] lg:shrink-0 flex flex-col" style={{ borderRight: "1px solid var(--border)", background: "var(--bg)" }}>
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {isIssued && existing?.deliveryIssue && (
              <EditorNotice
                title="E-mail non remis"
                action={onSend ? <Btn size="sm" variant="soft" icon={Send} onClick={openSend} disabled={saving || sending}>{RESEND_LABEL}</Btn> : null}
              >
                {undeliveredSummary(existing.deliveryIssue)} Le client n'a rien reçu.
              </EditorNotice>
            )}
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
            {!isIssued && !fromQuote && existing?.kind !== "CREDIT_NOTE" && (
              <DraftCurrencyNotice original={originalCurrency} current={docCurrency} account={accountCur} onChange={setCurrencyChoice} />
            )}
            <EditorFieldset locked={isIssued}>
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
                              {d.number} — {clients.find(c => c.id === d.clientId)?.name || d.clientName || "Client"} · {money(d.amount, d.currency)}{alreadyConverted(d.id) ? " (déjà facturé)" : ""}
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
                        {client?.name || existing?.clientName || "—"}
                      </div>
                    </div>
                  ) : (
                    <ClientCard client={client} clients={clients} clientId={clientId} onChangeClient={(id, selected) => { setClientId(id); setSearchedClient(selected || null); }} />
                  )
                ) : (
                  mode === "convert" && srcDevis && (
                    <div>
                      <div className="text-[12px] font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--faint)" }}>Client</div>
                      <div className="rounded-xl p-3 text-sm font-medium" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}>
                        {client?.name || srcDevis.clientName || "—"}
                      </div>
                    </div>
                  )
                )}

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[12px] font-medium mb-1 block" style={{ color: "var(--muted)" }}>Numéro</label>
                    <div className="px-3 py-2 rounded-xl text-sm font-mono" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}>
                      {existing?.number || "Attribué à l'émission"}
                    </div>
                  </div>
                  <div>
                    <label className="text-[12px] font-medium mb-1 block" style={{ color: "var(--muted)" }}>Date</label>
                    <div className="px-3 py-2 rounded-xl text-sm" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}>
                      {formatListDate(documentDate)}
                    </div>
                    {!isIssued && (
                      <p className="text-[11px] mt-1.5" style={{ color: "var(--faint)" }}>
                        La facture portera la date du jour où tu l'émets.
                      </p>
                    )}
                  </div>
                  {/* Échéance : information clé d'une facture, au premier plan. */}
                  <div>
                    <label htmlFor="facture-due-mode" className="text-[12px] font-medium mb-1 block" style={{ color: "var(--muted)" }}>Échéance</label>
                    <select id="facture-due-mode" value={dueMode} onChange={e => setDueMode(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-sm outline-none" style={selStyle}>
                      {DUE_MODES.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                    </select>
                    {dueMode === "CUSTOM" && (
                      <input type="date" aria-label="Date d'échéance" value={dueCustomDate} onChange={e => setDueCustomDate(e.target.value)}
                        className="w-full mt-2 px-3 py-2 rounded-xl text-sm outline-none"
                        style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
                    )}
                    <p className="text-[11px] mt-1.5" style={{ color: dueInPast ? "var(--red)" : "var(--faint)" }}>
                      {isIssued
                        ? (existing?.dueDate && existing?.dueMode !== "RECEPTION" ? `Due le ${formatListDate(existing.dueDate)}.` : "Payable dès réception.")
                        : dueInPast ? "Cette échéance est déjà passée : choisis une date à partir d'aujourd'hui pour pouvoir émettre."
                        : dueMode === "RECEPTION" ? "Payable dès réception : en retard dès le lendemain de l'émission."
                        : dueMode === "CUSTOM" ? `Due le ${duePreview.dueLabel}.`
                        : `Due le ${duePreview.dueLabel} si tu émets aujourd'hui.`}
                    </p>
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
                  <label className="text-[12px] font-medium mb-1 block" style={{ color: "var(--muted)" }}>Objet de la facture</label>
                  <input type="text" value={subtitle} onChange={e => setSubtitle(e.target.value)} maxLength={TEXT_LIMITS.subtitle} placeholder="Ex : Développement du site vitrine"
                    className="w-full px-3 py-2 rounded-xl text-sm outline-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
                  {!showSubtitle && (
                    <p className="text-[11px] mt-1" style={{ color: "var(--faint)" }}>Masqué sur le document — réactivable dans les options.</p>
                  )}
                </div>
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
                {mode === "convert" && !existing && srcDevis && srcDevis.lines?.length > 0 && (
                  <div className="mb-4">
                    <div className="text-[11px] font-medium mb-2" style={{ color: "var(--faint)" }}>Lignes du devis source (lecture seule)</div>
                    {srcDevis.lines.map((l, i) => (
                      <div key={i} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm mb-1" style={{ background: "var(--surface2)" }}>
                        <span className="text-[11px] font-bold w-5 text-center" style={{ color: "var(--muted)" }}>{i + 1}</span>
                        <span className="flex-1 truncate" style={{ color: "var(--text)" }}>{l.label}</span>
                        <span className="font-mono text-[12px]" style={{ color: "var(--faint)" }}>{l.qty} ×</span>
                        <span className="font-mono text-[12px]" style={{ color: "var(--faint)" }}>{money(l.price, srcDevis?.currency)}</span>
                        <span className="font-mono text-[12px] font-medium" style={{ color: "var(--text)" }}>{money(lineTotal(l), srcDevis?.currency)}</span>
                      </div>
                    ))}
                  </div>
                )}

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
                          dragHandlers={isIssued ? undefined : getDragHandlers(i)}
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
                    </div>
                  </>
                )}

                <FinancialSummary total={total} breakdown={breakdown} currency={docCurrency} />
                {qrBillHint(user, client) && (
                  <div role="note" className="rounded-xl px-3 py-2.5 mt-2 text-[12px] flex items-start gap-2"
                    style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--muted)" }}>
                    <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{qrBillHint(user, client)}</span>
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
                  <textarea value={payment} onChange={e => setPayment(e.target.value)} rows={3} maxLength={TEXT_LIMITS.paymentTerms} placeholder="Exemple : virement bancaire"
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none resize-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
                </div>
                <div>
                  <label className="text-[12px] font-medium mb-1.5 block" style={{ color: "var(--muted)" }}>Mention légale</label>
                  <textarea value={legal} onChange={e => setLegal(e.target.value)} rows={2} maxLength={TEXT_LIMITS.legalMentions} placeholder="Exemple : autoliquidation de la TVA"
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none resize-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
                  <p className="text-[12px] mt-1.5" style={{ color: "var(--faint)" }}>Imprimée en bas de la facture. La mention de TVA s'ajoute d'elle-même selon votre pays et votre régime.</p>
                </div>
                </div>

                <div className="grid gap-2">
                <div className="text-[12px] font-semibold uppercase tracking-wide mt-2 mb-1" style={{ color: "var(--faint)" }}>Options PDF</div>
                <ToggleLine label="Afficher l'objet de la facture" checked={showSubtitle} onChange={setShowSubtitle} />
                <ToggleLine label="Titre de la facture" checked={pdfSettings.showDocumentTitle !== false} onChange={v => setPdfSettings(p => ({ ...p, showDocumentTitle: v }))} />
                <ToggleLine label="Mention TVA" checked={pdfSettings.showVatMention !== false} onChange={v => setPdfSettings(p => ({ ...p, showVatMention: v }))} />
                <ToggleLine label="Conditions générales" checked={!!pdfSettings.termsAndConditions} onChange={v => setPdfSettings(p => ({ ...p, termsAndConditions: v ? (documentSettings.termsAndConditions || " ") : "" }))} />
                <ToggleLine label="Mention médiateur" checked={!!pdfSettings.mediatorMention} onChange={v => setPdfSettings(p => ({ ...p, mediatorMention: v ? (documentSettings.mediatorMention || " ") : "" }))} />

                <div className="text-[12px] font-semibold uppercase tracking-wide mt-2 mb-1" style={{ color: "var(--faint)" }}>Coordonnées</div>
                <ToggleLine label="Email" checked={pdfSettings.showEmail !== false} onChange={v => setPdfSettings(p => ({ ...p, showEmail: v }))} />
                <ToggleLine label="Téléphone" checked={pdfSettings.showPhone !== false} onChange={v => setPdfSettings(p => ({ ...p, showPhone: v }))} />
                <ToggleLine label="Adresse" checked={pdfSettings.showAddress !== false} onChange={v => setPdfSettings(p => ({ ...p, showAddress: v }))} />
                <ToggleLine label="SIRET" checked={pdfSettings.showSiret !== false} onChange={v => setPdfSettings(p => ({ ...p, showSiret: v }))} />
                <ToggleLine label="IBAN" checked={pdfSettings.showIbanOnInvoices !== false} onChange={v => setPdfSettings(p => ({ ...p, showIbanOnInvoices: v }))} />
                <ToggleLine label="BIC" checked={pdfSettings.showBicOnInvoices !== false} onChange={v => setPdfSettings(p => ({ ...p, showBicOnInvoices: v }))} />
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
          <DocPreview type="facture" params={pdfParams} />
        </div>
      </div>

      {issueDialog && (
        <DialogShell
          open
          onClose={() => !issuing && setIssueDialog(false)}
          title="Émettre la facture"
          width={540}
          footer={
            <>
              <Btn variant="ghost" onClick={() => setIssueDialog(false)} disabled={issuing}>Annuler</Btn>
              <Btn variant="soft" icon={FileText} onClick={() => handleIssue()} disabled={issuing}>Émettre seulement</Btn>
              {onSend && <Btn icon={Send} onClick={() => handleIssue({ andSend: true })} disabled={issuing}>{issuing ? "Émission…" : "Émettre et envoyer"}</Btn>}
            </>
          }
        >
          <div className="grid gap-2 text-[13px]" style={{ color: "var(--text-muted)" }}>
            <p style={{ margin: 0 }}>L'émission attribue le numéro définitif et fige le contenu et le PDF de la facture.</p>
            <p style={{ margin: 0 }}>Pour corriger une facture émise, il faudra créer un avoir.</p>
          </div>
        </DialogShell>
      )}
      {paying && existing && <PaymentModal invoice={existing} onSave={handlePayment} onCancel={() => setPaying(false)} />}
      {confirm && <ConfirmModal title="Supprimer la facture" message={existing?.number ? `Supprimer "${existing.number}" ?` : "Supprimer ce brouillon de facture ?"} onCancel={() => setConfirm(false)} onConfirm={confirmDelete} />}
      {pdfPreview && <PdfPreviewModal blobUrl={pdfPreview.url} fileName={pdfPreview.name} onClose={() => setPdfPreview(null)} />}
      {showSuggestions && <SuggestionDrawer suggestions={suggestions} onSelect={handleSuggestionSelect} onClose={() => setShowSuggestions(false)} />}
      {sendDoc && (
        <SendDocumentModal
          docType="facture"
          doc={sendDoc}
          client={client}
          emitter={user}
          warning={null}
          onClose={() => setSendDoc(null)}
          onSend={handleSend}
          loadTimeline={() => api.factures.timeline(sendDoc.id)}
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

