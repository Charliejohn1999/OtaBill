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
  const isCredit = invoice.kind === "CREDIT_NOTE";
  const paid = isInvoicePaid(invoice);
  const status = getInvoiceDisplayStatus(invoice);
  const btnSize = compact ? "sm" : "md";

  const updateStatus = async (payload, successMessage) => {
    try {
      await onUpdateStatus(invoice.id, payload);
      toast(successMessage);
      return true;
    } catch (err) {
      toast("Erreur : " + (err.message || "mise à jour impossible"));
      return false;
    }
  };

  const markSent = () => updateStatus({ status: "envoyée" }, "Facture marquée comme envoyée");

  const markPaid = async (payment) => {
    const saved = await updateStatus({ status: "payée", ...payment }, "Paiement enregistré");
    if (saved) setPaying(false);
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
      {!isCredit && !paid && <Btn size={btnSize} variant="soft" icon={CheckCircle2} onClick={() => setPaying(true)}>Marquer payée</Btn>}
      {!paid && status !== "envoyée" && <Btn size={btnSize} variant="ghost" icon={Send} onClick={markSent}>Marquer envoyée</Btn>}
      <Btn size={btnSize} variant="ghost" icon={Download} onClick={downloadPdf}>Télécharger PDF</Btn>
      {!isCredit && !paid && <Btn size={btnSize} variant="ghost" icon={Mail} onClick={remind}>Relancer</Btn>}
      {paying && <PaymentModal invoice={invoice} onSave={markPaid} onCancel={() => setPaying(false)} />}
    </div>
  );
}
