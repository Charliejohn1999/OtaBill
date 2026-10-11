import { expect, it } from "vitest";
import { isInvoiceOverdue } from "./invoiceActions.js";

it("only outstanding invoices can become overdue", () => {
  const due = { dueDate: "2000-01-01", kind: "INVOICE" };
  for (const status of ["CANCELLED", "annulée", "PAID", "payée", "DRAFT", "brouillon"]) {
    expect(isInvoiceOverdue({ ...due, status })).toBe(false);
  }
  expect(isInvoiceOverdue({ ...due, status: "ISSUED" })).toBe(true);
  expect(isInvoiceOverdue({ ...due, status: "SENT", kind: "CREDIT_NOTE" })).toBe(false);
});
