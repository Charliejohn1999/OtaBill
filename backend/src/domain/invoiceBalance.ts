export type BalanceInvoice = {
  amountCts: number;
  status: string;
  kind?: string;
  paidAt?: Date | null;
  paidAmountCts?: number | null;
  avoirs?: Array<{ amountCts: number; issuedAt: Date | null }>;
};

export const issuedCreditSelection = {
  where: { kind: "CREDIT_NOTE" as const, issuedAt: { not: null } },
  select: { amountCts: true, issuedAt: true },
};

export function invoiceBalance(invoice: BalanceInvoice) {
  const creditedCts = Math.max(0, -(invoice.avoirs || []).reduce((sum, credit) => sum + (credit.issuedAt ? credit.amountCts : 0), 0));
  const netCts = Math.max(0, invoice.amountCts - creditedCts);
  const receivedCts = invoice.paidAmountCts ?? (invoice.paidAt || invoice.status === "PAID" ? invoice.amountCts : 0);
  const outstandingCts = invoice.kind !== "CREDIT_NOTE" && ["ISSUED", "SENT", "OVERDUE"].includes(invoice.status)
    ? Math.max(0, netCts - receivedCts) : 0;
  return { creditedCts, netCts, receivedCts, outstandingCts };
}
