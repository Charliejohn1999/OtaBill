import React, { useState } from "react";
import { CheckCircle2, Download, Send, Mail } from "lucide-react";
import { Btn } from "./primitives";
import { PaymentModal } from "../modals/PaymentModal";
import {
  buildReminderMailto,
  downloadInvoicePdf,
  getClient,
  getInvoiceDisplayStatus,
  isInvoicePaid,
} from "../utils/invoiceActions";

export function InvoiceQuickActions({ invoice, clients, onUpdateStatus, toast, compact = false }) {
  const [paying, setPaying] = useState(false);
  const client = getClient(clients, invoice.clientId);
  const paid = isInvoicePaid(invoice);
  const status = getInvoiceDisplayStatus(invoice);
  const btnSize = compact ? "sm" : "md";

  const updateStatus = async (payload, successMessage) => {
    try {
      await onUpdateStatus(invoice.id, payload);
      toast(successMessage);
    } catch (err) {
      toast("Erreur : " + (err.message || "mise à jour impossible"));
    }
  };

  const markSent = () => updateStatus({ status: "envoyée", paidAt: null, paymentMethod: null }, "Facture marquée comme envoyée");

  const markPaid = ({ paidAt, paymentMethod }) => {
    setPaying(false);
    return updateStatus({ status: "payée", paidAt, paymentMethod }, "Paiement enregistré");
  };

  const downloadPdf = async () => {
    try {
      await downloadInvoicePdf(invoice, client);
    } catch (err) {
      toast("Erreur : " + (err.message || "PDF indisponible"));
    }
  };

  const remind = () => {
    const mailto = buildReminderMailto(invoice, client);
    if (!mailto) {
      toast("Impossible de préparer la relance : email client absent.");
      return;
    }
    window.location.href = mailto;
    toast("Email de relance préparé");
  };

  return (
    <div className={`flex flex-wrap gap-2 ${compact ? "justify-end" : ""}`} onClick={e => e.stopPropagation()}>
      {!paid && <Btn size={btnSize} variant="soft" icon={CheckCircle2} onClick={() => setPaying(true)}>Marquer payée</Btn>}
      {!paid && status !== "envoyée" && <Btn size={btnSize} variant="ghost" icon={Send} onClick={markSent}>Marquer envoyée</Btn>}
      <Btn size={btnSize} variant="ghost" icon={Download} onClick={downloadPdf}>Télécharger PDF</Btn>
      {!paid && <Btn size={btnSize} variant="ghost" icon={Mail} onClick={remind}>Relancer</Btn>}
      {paying && <PaymentModal invoice={invoice} onSave={markPaid} onCancel={() => setPaying(false)} />}
    </div>
  );
}
