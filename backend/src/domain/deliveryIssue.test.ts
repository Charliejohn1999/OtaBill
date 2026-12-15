import assert from "node:assert/strict";
import test from "node:test";
import { deliveryIssueOf } from "./deliveryIssue.js";

const sentAt = new Date("2026-12-10T09:00:00.000Z");
const bouncedAt = new Date("2026-12-10T09:00:05.000Z");
const last = { id: "mail-2", toEmail: "client@example.test", createdAt: sentAt };
const bounceOf = (id: string) => ({ dedupeKey: `BOUNCED:${id}`, occurredAt: bouncedAt });

test("the last e-mail bounced: the document is not delivered", () => {
  assert.deepEqual(deliveryIssueOf("devis", { status: "SENT", emailMessages: [last], events: [bounceOf("mail-2")] }), {
    kind: "bounced", toEmail: "client@example.test", sentAt: sentAt.toISOString(), bouncedAt: bouncedAt.toISOString(),
  });
  assert.equal(deliveryIssueOf("facture", { status: "OVERDUE", emailMessages: [last], events: [bounceOf("mail-2")] })?.kind, "bounced");
});

test("a bounce of an older e-mail does not count once the document was sent again", () => {
  assert.equal(deliveryIssueOf("devis", { status: "SENT", emailMessages: [last], events: [bounceOf("mail-1")] }), null);
});

test("no e-mail, no bounce or no journal: nothing to report", () => {
  assert.equal(deliveryIssueOf("devis", { status: "SENT", emailMessages: [], events: [bounceOf("mail-2")] }), null);
  assert.equal(deliveryIssueOf("devis", { status: "SENT", emailMessages: [last], events: [] }), null);
  assert.equal(deliveryIssueOf("facture", { status: "SENT" }), null);
});

test("a closed document no longer waits for this e-mail", () => {
  for (const status of ["DRAFT", "ACCEPTED", "REFUSED", "CANCELLED"]) {
    assert.equal(deliveryIssueOf("devis", { status, emailMessages: [last], events: [bounceOf("mail-2")] }), null, status);
  }
  for (const status of ["DRAFT", "PAID", "CANCELLED"]) {
    assert.equal(deliveryIssueOf("facture", { status, emailMessages: [last], events: [bounceOf("mail-2")] }), null, status);
  }
});
