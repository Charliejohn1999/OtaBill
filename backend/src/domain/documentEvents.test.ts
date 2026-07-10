import assert from "node:assert/strict";
import test from "node:test";
import { recordDocumentEvent, serializeTimeline } from "./documentEvents.js";

function fakePrisma() {
  const rows: any[] = [];
  return {
    rows,
    documentEvent: {
      create: async ({ data }: any) => {
        if (data.dedupeKey && rows.some((r) => r.dedupeKey === data.dedupeKey)) {
          const err: any = new Error("Unique constraint");
          err.code = "P2002";
          throw err;
        }
        rows.push(data);
        return data;
      },
    },
  };
}

test("records an event and maps devis/facture ids", async () => {
  const prisma = fakePrisma();
  const res = await recordDocumentEvent(prisma, { userId: "u1", docType: "devis", docId: "d1", type: "CREATED", source: "system" });
  assert.equal(res.created, true);
  assert.equal(prisma.rows[0].devisId, "d1");
  assert.equal(prisma.rows[0].factureId, null);
  assert.equal(prisma.rows[0].type, "CREATED");
});

test("is idempotent when a dedupeKey collides (webhook rejoué)", async () => {
  const prisma = fakePrisma();
  const first = await recordDocumentEvent(prisma, { userId: "u1", docType: "facture", docId: "f1", type: "DELIVERED", source: "provider", dedupeKey: "DELIVERED:em1" });
  const second = await recordDocumentEvent(prisma, { userId: "u1", docType: "facture", docId: "f1", type: "DELIVERED", source: "provider", dedupeKey: "DELIVERED:em1" });
  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(prisma.rows.length, 1);
});

test("without a dedupeKey a unique violation is not swallowed", async () => {
  const prisma = {
    documentEvent: { create: async () => { const e: any = new Error("boom"); e.code = "P2002"; throw e; } },
  };
  await assert.rejects(() => recordDocumentEvent(prisma, { userId: "u1", docType: "devis", docId: "d1", type: "SENT", source: "system" }));
});

test("serializeTimeline produces human labels and hides technical fields", () => {
  const events = [
    { id: "e1", type: "CREATED", occurredAt: new Date(), metadata: null },
    { id: "e2", type: "SENT", occurredAt: new Date(), metadata: { toEmail: "jean@client.ch" } },
    { id: "e3", type: "DELIVERED", occurredAt: new Date(), metadata: null },
    { id: "e4", type: "OPENED", occurredAt: new Date(), metadata: null },
    { id: "e5", type: "VIEWED", occurredAt: new Date(), metadata: null },
    { id: "e6", type: "ACCEPTED", occurredAt: new Date(), metadata: { signerName: "Jean Client" } },
  ];
  const timeline = serializeTimeline(events, "devis");
  assert.equal(timeline[0].label, "Devis créé");
  assert.equal(timeline[1].label, "Devis envoyé à jean@client.ch");
  assert.equal(timeline[2].label, "Email remis");
  assert.equal(timeline[3].label, "Email ouvert");
  assert.equal(timeline[4].label, "Devis consulté");
  assert.equal(timeline[5].label, "Devis accepté par Jean Client");
  // Aucun champ technique n'est exposé.
  for (const item of timeline) {
    assert.deepEqual(Object.keys(item).sort(), ["id", "label", "occurredAt", "type"]);
  }
});
