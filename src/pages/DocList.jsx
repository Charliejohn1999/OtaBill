import React, { useState, useMemo, useCallback } from "react";
import { Plus, Trash2, CheckSquare, Square, MinusSquare, FileText, ReceiptText, Send } from "lucide-react";
import { getStoredDashboardUser } from "../utils/dashboardStats";
import { Button, Card, IconButton } from "../design-system";
import { EmptyState, Money } from "../components/ListFoundations";
import { StatusDropdown } from "../components/StatusDropdown";
import { BulkActionBar } from "../components/BulkActionBar";
import { ConfirmModal } from "../modals/ConfirmModal";
import { BulkConfirmModal } from "../modals/BulkConfirmModal";
import { PaymentModal } from "../modals/PaymentModal";
import { EUR } from "../utils";
import { getInvoiceDisplayStatus, isInvoicePaid, buildReminderMailto } from "../utils/invoiceActions";
import { downloadBulkPdf } from "../utils/bulkPdf";
import { api } from "../utils/api";

export function DocList({ kind, go, initialTab, devis, factures, clients, onDeleteDevis, onDeleteFacture, onUpdateDevisStatus, onUpdateFactureStatus, onBulkDevisUpdate, onBulkFactureUpdate, onBulkConvertResult, onBulkDeleteDevis, onBulkDeleteFactures, toast }) {
  const [tab, setTab] = useState(() => initialTab || "tous");
  const [selected, setSelected] = useState(new Set());
  const [confirm, setConfirm] = useState(null);
  const [bulkConfirm, setBulkConfirm] = useState(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [payingInvoice, setPayingInvoice] = useState(null);
  const [convertingId, setConvertingId] = useState(null);
  const [sendTarget, setSendTarget] = useState(null);
  const [sendingId, setSendingId] = useState(null);
  const emailEnabled = Boolean(getStoredDashboardUser()?.emailFeaturesEnabled);

  const isDevis = kind === "devis";
  const data = isDevis ? devis : factures;
  const tabs = isDevis ? ["tous", "brouillon", "envoyé", "accepté", "refusé"] : ["tous", "brouillon", "envoyée", "payée", "en retard"];

  const rows = useMemo(() => data.filter(d => {
    if (tab === "tous") return true;
    return isDevis ? d.status === tab : getInvoiceDisplayStatus(d) === tab;
  }), [data, tab, isDevis]);

  const clientName = (id) => clients.find(c => c.id === id)?.name || "—";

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
        const alreadyConverted = selectedDocs.filter(d => factures.some(f => f.fromDevis === d.id));
        if (nonAccepted.length) warnings.push(`${nonAccepted.length} devis non accepté(s) seront ignorés : ${nonAccepted.map(d => d.number).join(", ")}`);
        if (alreadyConverted.length) warnings.push(`${alreadyConverted.length} devis déjà converti(s) seront ignorés : ${alreadyConverted.map(d => d.number).join(", ")}`);
        const convertible = selectedDocs.filter(d => d.status === "accepté" && !factures.some(f => f.fromDevis === d.id));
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
        const warnings = paid.length ? [`${paid.length} facture(s) déjà payée(s) seront ignorées : ${paid.map(d => d.number).join(", ")}`] : undefined;
        const eligible = selectedDocs.filter(d => !isInvoicePaid(d));
        if (eligible.length === 0) { toast("Aucune facture éligible"); return; }
        setBulkConfirm({
          action, extra: { eligibleIds: eligible.map(d => d.id), ...extra },
          title: "Marquer comme payées",
          message: `Marquer ${eligible.length} facture(s) comme payées ?`,
          warnings, confirmLabel: "Marquer payées",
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
          if (result.skipped?.length) toast(`${msg}. ${result.skipped.length} ignoré(s) car liés à une facture.`);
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
          const result = await api.factures.bulkStatus(ids, { status: "envoyée", paidAt: null, paymentMethod: null });
          if (onBulkFactureUpdate) onBulkFactureUpdate(result.updated);
          toast(`${result.count} facture(s) marquées comme envoyées`);
          clearSelection();
        } else if (action === "markPaid") {
          const ids = extra?.eligibleIds || [...selected];
          const result = await api.factures.bulkStatus(ids, { status: "payée", paidAt: extra?.paidAt, paymentMethod: extra?.paymentMethod });
          if (onBulkFactureUpdate) onBulkFactureUpdate(result.updated);
          toast(`${result.count} facture(s) marquées comme payées`);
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
  const emptyTitle = isDevis ? "Aucun devis" : "Aucune facture";
  const emptyDescription = isDevis
    ? "Créez un devis pour commencer à structurer vos prestations."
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
          ...(newStatus !== "payée" && { paidAt: null, paymentMethod: null }),
        });
        toast(`Facture marquée comme ${newStatus}`);
      }
    } catch (err) {
      toast("Erreur : " + (err.message || "mise à jour impossible"));
    }
  };

  const canConvert = (d) => isDevis && d.status === "accepté" && !factures.some(f => f.fromDevis === d.id);

  const clientEmail = (d) => clients.find(c => c.id === d.clientId)?.email || "";
  const canSendByEmail = (d) => emailEnabled && Boolean(clientEmail(d));

  const sendOne = async (d) => {
    if (sendingId) return;
    setSendingId(d.id);
    try {
      if (isDevis) {
        const res = await api.devis.send(d.id);
        if (res.devis && onBulkDevisUpdate) onBulkDevisUpdate([res.devis]);
        toast(`Devis ${d.number} envoyé à ${clientEmail(d)}`);
      } else {
        const res = await api.factures.send(d.id);
        if (res.facture && onBulkFactureUpdate) onBulkFactureUpdate([res.facture]);
        toast(`Facture ${d.number} envoyée à ${clientEmail(d)}`);
      }
    } catch (err) {
      toast("Erreur : " + (err.message || "envoi impossible"));
    } finally {
      setSendingId(null);
    }
  };

  const convertOne = async (d) => {
    if (convertingId) return;
    setConvertingId(d.id);
    try {
      const result = await api.devis.bulkConvert([d.id]);
      const ok = result.results.find(r => r.success);
      if (onBulkConvertResult) onBulkConvertResult(result.results);
      if (ok) toast(ok.facture?.number ? `Facture ${ok.facture.number} créée depuis ${d.number}` : `Facture créée depuis ${d.number}`);
      else toast("Erreur : " + (result.results[0]?.error || "conversion impossible"));
    } catch (err) {
      toast("Erreur : " + (err.message || "conversion impossible"));
    } finally {
      setConvertingId(null);
    }
  };

  const handlePaymentConfirm = async ({ paidAt, paymentMethod }) => {
    if (!payingInvoice) return;
    try {
      await onUpdateFactureStatus(payingInvoice.id, { status: "payée", paidAt, paymentMethod });
      toast("Paiement enregistré");
    } catch (err) {
      toast("Erreur : " + (err.message || "mise à jour impossible"));
    }
    setPayingInvoice(null);
  };

  const renderRow = (d) => {
    const displayStatus = isDevis ? d.status : getInvoiceDisplayStatus(d);
    const isSelected = selected.has(d.id);
    const RowCheck = isSelected ? CheckSquare : Square;

    return (
      <div
        key={d.id}
        className={`otb-doc-row otb-doc-row--${kind}`}
        data-selected={isSelected ? "true" : undefined}
      >
        <button onClick={() => toggleSelect(d.id)} className="grid place-items-center" aria-label={`Sélectionner ${d.number}`}>
          <RowCheck size={16} style={{ color: isSelected ? "var(--brand-fg)" : "var(--text-subtle)" }} />
        </button>
        <button onClick={() => go(isDevis ? "devis-edit" : "facture-edit", d.id)} className="otb-doc-number otb-doc-truncate">{d.number}</button>
        <span className="otb-doc-truncate" style={{ color: "var(--text-strong)" }}>
          {clientName(d.clientId)}
          {d.showSubtitle && d.subtitle && <span style={{ color: "var(--text-muted)", fontWeight: 400 }}> — {d.subtitle}</span>}
        </span>
        <span className="otb-doc-muted otb-doc-truncate">
          {isDevis ? (d.lines?.length || 0) + " ligne" + ((d.lines?.length || 0) > 1 ? "s" : "") : (d.fromDevisNumber || "Manuel")}
          {d.shareViewCount > 0 && <span title={`Lien consulté ${d.shareViewCount} fois`}> · Vu {d.shareViewCount}×</span>}
        </span>
        <span className="otb-doc-muted">{d.date}</span>
        <Money className="text-right">{EUR(d.amount)}</Money>
        <span className="flex justify-end">
          <StatusDropdown status={displayStatus} kind={kind} onChangeStatus={(s) => handleStatusChange(d, s)} />
        </span>
        <span className="otb-doc-actions">
          {canSendByEmail(d) && (
            <IconButton
              aria-label={`Envoyer ${d.number} par email`}
              title="Envoyer par email"
              size="sm"
              disabled={sendingId === d.id}
              onClick={() => setSendTarget(d)}
            >
              <Send />
            </IconButton>
          )}
          {canConvert(d) && (
            <IconButton
              aria-label={`Convertir ${d.number} en facture`}
              title="Convertir en facture"
              size="sm"
              disabled={convertingId === d.id}
              onClick={() => convertOne(d)}
            >
              <ReceiptText />
            </IconButton>
          )}
          <IconButton aria-label={`Supprimer ${d.number}`} title="Supprimer" size="sm" onClick={() => setConfirm(d.id)}>
            <Trash2 />
          </IconButton>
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
          <button onClick={() => toggleSelect(d.id)} className="grid place-items-center" aria-label={`Sélectionner ${d.number}`}>
            <RowCheck size={17} style={{ color: isSelected ? "var(--brand-fg)" : "var(--text-subtle)" }} />
          </button>
          <button onClick={() => go(isDevis ? "devis-edit" : "facture-edit", d.id)} className="otb-doc-number">{d.number}</button>
          <StatusDropdown status={displayStatus} kind={kind} onChangeStatus={(s) => handleStatusChange(d, s)} />
        </div>
        <div className="otb-doc-mobile-card__meta">
          <div className="min-w-0">
            <div className="otb-doc-truncate" style={{ color: "var(--text-strong)", fontWeight: "var(--fw-medium)" }}>
              {clientName(d.clientId)}
              {d.showSubtitle && d.subtitle && <span style={{ color: "var(--text-muted)", fontWeight: 400 }}> — {d.subtitle}</span>}
            </div>
            <div>
              {isDevis ? (d.lines?.length || 0) + " ligne" + ((d.lines?.length || 0) > 1 ? "s" : "") : (d.fromDevisNumber || "Manuel")} · {d.date}
              {d.shareViewCount > 0 && <span> · Vu {d.shareViewCount}×</span>}
            </div>
          </div>
          <Money>{EUR(d.amount)}</Money>
        </div>
        <div className="otb-doc-mobile-card__actions">
          {canSendByEmail(d) && (
            <IconButton
              aria-label={`Envoyer ${d.number} par email`}
              title="Envoyer par email"
              size="sm"
              disabled={sendingId === d.id}
              onClick={() => setSendTarget(d)}
            >
              <Send />
            </IconButton>
          )}
          {canConvert(d) && (
            <IconButton
              aria-label={`Convertir ${d.number} en facture`}
              title="Convertir en facture"
              size="sm"
              disabled={convertingId === d.id}
              onClick={() => convertOne(d)}
            >
              <ReceiptText />
            </IconButton>
          )}
          <IconButton aria-label={`Supprimer ${d.number}`} title="Supprimer" size="sm" onClick={() => setConfirm(d.id)}>
            <Trash2 />
          </IconButton>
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
        <Button iconLeft={<Plus />} onClick={() => go(isDevis ? "devis-new" : "facture-new")}>{isDevis ? "Nouveau devis" : "Nouvelle facture"}</Button>
      </div>

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={pageIcon}
            title={emptyTitle}
            description={emptyDescription}
            action={<Button iconLeft={<Plus />} onClick={() => go(isDevis ? "devis-new" : "facture-new")}>{isDevis ? "Créer un devis" : "Créer une facture"}</Button>}
          />
        </Card>
      ) : (
        <>
          <Card className={`otb-doc-card otb-doc-desktop otb-doc-desktop--${kind}`}>
            <div className={`otb-doc-table-head otb-doc-head--${kind}`}>
              <button onClick={toggleSelectAll} className="grid place-items-center" aria-label="Tout sélectionner">
                <CheckIcon size={16} style={{ color: allVisibleSelected || someVisibleSelected ? "var(--brand-fg)" : "var(--text-subtle)" }} />
              </button>
              <span>Numéro</span>
              <span>Client</span>
              <span>{isDevis ? "Lignes" : "Origine"}</span>
              <span>Date</span>
              <span className="text-right">Montant</span>
              <span className="text-right">Statut</span>
              <span></span>
            </div>
            {rows.map(renderRow)}
          </Card>

          <div className={`otb-doc-mobile otb-doc-mobile--${kind}`}>
            {rows.map(renderMobileCard)}
          </div>
        </>
      )}

      {selected.size > 0 && (
        <BulkActionBar
          kind={kind}
          count={selected.size}
          selected={selected}
          rows={rows}
          clients={clients}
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

      {sendTarget && (
        <ConfirmModal
          title={isDevis ? "Envoyer le devis" : "Envoyer la facture"}
          message={`Envoyer ${sendTarget.number} à ${clientEmail(sendTarget)} ? Votre client recevra un lien de consultation du document.`}
          confirmLabel="Envoyer"
          confirmIcon={Send}
          confirmVariant="primary"
          onCancel={() => setSendTarget(null)}
          onConfirm={() => { const d = sendTarget; setSendTarget(null); sendOne(d); }}
        />
      )}
    </div>
  );
}
