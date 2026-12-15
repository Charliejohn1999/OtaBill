import React, { useState, useMemo, useCallback, useEffect } from "react";
import { Plus, Trash2, CheckSquare, Square, MinusSquare, FileText, ReceiptText, Copy, Download, Sparkles, ChevronDown, Send } from "lucide-react";
import { Button, Card } from "../design-system";
import { EmptyState, Money } from "../components/ListFoundations";
import { ClientLogo } from "../components/ClientLogo";
import { StatusDropdown } from "../components/StatusDropdown";
import { BulkActionBar } from "../components/BulkActionBar";
import { ConfirmModal } from "../modals/ConfirmModal";
import { BulkConfirmModal } from "../modals/BulkConfirmModal";
import { PaymentModal } from "../modals/PaymentModal";
import { documentNumber, money } from "../utils";
import { getInvoiceDisplayStatus, isInvoicePaid, buildReminderMailto } from "../utils/invoiceActions";
import { downloadBulkPdf } from "../utils/bulkPdf";
import { api } from "../utils/api";
import { buildDuplicatePrefill, canDuplicate } from "../utils/duplicateDocument";
import { documentTitle } from "../utils/documentTitle";
import { documentDeadline, formatListDate } from "../utils/documentDeadline";
import { downloadDocumentPdfRouted } from "../utils/pdfRender";
import { RowActionsMenu } from "../components/RowActionsMenu";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { RESEND_LABEL, UNDELIVERED_LABEL, undeliveredSummary } from "../utils/deliveryIssue";
import { isQuoteInvoiced, quoteInvoice } from "../utils/quoteInvoice";

// Titre du document (objet ou première prestation), puis client et numéro.
// Le titre est un vrai bouton : la ligne entière est cliquable à la souris,
// le clavier passe par ce bouton.
function DocTitle({ doc, client, onOpen }) {
  const { title, more, empty } = documentTitle(doc);
  return (
    <span className="otb-doc-who">
    <ClientLogo name={client} size={32} />
    <span className="otb-doc-title">
      <button type="button" onClick={onOpen} className="otb-doc-title__main otb-doc-truncate" title={title} data-empty={empty ? "true" : undefined}>
        {title}
        {more > 0 && <span className="otb-doc-title__more"> +{more}</span>}
      </button>
      <span className="otb-doc-title__meta otb-doc-truncate">
        {doc.deliveryIssue && (
          <>
            <span className="otb-st otb-doc-undelivered" data-tone="late" title={undeliveredSummary(doc.deliveryIssue)}>{UNDELIVERED_LABEL}</span>
            <span className="otb-doc-title__sep"> · </span>
          </>
        )}
        {client}<span className="otb-doc-title__sep"> · </span><span className="otb-doc-title__number">{documentNumber(doc)}</span>
      </span>
    </span>
    </span>
  );
}

function Deadline({ kind, doc, factures }) {
  const { label, tone } = documentDeadline(kind, doc, { factures });
  return <span className="otb-doc-deadline otb-doc-truncate" data-tone={tone}>{label}</span>;
}

// Groupes de la vue « Tous », du plus urgent au moins urgent. Chaque groupe
// porte une pastille et le total de ses documents affichés.
const GROUPS = {
  factures: [
    { key: "late", label: "En retard", tone: "late", match: (s) => s === "en retard" },
    { key: "open", label: "À encaisser", tone: "wait", match: (s) => s === "envoyée" || s === "émise" },
    { key: "draft", label: "Brouillons", tone: "neutral", match: (s) => s === "brouillon" },
    { key: "paid", label: "Payées", tone: "ok", match: (s) => s === "payée" },
  ],
  devis: [
    { key: "accepted", label: "À facturer", tone: "ok", match: (s) => s === "accepté" },
    { key: "sent", label: "En attente de réponse", tone: "wait", match: (s) => s === "envoyé" },
    { key: "draft", label: "Brouillons", tone: "neutral", match: (s) => s === "brouillon" },
    { key: "refused", label: "Refusés", tone: "late", match: (s) => s === "refusé" },
  ],
};
const OTHER_GROUP = { key: "other", label: "Autres", tone: "neutral" };

const isTyping = (target) => {
  const tag = target?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || Boolean(target?.isContentEditable);
};

// Les zones interactives d'une ligne ne doivent pas déclencher son ouverture.
const stop = (e) => e.stopPropagation();

export function DocList({ kind, initialTab = null, onMergeDocs, go, devis, factures, clients, onDeleteDevis, onDeleteFacture, onUpdateDevisStatus, onUpdateFactureStatus, onBulkDevisUpdate, onBulkFactureUpdate, onBulkConvertResult, onBulkDeleteDevis, onBulkDeleteFactures, hasMore = false, onLoadMore, loadingMore = false, toast }) {
  const [tab, setTab] = useState(initialTab || "tous");
  const [selected, setSelected] = useState(new Set());
  const [confirm, setConfirm] = useState(null);
  const [bulkConfirm, setBulkConfirm] = useState(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [payingInvoice, setPayingInvoice] = useState(null);
  const [cursorId, setCursorId] = useState(null);
  const [collapsed, setCollapsed] = useState(() => new Set());

  const isDevis = kind === "devis";
  // Mêmes seuils que p1-lists.css (la liste des factures a plus de colonnes).
  // Même seuil que la feuille de style (p1-lists.css) pour les devis et les
  // factures : au-dessus, la table ; en dessous, les cartes. Un seuil différent
  // ici laissait la liste des factures vide entre 1024 et 1320 px de large.
  const mobile = useMediaQuery("(max-width: 1023px)");
  const data = isDevis ? devis : factures;
  const tabs = isDevis ? ["tous", "brouillon", "envoyé", "accepté", "refusé"] : ["tous", "brouillon", "émise", "envoyée", "payée", "en retard"];

  // Onglets filtrés : la liste « Tous » ne contient que les documents les plus
  // récents. Chaque onglet charge ses propres pages côté serveur (même
  // définition du statut affiché, « en retard » compris), fusionnées dans la
  // liste globale pour que les actions (statut, suppression) restent à jour.
  const [tabPages, setTabPages] = useState({});
  const loadTab = useCallback(async (tb, cursor = null) => {
    if (tb === "tous" || !onMergeDocs) return;
    setTabPages(p => ({ ...p, [tb]: { ...p[tb], loading: true } }));
    try {
      const page = await api[isDevis ? "devis" : "factures"].listPage({ limit: 50, status: tb, cursor });
      onMergeDocs(page.items);
      setTabPages(p => ({ ...p, [tb]: { cursor: page.nextCursor, loading: false, loaded: true } }));
    } catch (err) {
      setTabPages(p => ({ ...p, [tb]: { ...p[tb], loading: false } }));
      toast("Erreur : " + (err.message || "chargement de l'onglet impossible"));
    }
  }, [isDevis, onMergeDocs, toast]);
  useEffect(() => {
    if (tab !== "tous" && !tabPages[tab]?.loaded && !tabPages[tab]?.loading) loadTab(tab);
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  const tabState = tab === "tous" ? null : tabPages[tab];
  const tabLoading = Boolean(tabState && !tabState.loaded && tabState.loading) || (tab !== "tous" && onMergeDocs && !tabState);
  const listHasMore = tab === "tous" ? hasMore : Boolean(tabState?.cursor);
  const listLoadingMore = tab === "tous" ? loadingMore : Boolean(tabState?.loaded && tabState?.loading);
  const listLoadMore = tab === "tous" ? onLoadMore : () => loadTab(tab, tabState?.cursor);

  const rows = useMemo(() => data.filter(d => {
    if (tab === "tous") return true;
    return isDevis ? d.status === tab : getInvoiceDisplayStatus(d) === tab;
  }), [data, tab, isDevis]);

  // Fiche chargée, sinon nom joint au document par le serveur.
  const clientName = (id, doc) => clients.find(c => c.id === id)?.name || doc?.clientName || "—";

  const visibleIds = useMemo(() => new Set(rows.map(r => r.id)), [rows]);
  const visibleSelected = useMemo(() => {
    const s = new Set();
    for (const id of selected) {
      if (visibleIds.has(id)) s.add(id);
    }
    return s;
  }, [selected, visibleIds]);

  const allVisibleSelected = visibleSelected.size > 0 && visibleSelected.size === rows.length;
  const someVisibleSelected = visibleSelected.size > 0 && !allVisibleSelected;

  const toggleSelectAll = useCallback(() => {
    if (allVisibleSelected) {
      setSelected(prev => {
        const next = new Set(prev);
        for (const id of visibleIds) next.delete(id);
        return next;
      });
    } else {
      setSelected(prev => {
        const next = new Set(prev);
        for (const id of visibleIds) next.add(id);
        return next;
      });
    }
  }, [allVisibleSelected, visibleIds]);

  const toggleSelect = useCallback((id) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => setSelected(new Set()), []);

  const selectedDocs = useMemo(() => data.filter(d => selected.has(d.id)), [data, selected]);

  const confirmDelete = async () => {
    if (!confirm) return;
    try {
      await (isDevis ? onDeleteDevis : onDeleteFacture)(confirm);
      setConfirm(null);
      setSelected(prev => { const next = new Set(prev); next.delete(confirm); return next; });
      toast(isDevis ? "Devis supprimé" : "Facture supprimée");
    } catch (err) {
      toast("Erreur : " + (err.message || "Suppression impossible"));
    }
  };

  const prepareBulkAction = (action, extra) => {
    const count = selected.size;
    if (count === 0) return;

    if (action === "downloadPdf") {
      executeBulkAction("downloadPdf");
      return;
    }

    if (action === "remind") {
      executeBulkAction("remind");
      return;
    }

    if (action === "bulkDelete") {
      setBulkConfirm({
        action: "bulkDelete",
        title: `Supprimer ${count} ${isDevis ? "devis" : "facture" + (count > 1 ? "s" : "")}`,
        message: `Supprimer définitivement ${count} ${isDevis ? "devis" : "facture" + (count > 1 ? "s" : "")} ? Cette action est irréversible.`,
        confirmLabel: "Supprimer",
      });
      return;
    }

    if (isDevis) {
      if (action === "markSent") {
        setBulkConfirm({ action, title: "Marquer comme envoyés", message: `Marquer ${count} devis comme envoyés ?`, confirmLabel: "Marquer envoyés" });
      } else if (action === "markRefused") {
        setBulkConfirm({ action, title: "Marquer comme refusés", message: `Marquer ${count} devis comme refusés ?`, confirmLabel: "Marquer refusés" });
      } else if (action === "convert") {
        const warnings = [];
        const nonAccepted = selectedDocs.filter(d => d.status !== "accepté");
        const alreadyConverted = selectedDocs.filter(d => isQuoteInvoiced(d, factures));
        if (nonAccepted.length) warnings.push(`${nonAccepted.length} devis non accepté(s) seront ignorés : ${nonAccepted.map(d => d.number).join(", ")}`);
        if (alreadyConverted.length) warnings.push(`${alreadyConverted.length} devis déjà converti(s) seront ignorés : ${alreadyConverted.map(d => d.number).join(", ")}`);
        const convertible = selectedDocs.filter(d => d.status === "accepté" && !isQuoteInvoiced(d, factures));
        if (convertible.length === 0) {
          toast("Aucun devis éligible à la conversion");
          return;
        }
        setBulkConfirm({
          action, extra: { convertibleIds: convertible.map(d => d.id) },
          title: "Convertir en factures",
          message: `Convertir ${convertible.length} devis accepté(s) en factures ?`,
          warnings: warnings.length ? warnings : undefined,
          confirmLabel: "Convertir",
        });
      }
    } else {
      if (action === "markSent") {
        const paid = selectedDocs.filter(d => isInvoicePaid(d));
        const warnings = paid.length ? [`${paid.length} facture(s) déjà payée(s) seront ignorées : ${paid.map(d => d.number).join(", ")}`] : undefined;
        const eligible = selectedDocs.filter(d => !isInvoicePaid(d));
        if (eligible.length === 0) { toast("Aucune facture éligible"); return; }
        setBulkConfirm({
          action, extra: { eligibleIds: eligible.map(d => d.id) },
          title: "Marquer comme envoyées",
          message: `Marquer ${eligible.length} facture(s) comme envoyées ?`,
          warnings, confirmLabel: "Marquer envoyées",
        });
      } else if (action === "markPaid") {
        const paid = selectedDocs.filter(d => isInvoicePaid(d));
        const credits = selectedDocs.filter(d => d.kind === "CREDIT_NOTE");
        const warnings = [
          ...(paid.length ? [`${paid.length} facture(s) déjà payée(s) seront ignorées : ${paid.map(d => d.number).join(", ")}`] : []),
          ...(credits.length ? [`${credits.length} avoir(s) seront ignorés : un avoir n'est pas un encaissement.`] : []),
        ];
        const eligible = selectedDocs.filter(d => d.kind !== "CREDIT_NOTE" && !isInvoicePaid(d));
        if (eligible.length === 0) { toast("Aucune facture éligible"); return; }
        setBulkConfirm({
          action, extra: { eligibleIds: eligible.map(d => d.id), ...extra },
          title: "Marquer comme payées",
          message: `Marquer ${eligible.length} facture(s) comme payées ?`,
          warnings: warnings.length ? warnings : undefined, confirmLabel: "Marquer payées",
        });
      }
    }
  };

  const executeBulkAction = async (action, extra) => {
    if (bulkLoading) return;
    setBulkLoading(true);
    try {
      if (action === "bulkDelete") {
        const ids = [...selected];
        if (isDevis) {
          const result = await onBulkDeleteDevis(ids);
          const msg = result.deleted > 0 ? `${result.deleted} devis supprimé${result.deleted > 1 ? "s" : ""}` : "Aucun devis supprimé";
          if (result.skipped?.length) toast(`${msg}. ${result.skipped.length} conservé${result.skipped.length > 1 ? "s" : ""} : un devis envoyé, accepté ou facturé ne se supprime pas.`);
          else toast(msg);
        } else {
          const result = await onBulkDeleteFactures(ids);
          toast(`${result.deleted} facture${result.deleted > 1 ? "s" : ""} supprimée${result.deleted > 1 ? "s" : ""}`);
        }
        clearSelection();
      } else if (action === "downloadPdf") {
        await downloadBulkPdf(selectedDocs, clients, isDevis ? "devis" : "factures");
        toast(`${selectedDocs.length} PDF téléchargés`);
        clearSelection();
      } else if (action === "remind") {
        const unpaid = selectedDocs.filter(d => !isInvoicePaid(d));
        if (unpaid.length === 0) { toast("Aucune facture à relancer"); return; }
        const emails = unpaid.map(inv => {
          const client = clients.find(c => c.id === inv.clientId);
          return client?.email ? { invoice: inv, client } : null;
        }).filter(Boolean);
        if (emails.length === 0) { toast("Aucun email client disponible"); return; }
        const mailto = buildReminderMailto(emails[0].invoice, emails[0].client);
        if (mailto) window.location.href = mailto;
        if (emails.length > 1) toast(`Relance ouverte pour ${emails[0].client.name}. Relancez les ${emails.length - 1} autres individuellement.`);
        else toast("Email de relance préparé");
      } else if (isDevis) {
        if (action === "markSent") {
          const result = await api.devis.bulkStatus([...selected], "envoyé");
          if (onBulkDevisUpdate) onBulkDevisUpdate(result.updated);
          toast(`${result.count} devis marqués comme envoyés`);
          clearSelection();
        } else if (action === "markRefused") {
          const result = await api.devis.bulkStatus([...selected], "refusé");
          if (onBulkDevisUpdate) onBulkDevisUpdate(result.updated);
          toast(`${result.count} devis marqués comme refusés`);
          clearSelection();
        } else if (action === "convert") {
          const ids = extra?.convertibleIds || [...selected];
          const result = await api.devis.bulkConvert(ids);
          const successes = result.results.filter(r => r.success);
          const failures = result.results.filter(r => !r.success);
          if (onBulkConvertResult) onBulkConvertResult(result.results);
          if (successes.length > 0) toast(`${successes.length} facture(s) créée(s)`);
          if (failures.length > 0 && successes.length === 0) toast("Aucune conversion effectuée");
          clearSelection();
        }
      } else {
        if (action === "markSent") {
          const ids = extra?.eligibleIds || [...selected];
          const result = await api.factures.bulkStatus(ids, { status: "envoyée" });
          if (onBulkFactureUpdate) onBulkFactureUpdate(result.updated);
          toast(`${result.count} facture(s) marquées comme envoyées`);
          clearSelection();
        } else if (action === "markPaid") {
          const ids = extra?.eligibleIds || [...selected];
          const settled = await Promise.allSettled(ids.map(id => {
            const invoice = factures.find(item => item.id === id);
            return api.factures.pay(id, {
              paidAt: extra?.paidAt,
              paymentMethod: extra?.paymentMethod,
              expectedVersion: invoice?.version,
              idempotencyKey: `${extra?.idempotencyKey}:${id}`,
            });
          }));
          const updated = settled.filter(result => result.status === "fulfilled").map(result => result.value.facture);
          const failed = settled.length - updated.length;
          if (onBulkFactureUpdate) onBulkFactureUpdate(updated);
          toast(failed
            ? `${updated.length} règlement(s) enregistré(s), ${failed} échec(s) à corriger individuellement`
            : `${updated.length} facture(s) marquées comme payées`);
          clearSelection();
        }
      }
    } catch (err) {
      toast("Erreur : " + (err.message || "Action impossible"));
    } finally {
      setBulkLoading(false);
      setBulkConfirm(null);
    }
  };

  const handleBulkAction = (action, extra) => {
    if (action === "markPaid") {
      prepareBulkAction("markPaid", extra);
    } else {
      prepareBulkAction(action, extra);
    }
  };

  const CheckIcon = allVisibleSelected ? CheckSquare : someVisibleSelected ? MinusSquare : Square;
  const pageIcon = isDevis ? FileText : ReceiptText;
  const filtered = tab !== "tous";
  const emptyTitle = filtered
    ? `${isDevis ? "Aucun devis" : "Aucune facture"} ${tab}`
    : isDevis ? "Aucun devis" : "Aucune facture";
  const emptyDescription = filtered
    ? "Rien dans cet onglet pour le moment."
    : isDevis
      ? "Pas encore de devis — demandez à Otarie d'en préparer un, ou créez-le vous-même."
      : "Créez une facture ou convertissez un devis accepté.";

  const handleStatusChange = async (doc, newStatus) => {
    try {
      if (isDevis) {
        await onUpdateDevisStatus(doc.id, newStatus);
        toast(`Devis marqué comme ${newStatus}`);
      } else {
        if (newStatus === "payée") {
          setPayingInvoice(doc);
          return;
        }
        await onUpdateFactureStatus(doc.id, {
          status: newStatus,
        });
        toast(`Facture marquée comme ${newStatus}`);
      }
    } catch (err) {
      toast("Erreur : " + (err.message || "mise à jour impossible"));
    }
  };

  const handlePaymentConfirm = async (payment) => {
    if (!payingInvoice) return;
    try {
      await onUpdateFactureStatus(payingInvoice.id, { status: "payée", ...payment });
      toast("Paiement enregistré");
      setPayingInvoice(null);
    } catch (err) {
      toast("Erreur : " + (err.message || "mise à jour impossible"));
    }
  };

  const duplicate = (d) => go(isDevis ? "devis-new" : "facture-new", null, buildDuplicatePrefill(kind, d));
  const open = (d) => go(isDevis ? "devis-edit" : "facture-edit", d.id);
  const download = async (d) => {
    try { await downloadDocumentPdfRouted(kind, d); }
    catch (err) { toast("Erreur : " + (err.message || "téléchargement impossible")); }
  };
  // E-mail rejeté : le document s'ouvre sur l'envoi, adresse à corriger.
  const resend = (d) => go(isDevis ? "devis-edit" : "facture-edit", d.id, { openSend: true });
  const rowActions = (d) => [
    ...(d.deliveryIssue ? [{ label: RESEND_LABEL, icon: Send, onSelect: () => resend(d) }] : []),
    ...(canDuplicate(kind, d) ? [{ label: "Dupliquer", icon: Copy, onSelect: () => duplicate(d) }] : []),
    { label: "Télécharger le PDF", icon: Download, onSelect: () => download(d) },
    // Un devis envoyé ou accepté engage le client : il ne se supprime pas.
    ...(isDevis && ["envoyé", "accepté"].includes(d.status) ? [] : [{ label: "Supprimer", icon: Trash2, danger: true, onSelect: () => setConfirm(d.id) }]),
  ];

  const statusOf = (d) => (isDevis ? d.status : getInvoiceDisplayStatus(d));

  // La prochaine étape d'un document, proposée en un clic sur sa ligne.
  const nextAction = (d) => {
    const st = statusOf(d);
    // Le client n'a rien reçu : renvoyer passe avant relancer ou encaisser.
    if (d.deliveryIssue) return { label: "Renvoyer", tone: "late", run: () => resend(d) };
    if (d.kind === "CREDIT_NOTE") return null;
    if (isDevis) {
      if (st === "accepté") {
        const invoice = quoteInvoice(d, factures);
        return invoice
          ? { label: "Voir la facture", tone: "neutral", run: () => go("facture-edit", invoice.id) }
          : { label: "Facturer", tone: "ok", run: () => go("facture-new", null, { fromDevis: d.id }) };
      }
      if (st === "envoyé") return { label: "Relancer", tone: "wait", run: () => open(d) };
      if (st === "brouillon") return { label: "Terminer", tone: "neutral", run: () => open(d) };
      return null;
    }
    if (st === "en retard") return { label: "Relancer", tone: "late", run: () => open(d) };
    if (st === "envoyée" || st === "émise") return { label: "Encaisser", tone: "ok", run: () => setPayingInvoice(d) };
    if (st === "brouillon") return { label: "Terminer", tone: "neutral", run: () => open(d) };
    return null;
  };

  // Vue « Tous » : regroupée par statut. Un onglet filtré reste une liste simple.
  const grouped = useMemo(() => {
    if (tab !== "tous") return null;
    const defs = GROUPS[kind] || [];
    const buckets = defs.map(def => ({ ...def, rows: [] }));
    const other = { ...OTHER_GROUP, rows: [] };
    for (const d of rows) {
      const st = isDevis ? d.status : getInvoiceDisplayStatus(d);
      (buckets.find(b => b.match(st)) || other).rows.push(d);
    }
    return [...buckets, other].filter(g => g.rows.length > 0);
  }, [rows, tab, kind, isDevis]);

  const groupTotal = (list) => {
    const byCurrency = new Map();
    for (const d of list) byCurrency.set(d.currency || "", (byCurrency.get(d.currency || "") || 0) + (Number(d.amount) || 0));
    // Jamais d'addition entre devises : un total par devise.
    return [...byCurrency.entries()].map(([currency, total]) => money(total, currency || undefined)).join(" + ");
  };

  const orderedRows = useMemo(
    () => (grouped ? grouped.flatMap(g => (collapsed.has(g.key) ? [] : g.rows)) : rows),
    [grouped, rows, collapsed],
  );
  const toggleGroup = (key) => setCollapsed(prev => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });

  // Clavier : J/K ou flèches pour parcourir, Entrée pour ouvrir, X pour
  // cocher, A pour lancer la prochaine étape, C pour créer.
  useEffect(() => {
    if (mobile) return undefined;
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector('[role="dialog"], [role="menu"]')) return;
      const key = e.key.toLowerCase();
      if (key === "c") { e.preventDefault(); go(isDevis ? "devis-new" : "facture-new"); return; }
      if (!orderedRows.length) return;
      const index = orderedRows.findIndex(d => d.id === cursorId);
      const current = index >= 0 ? orderedRows[index] : null;
      const move = (to) => {
        const target = orderedRows[Math.max(0, Math.min(orderedRows.length - 1, to))];
        setCursorId(target.id);
        document.getElementById(`doc-row-${target.id}`)?.scrollIntoView({ block: "nearest" });
      };
      if (e.key === "ArrowDown" || key === "j") { e.preventDefault(); move(index + 1); }
      else if (e.key === "ArrowUp" || key === "k") { e.preventDefault(); move(index < 0 ? 0 : index - 1); }
      else if (!current) return;
      else if (e.key === "Enter" && !["BUTTON", "A"].includes(e.target?.tagName)) { e.preventDefault(); open(current); }
      else if (key === "x") { e.preventDefault(); toggleSelect(current.id); }
      else if (key === "a") { const next = nextAction(current); if (next) { e.preventDefault(); next.run(); } }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const renderRow = (d) => {
    const displayStatus = statusOf(d);
    const isSelected = selected.has(d.id);
    const RowCheck = isSelected ? CheckSquare : Square;
    const next = nextAction(d);

    return (
      <div
        key={d.id}
        id={`doc-row-${d.id}`}
        className={`otb-doc-row otb-doc-row--${kind}`}
        data-selected={isSelected ? "true" : undefined}
        data-cursor={cursorId === d.id ? "true" : undefined}
        onClick={() => open(d)}
      >
        <button onClick={(e) => { stop(e); toggleSelect(d.id); }} className="grid place-items-center" aria-label={`Sélectionner ${documentNumber(d)}`}>
          <RowCheck size={16} style={{ color: isSelected ? "var(--brand-fg)" : "var(--text-subtle)" }} />
        </button>
        <DocTitle doc={d} client={clientName(d.clientId, d)} onOpen={(e) => { stop(e); open(d); }} />
        <Deadline kind={kind} doc={d} factures={factures} />
        <span className="otb-doc-muted">{formatListDate(d.date)}</span>
        <Money className="text-right">{money(d.amount, d.currency)}</Money>
        <span className="flex justify-end" onClick={stop}>
          <StatusDropdown status={displayStatus} kind={d.kind === "CREDIT_NOTE" ? "avoir" : kind} onChangeStatus={(s) => handleStatusChange(d, s)} />
        </span>
        <span className="flex justify-end" onClick={stop}>
          {next && (
            <button type="button" className={`otb-doc-next otb-doc-next--${next.tone}`} onClick={next.run}>
              {next.label}{cursorId === d.id && <kbd className="otb-kbd">A</kbd>}
            </button>
          )}
        </span>
        <span className="flex justify-end">
          <RowActionsMenu label={`Actions pour ${documentNumber(d)}`} actions={rowActions(d)} />
        </span>
      </div>
    );
  };

  const renderMobileCard = (d) => {
    const displayStatus = isDevis ? d.status : getInvoiceDisplayStatus(d);
    const isSelected = selected.has(d.id);
    const RowCheck = isSelected ? CheckSquare : Square;

    return (
      <Card key={d.id} className="otb-doc-mobile-card" data-selected={isSelected ? "true" : undefined}>
        <div className="otb-doc-mobile-card__top">
          <button onClick={() => toggleSelect(d.id)} className="grid place-items-center" aria-label={`Sélectionner ${documentNumber(d)}`}>
            <RowCheck size={17} style={{ color: isSelected ? "var(--brand-fg)" : "var(--text-subtle)" }} />
          </button>
          <DocTitle doc={d} client={clientName(d.clientId, d)} onOpen={() => open(d)} />
          <RowActionsMenu label={`Actions pour ${documentNumber(d)}`} actions={rowActions(d)} />
        </div>
        <div className="otb-doc-mobile-card__meta">
          <div className="min-w-0 grid gap-1">
            <Deadline kind={kind} doc={d} factures={factures} />
            <span>{formatListDate(d.date)}</span>
          </div>
          <div className="grid gap-1 justify-items-end">
            <Money>{money(d.amount, d.currency)}</Money>
            <StatusDropdown status={displayStatus} kind={d.kind === "CREDIT_NOTE" ? "avoir" : kind} onChangeStatus={(s) => handleStatusChange(d, s)} />
          </div>
        </div>
      </Card>
    );
  };

  return (
    <div className="otb-page">
      <div className="otb-page__toolbar">
        <div className="otb-segmented" role="tablist" aria-label={isDevis ? "Filtres devis" : "Filtres factures"}>
          {tabs.map(tb => (
            <button
              key={tb}
              onClick={() => setTab(tb)}
              className="otb-segmented__item"
              aria-pressed={tab === tb}
              type="button"
            >
              {tb}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Otarie IA là où l'on crée des devis, pas seulement dans le menu. */}
          {isDevis && <Button variant="secondary" iconLeft={<Sparkles />} onClick={() => go("assistant")}>Préparer avec Otarie</Button>}
          <Button iconLeft={<Plus />} onClick={() => go(isDevis ? "devis-new" : "facture-new")}>{isDevis ? "Nouveau devis" : "Nouvelle facture"}</Button>
        </div>
      </div>

      {rows.length === 0 && tabLoading ? (
        <Card>
          <div className="py-10 text-center text-sm" style={{ color: "var(--text-muted)" }}>Chargement…</div>
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={pageIcon}
            title={emptyTitle}
            description={emptyDescription}
            action={filtered ? null : <Button iconLeft={<Plus />} onClick={() => go(isDevis ? "devis-new" : "facture-new")}>{isDevis ? "Créer un devis" : "Créer une facture"}</Button>}
          />
        </Card>
      ) : (
        mobile ? (
          <div className={`otb-doc-mobile otb-doc-mobile--${kind}`}>
            {rows.map(renderMobileCard)}
          </div>
        ) : (
          <Card className={`otb-doc-card otb-doc-desktop otb-doc-desktop--${kind}`}>
            <div className={`otb-doc-table-head otb-doc-head--${kind}`}>
              <button onClick={toggleSelectAll} className="grid place-items-center" aria-label="Tout sélectionner">
                <CheckIcon size={16} style={{ color: allVisibleSelected || someVisibleSelected ? "var(--brand-fg)" : "var(--text-subtle)" }} />
              </button>
              <span>Document</span>
              <span>{isDevis ? "Validité" : "Échéance"}</span>
              <span>Date</span>
              <span className="text-right">Montant</span>
              <span className="text-right">Statut</span>
              <span className="text-right">Prochaine étape</span>
              <span></span>
            </div>
            {grouped ? grouped.map(g => (
              <section key={g.key} className="otb-doc-group">
                <button type="button" className="otb-doc-group__head" onClick={() => toggleGroup(g.key)} aria-expanded={!collapsed.has(g.key)}>
                  <ChevronDown size={16} className="otb-doc-group__chev" />
                  <span className={`otb-doc-pill otb-doc-pill--${g.tone}`}>{g.label}</span>
                  <span className="otb-doc-group__count">{g.rows.length} {isDevis ? "devis" : g.rows.length > 1 ? "factures" : "facture"}</span>
                  <span className="otb-doc-group__total">{groupTotal(g.rows)}</span>
                </button>
                {!collapsed.has(g.key) && g.rows.map(renderRow)}
              </section>
            )) : rows.map(renderRow)}
            <div className="otb-doc-foot" aria-hidden="true">
              <span><kbd className="otb-kbd">↑</kbd><kbd className="otb-kbd">↓</kbd>parcourir</span>
              <span><kbd className="otb-kbd">↵</kbd>ouvrir</span>
              <span><kbd className="otb-kbd">A</kbd>prochaine étape</span>
              <span><kbd className="otb-kbd">X</kbd>cocher</span>
              <span><kbd className="otb-kbd">C</kbd>{isDevis ? "nouveau devis" : "nouvelle facture"}</span>
            </div>
          </Card>
        )
      )}

      {listHasMore && (
        <div className="flex justify-center mt-5">
          <Button variant="secondary" disabled={listLoadingMore} onClick={listLoadMore}>
            {listLoadingMore ? "Chargement…" : `Charger les ${isDevis ? "devis suivants" : "factures suivantes"}`}
          </Button>
        </div>
      )}

      {selected.size > 0 && (
        <BulkActionBar
          kind={kind}
          count={selected.size}
          onAction={handleBulkAction}
          onClear={clearSelection}
        />
      )}

      {confirm && <ConfirmModal title={`Supprimer ${isDevis ? "le devis" : "la facture"}`} message="Cette action est irréversible."
        onCancel={() => setConfirm(null)} onConfirm={confirmDelete} />}

      {bulkConfirm && (
        <BulkConfirmModal
          title={bulkConfirm.title}
          message={bulkConfirm.message}
          warnings={bulkConfirm.warnings}
          confirmLabel={bulkConfirm.confirmLabel}
          onCancel={() => setBulkConfirm(null)}
          onConfirm={() => executeBulkAction(bulkConfirm.action, bulkConfirm.extra)}
        />
      )}

      {payingInvoice && (
        <PaymentModal
          invoice={payingInvoice}
          onSave={handlePaymentConfirm}
          onCancel={() => setPayingInvoice(null)}
        />
      )}
    </div>
  );
}
