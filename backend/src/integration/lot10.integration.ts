import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import { PrismaClient } from "@prisma/client";

const enabled = process.env.RUN_DB_INTEGRATION === "1" && Boolean(process.env.DATABASE_URL);
const prisma = new PrismaClient();
const runId = randomUUID();
let userId = "";
let clientId = "";
let devisId = "";
let factureId = "";

before(async () => {
  if (!enabled) return;
  await prisma.$connect();
  const user = await prisma.user.create({
    data: {
      email: `lot10-${runId}@example.test`, passwordHash: "not-used",
      name: "Lot Ten", initials: "L10", emailVerified: true,
    },
  });
  userId = user.id;
  const client = await prisma.client.create({ data: { userId, name: "Client rétention" } });
  clientId = client.id;
  const devis = await prisma.devis.create({
    data: { userId, clientId, number: `D-L10-${runId.slice(0, 8)}`, amountCts: 10000, currency: "CHF" },
  });
  devisId = devis.id;
  const facture = await prisma.facture.create({
    data: { userId, clientId, number: `F-L10-${runId.slice(0, 8)}`, amountCts: 10000, currency: "CHF" },
  });
  factureId = facture.id;
});

after(async () => {
  if (!enabled) return;
  if (factureId) await prisma.facture.deleteMany({ where: { id: factureId } });
  if (devisId) await prisma.devis.deleteMany({ where: { id: devisId } });
  if (userId) await prisma.user.deleteMany({ where: { id: userId } });
  await prisma.$disconnect();
});

test("database retention guards prevent a tenant delete from cascading documents", { skip: !enabled }, async () => {
  await assert.rejects(
    prisma.user.delete({ where: { id: userId } }),
    (error: unknown) => Boolean(error && typeof error === "object" && "code" in error && error.code === "P2003"),
  );
  assert.equal((await prisma.devis.findUnique({ where: { id: devisId } }))?.userId, userId);
  assert.equal((await prisma.facture.findUnique({ where: { id: factureId } }))?.userId, userId);
});
