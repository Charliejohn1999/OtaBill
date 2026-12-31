import assert from "node:assert/strict";
import test from "node:test";
import { buildPublicDocument } from "./publicDocument.js";

const user = { company: "Atelier SA", defaultCurrency: "CHF" };
const line = { label: "Conseil", quantityMilli: 1000, unitPriceCts: 50_000, vatRatePpm: 0 };

test("a public quote carries the single validity date, the end of its last valid day", () => {
  const payload = buildPublicDocument({
    docType: "devis",
    user,
    doc: { number: "D-2026-0001", date: "2026-07-05", issueDate: new Date("2026-07-02T09:00:00Z"), validityMode: "ONE_MONTH", lines: [line] },
  });
  // Ancrage sur la date du devis (05/07), pas sur l'instant de création (02/07).
  assert.equal(payload.validityDate, "2026-08-05T21:59:59.999Z");
  assert.equal(payload.dueDate, null);
});

test("a public invoice shows its due date, except « à réception » which stays a label", () => {
  const base = { number: "F-2026-0001", date: "15 déc. 2026", lines: [line], dueDate: new Date("2026-12-15T22:59:59.999Z") };
  const net = buildPublicDocument({ docType: "facture", user, doc: { ...base, dueMode: "NET_30", due: null } });
  assert.equal(net.dueDate, "2026-12-15T22:59:59.999Z");
  // La date part en jour ISO, quelle que soit son écriture en base.
  assert.equal(net.date, "2026-12-15");
  const reception = buildPublicDocument({ docType: "facture", user, doc: { ...base, dueMode: "RECEPTION", due: "À réception" } });
  assert.equal(reception.dueDate, null);
  assert.equal(reception.due, "À réception");
});
