import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test, { before, after } from "node:test";
import { PrismaClient } from "@prisma/client";
import { buildApp } from "../app.js";
import { hashSessionToken } from "../services/sessions.js";
import { deleteIntegrationTenants } from "./testCleanup.js";
import bcrypt from "bcryptjs";
import { loginThrottleKey } from "../services/loginThrottle.js";
import { createHash } from "node:crypto";
import { config } from "../config.js";
import { derivePublicToken } from "../domain/publicToken.js";
import { addDays, businessDay, businessYear, endOfBusinessDay, formatDay } from "../domain/calendar.js";
import { issueFactureIfNeeded } from "../domain/issuance.js";
import { formatDocumentDate } from "../domain/documentDate.js";
import { overdueInvoiceWhere } from "../domain/followUp.js";
import { evaluateReminder } from "../domain/reminderPolicy.js";
import { reserveDocumentNumber } from "../utils/documentNumbers.js";
import Fastify from "fastify";
import { makePublicRoutes } from "../routes/public.js";
import { makeWebhookRoutes } from "../routes/webhooks.js";
import { MAIL_FAILURE_MESSAGES, MailerError, type Mail } from "../services/mailer.js";
import { deliverQuoteEmail } from "../services/documentDelivery.js";

// Un test par constat reproduit de l'audit de décembre 2026. Chaque test
// rejoue le parcours de l'audit sur l'application réelle et PostgreSQL.

const enabled = process.env.RUN_DB_INTEGRATION === "1" && Boolean(process.env.DATABASE_URL);
const prisma = new PrismaClient();
const token = randomBytes(32).toString("base64url");
let app: ReturnType<typeof buildApp>;
let userId = "", clientId = "";
const runId = randomUUID();
const inject = (options: any) => app.inject({ ...options, headers: { cookie: `otabill_session=${token}`, ...options.headers } });

before(async () => {
  if (!enabled) return;
  const user = await prisma.user.create({ data: {
    email: `audit2026-${runId}@example.test`, passwordHash: "unused", emailVerified: true,
    name: "Audit", initials: "AU", company: "Audit SA", address: "Rue du Test 1", postalCode: "1000",
    city: "Lausanne", country: "CH", countryCode: "CH", vatRegime: "FRANCHISE", defaultCurrency: "CHF",
    iban: "CH9300762011623852957",
  } });
  userId = user.id;
  clientId = (await prisma.client.create({ data: { userId, name: "Client audit", email: "client@example.test", addressLine1: "Rue du Test 2", postalCode: "1200", city: "Genève", country: "CH" } })).id;
  await prisma.session.create({ data: { userId, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 3_600_000) } });
  app = buildApp(); await app.ready();
});
after(async () => {
  if (!enabled) return;
  await app.close(); await deleteIntegrationTenants(prisma, [userId]); await prisma.$disconnect();
});

// SEC-01 : la limite de tentatives ne se contourne plus avec X-Forwarded-For.
test("SEC-01 forged X-Forwarded-For entries do not reset the login rate limit", { skip: !enabled }, async () => {
  const attempt = (forwardedFor: string, remoteAddress = "172.18.0.3") => app.inject({
    method: "POST", url: "/api/auth/login", remoteAddress,
    headers: { "x-forwarded-for": forwardedFor },
    // Une adresse e-mail par essai : on mesure la limite par adresse IP.
    payload: { email: `nobody-${randomUUID()}@example.test`, password: "wrong password" },
  });
  // Tel que Nginx le transmettait avant la correction : « fausse adresse,
  // vraie adresse ». La vraie adresse (dernière entrée) doit faire foi.
  const statuses: number[] = [];
  for (let i = 0; i < 14; i += 1) statuses.push((await attempt(`10.99.${i}.1, 203.0.113.50`)).statusCode);
  assert.deepEqual(statuses.slice(0, 10), Array(10).fill(401));
  assert.deepEqual(statuses.slice(10), Array(4).fill(429));

  // Appel direct au backend, sans Nginx : l'en-tête est ignoré, la limite
  // porte sur l'adresse de la connexion.
  const direct: number[] = [];
  for (let i = 0; i < 12; i += 1) direct.push((await attempt(`8.8.${i}.8`, "198.51.100.77")).statusCode);
  assert.deepEqual(direct.slice(0, 10), Array(10).fill(401));
  assert.deepEqual(direct.slice(10), [429, 429]);
});

// SEC-02 : verrou par adresse e-mail (indépendant de l'adresse IP) et durée
// de réponse qui ne révèle pas l'existence d'un compte.
test("SEC-02 login is throttled per address and answers as slowly for an unknown account", { skip: !enabled }, async () => {
  const email = `sec02-${runId}@example.test`;
  const unknown = `sec02-unknown-${runId}@example.test`;
  const account = await prisma.user.create({ data: {
    email, passwordHash: await bcrypt.hash("correct horse", 12), emailVerified: true, name: "Sec", initials: "SE",
  } });
  const login = (address: string, password: string, ip: string) => app.inject({
    method: "POST", url: "/api/auth/login", remoteAddress: "172.18.0.3",
    headers: { "x-forwarded-for": ip }, payload: { email: address, password },
  });
  try {
    // Durée : médiane de trois essais pour chaque cas, sur des adresses IP
    // distinctes. Avant la correction : ~200 ms contre ~2 ms.
    const timed = async (address: string, ip: string) => {
      const started = performance.now();
      await login(address, "wrong password", ip);
      return performance.now() - started;
    };
    await timed(unknown, "192.0.2.1"); // calcule l'empreinte factice une fois
    const known: number[] = [], missing: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      known.push(await timed(email, `192.0.2.${10 + i}`));
      missing.push(await timed(unknown, `192.0.2.${20 + i}`));
    }
    const median = (values: number[]) => [...values].sort((a, b) => a - b)[1];
    assert.ok(median(missing) > median(known) * 0.5, `compte inconnu ${median(missing)} ms, compte réel ${median(known)} ms`);

    // Verrou : 3 échecs ci-dessus + 2 = 5, le suivant est refusé sans même
    // regarder le mot de passe, quelle que soit l'adresse IP.
    for (let i = 0; i < 2; i += 1) assert.equal((await login(email, "wrong password", `192.0.2.${40 + i}`)).statusCode, 401);
    const locked = await login(email, "correct horse", "192.0.2.60");
    assert.equal(locked.statusCode, 429);
    assert.equal(locked.json().code, "LOGIN_LOCKED");
    // Même comportement pour l'adresse inconnue (4 échecs ci-dessus + 1).
    assert.equal((await login(unknown, "wrong password", "192.0.2.70")).statusCode, 401);
    assert.equal((await login(unknown, "wrong password", "192.0.2.71")).statusCode, 429);

    // Verrou levé : la connexion réussit et efface le compteur.
    await prisma.loginThrottle.update({ where: { emailHash: loginThrottleKey(email) }, data: { lockedUntil: new Date(Date.now() - 1000) } });
    assert.equal((await login(email, "correct horse", "192.0.2.80")).statusCode, 200);
    assert.equal(await prisma.loginThrottle.findUnique({ where: { emailHash: loginThrottleKey(email) } }), null);
  } finally {
    await prisma.loginThrottle.deleteMany({ where: { emailHash: { in: [loginThrottleKey(email), loginThrottleKey(unknown)] } } });
    await prisma.session.deleteMany({ where: { userId: account.id } });
    await prisma.user.delete({ where: { id: account.id } });
  }
});

// SEC-10 : /health et /ready ne détaillent plus l'état interne en public.
test("SEC-10 health and readiness details are only given to the internal network", { skip: !enabled }, async () => {
  const viaNginx = (url: string, visitor: string) => app.inject({
    method: "GET", url, remoteAddress: "172.18.0.3", headers: { "x-forwarded-for": visitor },
  });
  const publicHealth = (await viaNginx("/health", "203.0.113.9")).json();
  assert.deepEqual(publicHealth, { status: "ok" });
  const publicReady = await viaNginx("/ready", "203.0.113.9");
  assert.deepEqual(Object.keys(publicReady.json()), ["status"]);
  assert.ok([200, 503].includes(publicReady.statusCode));

  // Depuis le serveur (sonde Docker, `make status`, déploiement) : détail complet.
  const localHealth = (await app.inject({ method: "GET", url: "/health", remoteAddress: "127.0.0.1" })).json();
  assert.equal(typeof localHealth.version, "string");
  assert.equal(typeof localHealth.uptimeSeconds, "number");
  const localReady = (await app.inject({ method: "GET", url: "/ready", remoteAddress: "172.18.0.1" })).json();
  assert.equal(localReady.checks.database, "ok");
  assert.equal(localReady.checks.migrations, "ok");
});

// Les nombres des messages suivent le format des montants de l'application.
const n = (value: number) => new Intl.NumberFormat("fr-FR").format(value);
const quoteBody = (lines: unknown[], extra: Record<string, unknown> = {}) => ({
  status: "brouillon", amount: 0, clientId, date: "2026-12-15", lines, ...extra,
});

// INT-01 : un montant hors capacité est une erreur de saisie (400), jamais
// une erreur interne (500), sur les devis comme sur les factures.
test("INT-01 an amount beyond the storage capacity is refused with a clear 400", { skip: !enabled }, async () => {
  // Le cas de l'audit : un milliard d'unités à dix millions pièce.
  for (const url of ["/api/devis", "/api/factures"]) {
    const huge = await inject({ method: "POST", url, payload: quoteBody([{ label: "Prestation", quantity: 1_000_000_000, unitPrice: 10_000_000 }]) });
    assert.equal(huge.statusCode, 400, huge.body);
    assert.equal(huge.json().error, `Ligne 1, quantité : ${n(1_000_000)} au maximum.`);

    // Chaque ligne respecte ses bornes mais le total dépasse la colonne.
    const sum = await inject({ method: "POST", url, payload: quoteBody([
      { label: "A", quantity: 1, unitPrice: 10_000_000 },
      { label: "B", quantity: 1, unitPrice: 10_000_000 },
      { label: "C", quantity: 1, unitPrice: 10_000_000 },
    ]) });
    assert.equal(sum.statusCode, 400, sum.body);
    assert.match(sum.json().error, /^Le total du document dépasse le maximum accepté/);
  }
  assert.equal(await prisma.devis.count({ where: { userId } }), 0);
  assert.equal(await prisma.facture.count({ where: { userId } }), 0);

  // À la borne, le document s'enregistre : 20 000 000,00 exactement.
  const atLimit = await inject({ method: "POST", url: "/api/devis", payload: quoteBody([
    { label: "A", quantity: 1, unitPrice: 10_000_000 },
    { label: "B", quantity: 2, unitPrice: 5_000_000 },
  ]) });
  assert.equal(atLimit.statusCode, 201, atLimit.body);
  assert.equal(atLimit.json().amount, 20_000_000);

  // Une modification ne contourne pas la borne.
  const created = atLimit.json();
  const update = await inject({ method: "PUT", url: `/api/devis/${created.id}`, payload: quoteBody(
    [{ label: "A", quantity: 3, unitPrice: 10_000_000 }], { version: created.version },
  ) });
  assert.equal(update.statusCode, 400, update.body);
  assert.equal((await prisma.devis.findUniqueOrThrow({ where: { id: created.id } })).amountCts, 2_000_000_000);
  await prisma.devis.delete({ where: { id: created.id } });
});

// INT-02 : tous les champs texte ont une longueur maximale ; le refus nomme
// le champ en français.
test("INT-02 oversized client, profile and document texts are refused by name", { skip: !enabled }, async () => {
  const long = (size: number) => "x".repeat(size);
  const refused = async (options: any, message: string) => {
    const response = await inject(options);
    assert.equal(response.statusCode, 400, `${options.url} ${response.body}`);
    assert.equal(response.json().error, message);
  };

  // Le cas de l'audit : un nom de client de 500 000 caractères.
  await refused({ method: "POST", url: "/api/clients", payload: { name: long(500_000) } }, "Nom : 200 caractères au maximum.");
  await refused({ method: "POST", url: "/api/clients", payload: { name: "Client", city: long(121) } }, "Ville : 120 caractères au maximum.");
  await refused({ method: "PUT", url: `/api/clients/${clientId}`, payload: { name: "Client audit", legalForm: long(161) } }, "Forme juridique : 160 caractères au maximum.");
  assert.equal(await prisma.client.count({ where: { userId } }), 1);

  await refused({ method: "PUT", url: "/api/auth/me", payload: { legalMentions: long(5001) } }, `Mentions légales : ${n(5000)} caractères au maximum.`);
  await refused({ method: "PUT", url: "/api/settings/documents", payload: { footerText: long(501) } }, "Pied de page : 500 caractères au maximum.");
  await refused({ method: "PUT", url: "/api/settings/documents", payload: { termsAndConditions: long(20_001) } }, `Conditions générales : ${n(20_000)} caractères au maximum.`);

  const line = { label: "Prestation", quantity: 1, unitPrice: 100 };
  for (const url of ["/api/devis", "/api/factures"]) {
    await refused({ method: "POST", url, payload: quoteBody([line], { payment: long(2001) }) }, `Conditions de paiement : ${n(2000)} caractères au maximum.`);
    await refused({ method: "POST", url, payload: quoteBody([line], { subtitle: long(201) }) }, "Objet : 200 caractères au maximum.");
    await refused({ method: "POST", url, payload: quoteBody([{ ...line, label: long(201) }]) }, "Ligne 1, désignation : 200 caractères au maximum.");
    await refused({ method: "POST", url, payload: quoteBody([line], { pdfSettings: { footerText: long(501) } }) }, "Pied de page : 500 caractères au maximum.");
    // L'aperçu PDF n'accepte pas davantage que l'enregistrement.
    await refused({ method: "POST", url: `${url}/preview-pdf`, payload: { lines: [], legal: long(5001) } }, `Mentions légales : ${n(5000)} caractères au maximum.`);
    await refused({ method: "POST", url: `${url}/preview-pdf`, payload: { lines: [], client: { name: long(201) } } }, "Nom : 200 caractères au maximum.");
  }
  assert.equal(await prisma.devis.count({ where: { userId } }), 0);
  assert.equal(await prisma.facture.count({ where: { userId } }), 0);

  // Aux bornes, tout s'enregistre ; une clé inconnue des réglages du
  // document est retirée, pas enregistrée.
  const ok = await inject({ method: "POST", url: "/api/devis", payload: quoteBody([{ ...line, label: long(200) }], {
    subtitle: long(200), payment: long(2000), legal: long(5000), pdfSettings: { footerText: long(500), inconnu: long(50_000) },
  }) });
  assert.equal(ok.statusCode, 201, ok.body);
  const stored = await prisma.devis.findUniqueOrThrow({ where: { id: ok.json().id } });
  assert.deepEqual(stored.pdfSettings, { footerText: long(500) });
  await prisma.devis.delete({ where: { id: stored.id } });
});

const invoiceFor = async (client: string) => {
  const created = await inject({ method: "POST", url: "/api/factures", payload: {
    status: "brouillon", amount: 0, clientId: client, date: "15/12/2026", dueMode: "NET_30",
    lines: [{ label: "Prestation", quantity: 1, unitPrice: 500 }],
  } });
  assert.equal(created.statusCode, 201, created.body);
  return created.json();
};

// PDF-01 : un nom de client de 71 caractères bloquait l'émission avec « le
// service PDF ne répond pas ». L'émission dit maintenant quel champ corriger,
// avant tout rendu, et la facture reste un brouillon.
test("PDF-01 a client name over 70 characters blocks issuance with a message naming the field", { skip: !enabled }, async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () => { throw new Error("le service PDF ne doit pas être appelé"); });
  const longClient = await prisma.client.create({ data: {
    userId, name: "N".repeat(71), addressLine1: "Rue du Test 3", postalCode: "1200", city: "Genève", country: "CH",
  } });
  const draft = await invoiceFor(longClient.id);
  try {
    const issued = await inject({ method: "POST", url: `/api/factures/${draft.id}/issue` });
    assert.equal(issued.statusCode, 422, issued.body);
    assert.deepEqual(issued.json().issues, [
      "Le nom du client fait 71 caractères : une QR-facture en accepte 70 au plus. Raccourcis-le dans la fiche du client.",
    ]);
    assert.doesNotMatch(issued.json().error, /service PDF/);
    assert.equal(fetchMock.mock.callCount(), 0);
    const stored = await prisma.facture.findUniqueOrThrow({ where: { id: draft.id } });
    assert.equal(stored.status, "DRAFT");
    assert.equal(stored.issuedAt, null);
    assert.equal(stored.issuanceToken, null);

    // Si la bibliothèque QR refuse malgré tout une donnée, la réponse dit de
    // corriger (422), pas de réessayer (502).
    await prisma.client.update({ where: { id: longClient.id }, data: { name: "Client corrigé" } });
    fetchMock.mock.mockImplementation(async () => Response.json({ error: "payment_section_rejected", detail: "QR-facture invalide" }, { status: 422 }));
    const rejected = await inject({ method: "POST", url: `/api/factures/${draft.id}/issue` });
    assert.equal(rejected.statusCode, 422, rejected.body);
    assert.equal(rejected.json().code, "PDF_DATA_REJECTED");
    assert.match(rejected.json().error, /^La QR-facture refuse une donnée/);
    assert.equal((await prisma.facture.findUniqueOrThrow({ where: { id: draft.id } })).issuedAt, null);
  } finally {
    await prisma.facture.deleteMany({ where: { id: draft.id } });
    await prisma.client.delete({ where: { id: longClient.id } });
  }
});

// PDF-02 : le code postal et la ville partent vers le rendu dans deux champs.
test("PDF-02 a postal code with a space reaches the PDF renderer unsplit", { skip: !enabled }, async (t) => {
  const payloads: any[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) => {
    payloads.push(JSON.parse(String(options.body)));
    return new Response("%PDF-1.7 test");
  });
  const ukClient = await prisma.client.create({ data: {
    userId, name: "Acme Ltd", addressLine1: "10 Downing Street", postalCode: "SW1A 1AA", city: "London", country: "GB",
  } });
  const draft = await invoiceFor(ukClient.id);
  try {
    const issued = await inject({ method: "POST", url: `/api/factures/${draft.id}/issue` });
    assert.equal(issued.statusCode, 200, issued.body);
    assert.equal(payloads.length, 1);
    assert.deepEqual(payloads[0].paymentSection.debtor, {
      name: "Acme Ltd", street: "10 Downing Street", postalCode: "SW1A 1AA", city: "London", country: "GB",
    });
    assert.deepEqual(payloads[0].paymentSection.creditor, {
      name: "Audit SA", street: "Rue du Test 1", postalCode: "1000", city: "Lausanne", country: "CH",
    });
  } finally {
    await prisma.facture.deleteMany({ where: { id: draft.id } });
    await prisma.client.delete({ where: { id: ukClient.id } });
  }
});

// --- Lot 2 : règles métier ---

const sha256 = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
const publicTokenFor = (docId: string, idempotencyKey: string) =>
  derivePublicToken(config.publicLinkSecret, { userId, docType: "devis", docId, idempotencyKey });
const publicGet = (token: string, suffix = "") => app.inject({ method: "GET", url: `/api/public/documents/${token}${suffix}` });
const sendQuote = async (id: string, key: string) => {
  const sent = await inject({
    method: "POST", url: `/api/devis/${id}/send`, headers: { "idempotency-key": key },
    payload: { to: "client@example.test" },
  });
  assert.equal(sent.statusCode, 200, sent.body);
  assert.equal(sent.json().email.status, "sent");
  return sent.json().devis;
};

// MET-01 : après l'envoi, le client pouvait accepter un PDF à 500 pendant
// qu'OtaBill enregistrait un devis accepté à 5 000. Le devis envoyé est figé ;
// le corriger passe par une réouverture qui désactive le lien du client.
test("MET-01 a sent quote is frozen and reopening it revokes the client link", { skip: !enabled }, async (t) => {
  let renders = 0;
  t.mock.method(globalThis, "fetch", async () => new Response(`%PDF-1.7 rendu ${++renders}`));
  const line = { label: "Prestation", quantity: 1, unitPrice: 500 };
  const created = (await inject({ method: "POST", url: "/api/devis", payload: quoteBody([line]) })).json();

  const firstKey = `met01-first-${runId}`;
  const sent = await sendQuote(created.id, firstKey);
  assert.equal(sent.status, "envoyé");
  const firstToken = publicTokenFor(created.id, firstKey);
  const page = await publicGet(firstToken);
  assert.equal(page.statusCode, 200, page.body);
  assert.equal(page.json().totals.total, 500);
  assert.equal(page.json().acceptable, true);

  // Modifier le devis envoyé : refusé par la route, et par la base si un
  // autre chemin de code essayait.
  const edit = await inject({ method: "PUT", url: `/api/devis/${created.id}`, payload: quoteBody([{ ...line, unitPrice: 5000 }], { version: sent.version }) });
  assert.equal(edit.statusCode, 409, edit.body);
  assert.equal(edit.json().code, "QUOTE_SENT_LOCKED");
  await assert.rejects(prisma.devis.update({ where: { id: created.id }, data: { amountCts: 500_000 } }), /contenu inaltérable/);
  await assert.rejects(prisma.devisLine.updateMany({ where: { devisId: created.id }, data: { unitPriceCts: 500_000 } }), /lignes inaltérables/);
  await assert.rejects(prisma.devisLine.deleteMany({ where: { devisId: created.id } }), /lignes inaltérables/);

  // La page publique affiche le contenu figé à l'envoi, pas la base en
  // direct : renommer le client ne change pas ce que le destinataire voit.
  await prisma.client.update({ where: { id: clientId }, data: { name: "Client renommé" } });
  try {
    const frozen = (await publicGet(firstToken)).json();
    assert.equal(frozen.clientName, "Client audit");
    assert.equal(frozen.totals.total, 500);
  } finally {
    await prisma.client.update({ where: { id: clientId }, data: { name: "Client audit" } });
  }

  // Réouverture : même numéro, brouillon, lien du client désactivé partout.
  const reopened = await inject({ method: "POST", url: `/api/devis/${created.id}/reopen`, payload: { expectedVersion: sent.version } });
  assert.equal(reopened.statusCode, 200, reopened.body);
  assert.equal(reopened.json().status, "brouillon");
  assert.equal(reopened.json().number, created.number);
  for (const suffix of ["", "/pdf"]) {
    const gone = await publicGet(firstToken, suffix);
    assert.equal(gone.statusCode, 410, gone.body);
    assert.equal(gone.json().code, "LINK_REVOKED");
  }
  const lateAccept = await app.inject({ method: "POST", url: `/api/public/documents/${firstToken}/accept`, payload: { signerName: "Camille Client", accept: true } });
  assert.equal(lateAccept.statusCode, 410, lateAccept.body);

  // Correction puis nouvel envoi : nouveau lien, nouveau PDF, même montant
  // sur la page, dans le PDF, dans la preuve et dans OtaBill.
  const fixed = await inject({ method: "PUT", url: `/api/devis/${created.id}`, payload: quoteBody([{ ...line, unitPrice: 5000 }], { version: reopened.json().version }) });
  assert.equal(fixed.statusCode, 200, fixed.body);
  const secondKey = `met01-second-${runId}`;
  await sendQuote(created.id, secondKey);
  const secondToken = publicTokenFor(created.id, secondKey);
  assert.equal((await publicGet(firstToken)).statusCode, 410);
  assert.equal((await publicGet(secondToken)).json().totals.total, 5000);
  const pdf = await publicGet(secondToken, "/pdf");
  assert.equal(pdf.statusCode, 200);
  const accepted = await app.inject({ method: "POST", url: `/api/public/documents/${secondToken}/accept`, payload: { signerName: "Camille Client", accept: true } });
  assert.equal(accepted.statusCode, 200, accepted.body);
  const stored = await prisma.devis.findUniqueOrThrow({ where: { id: created.id }, include: { acceptance: true } });
  assert.equal(stored.status, "ACCEPTED");
  assert.equal(stored.amountCts, 500_000);
  assert.equal(stored.acceptance?.sha256, sha256(pdf.rawPayload));
  assert.equal((await publicGet(secondToken)).json().totals.total, 5000);

  // Un devis accepté ne se rouvre pas.
  const reopenAccepted = await inject({ method: "POST", url: `/api/devis/${created.id}/reopen`, payload: {} });
  assert.equal(reopenAccepted.statusCode, 409, reopenAccepted.body);
});

// MET-05 et INT-03 : supprimer un devis accepté effaçait la preuve
// d'acceptation et cassait le lien du client.
test("MET-05 a sent or accepted quote cannot be deleted, by the API or in the database", { skip: !enabled }, async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("%PDF-1.7 test"));
  const line = { label: "Prestation", quantity: 1, unitPrice: 500 };
  const create = async () => (await inject({ method: "POST", url: "/api/devis", payload: quoteBody([line]) })).json();

  // Envoyé : suppression refusée, seule et en lot. Rouvert, il redevient un
  // brouillon que l'on peut supprimer.
  const sentQuote = await create();
  const sentKey = `met05-sent-${runId}`;
  await sendQuote(sentQuote.id, sentKey);
  const refusedSent = await inject({ method: "DELETE", url: `/api/devis/${sentQuote.id}` });
  assert.equal(refusedSent.statusCode, 409, refusedSent.body);
  assert.equal(refusedSent.json().code, "QUOTE_SENT_LOCKED");
  const bulkSent = await inject({ method: "POST", url: "/api/devis/bulk/delete", payload: { ids: [sentQuote.id] } });
  assert.deepEqual(bulkSent.json(), { deleted: 0, skipped: [sentQuote.number] });
  assert.equal((await publicGet(publicTokenFor(sentQuote.id, sentKey))).statusCode, 200);

  // Accepté par le client : la preuve reste, quoi qu'on tente.
  const acceptedQuote = await create();
  const acceptedKey = `met05-accepted-${runId}`;
  await sendQuote(acceptedQuote.id, acceptedKey);
  const token = publicTokenFor(acceptedQuote.id, acceptedKey);
  const accepted = await app.inject({ method: "POST", url: `/api/public/documents/${token}/accept`, payload: { signerName: "Camille Client", accept: true } });
  assert.equal(accepted.statusCode, 200, accepted.body);
  const refusedAccepted = await inject({ method: "DELETE", url: `/api/devis/${acceptedQuote.id}` });
  assert.equal(refusedAccepted.statusCode, 409, refusedAccepted.body);
  assert.equal(refusedAccepted.json().code, "QUOTE_ACCEPTED");
  const bulkAccepted = await inject({ method: "POST", url: "/api/devis/bulk/delete", payload: { ids: [acceptedQuote.id] } });
  assert.deepEqual(bulkAccepted.json(), { deleted: 0, skipped: [acceptedQuote.number] });
  await assert.rejects(prisma.devis.delete({ where: { id: acceptedQuote.id } }));
  assert.ok(await prisma.devisAcceptance.findUnique({ where: { devisId: acceptedQuote.id } }));
  assert.equal((await publicGet(token)).statusCode, 200);

  const reopened = await inject({ method: "POST", url: `/api/devis/${sentQuote.id}/reopen`, payload: {} });
  assert.equal(reopened.statusCode, 200, reopened.body);
  assert.equal((await inject({ method: "DELETE", url: `/api/devis/${sentQuote.id}` })).statusCode, 204);

  // Un devis annulé se supprime encore, ses lignes partent avec lui.
  const cancelled = await create();
  const cancel = await inject({ method: "PATCH", url: "/api/devis/bulk/status", payload: { ids: [cancelled.id], status: "annulé" } });
  assert.equal(cancel.statusCode, 200, cancel.body);
  assert.equal((await inject({ method: "DELETE", url: `/api/devis/${cancelled.id}` })).statusCode, 204);
  assert.equal(await prisma.devisLine.count({ where: { devisId: cancelled.id } }), 0);
});

// --- Lot 2 : dates, échéances et validité ---

const DAY_MS = 86_400_000;
const pdfPayloads = (t: any) => {
  const payloads: any[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) => {
    payloads.push(JSON.parse(String(options.body)));
    return new Response("%PDF-1.7 test");
  });
  return payloads;
};
const draftInvoice = async (extra: Record<string, unknown>) => {
  const created = await inject({ method: "POST", url: "/api/factures", payload: {
    status: "brouillon", amount: 0, clientId, date: "01/01/2020",
    lines: [{ label: "Prestation", quantity: 1, unitPrice: 500 }], ...extra,
  } });
  assert.equal(created.statusCode, 201, created.body);
  return created.json();
};

// MET-02, MET-11 et FE-06 : un brouillon du 25 novembre émis aujourd'hui
// partait daté du 25 novembre, avec un délai « 30 jours » de 10 jours réels.
// La date vient du serveur, l'émission la fixe et recalcule l'échéance, et
// le PDF reçoit toutes ses dates dans une seule écriture.
test("MET-02 an old draft issued today is dated today, with its full payment delay", { skip: !enabled }, async (t) => {
  const payloads = pdfPayloads(t);
  // La date envoyée par le navigateur (01/01/2020) est ignorée.
  const draft = await draftInvoice({ dueMode: "NET_30" });
  assert.equal(draft.date, formatDocumentDate(new Date()));

  // Le cas de l'audit : brouillon du 25 novembre, échéance au 25 décembre.
  await prisma.facture.update({ where: { id: draft.id }, data: {
    date: "25 nov. 2026", issueDate: new Date("2026-11-25T09:00:00.000Z"), dueDate: new Date("2026-12-25T09:00:00.000Z"),
  } });
  const before = Date.now();
  const issued = await inject({ method: "POST", url: `/api/factures/${draft.id}/issue` });
  assert.equal(issued.statusCode, 200, issued.body);

  const stored = await prisma.facture.findUniqueOrThrow({ where: { id: draft.id } });
  assert.ok(stored.issuedAt && stored.issuedAt.getTime() >= before - 1000);
  const issueDay = businessDay(stored.issuedAt);
  assert.equal(stored.date, formatDocumentDate(stored.issuedAt));
  assert.equal(businessDay(stored.issueDate!), issueDay);
  assert.deepEqual(stored.dueDate, endOfBusinessDay(addDays(issueDay, 30)));
  // La photographie légale et l'API portent les mêmes dates.
  const snapshot = stored.snapshot as { date: string; dueDate: string };
  assert.equal(snapshot.date, stored.date);
  assert.equal(snapshot.dueDate, stored.dueDate!.toISOString());
  assert.equal(issued.json().date, stored.date);

  // MET-11 : le PDF reçoit la date et l'échéance en jours ISO, donc les
  // imprime dans le même format (avant : « 25 nov. 2026 » et « 25/12/2026 »).
  assert.equal(payloads.length, 1);
  assert.equal(payloads[0].document.date, issueDay);
  assert.equal(payloads[0].document.dueDate, addDays(issueDay, 30));

  // Un avoir suit la même écriture de date que les factures.
  const credit = await inject({ method: "POST", url: `/api/factures/${draft.id}/avoir`, headers: { "idempotency-key": `met11-${runId}` }, payload: {} });
  assert.equal(credit.statusCode, 201, credit.body);
  assert.equal(credit.json().avoir.date, formatDocumentDate(new Date()));
  assert.match(payloads[1].document.date, /^\d{4}-\d{2}-\d{2}$/);

  // Échéance personnalisée déjà passée : l'émission est refusée avant tout
  // rendu, la facture reste un brouillon.
  const custom = await draftInvoice({ dueMode: "CUSTOM", dueDate: "2026-12-01" });
  const refused = await inject({ method: "POST", url: `/api/factures/${custom.id}/issue` });
  assert.equal(refused.statusCode, 422, refused.body);
  assert.equal(refused.json().error, `L'échéance (01.12.2026) est antérieure à la date de la facture (${formatDay(businessDay(new Date()))}). Corrige l'échéance avant d'émettre.`);
  assert.equal(payloads.length, 2);
  const kept = await prisma.facture.findUniqueOrThrow({ where: { id: custom.id } });
  assert.equal(kept.status, "DRAFT");
  assert.equal(kept.issuanceToken, null);
  await prisma.facture.delete({ where: { id: custom.id } });
});

// MET-06 : une facture « à réception » n'avait pas de date d'échéance. Elle
// n'était jamais en retard et jamais relancée.
test("MET-06 an invoice due on receipt becomes overdue the next day and can be reminded", { skip: !enabled }, async (t) => {
  const payloads = pdfPayloads(t);
  const draft = await draftInvoice({ dueMode: "RECEPTION" });
  const issued = await inject({ method: "POST", url: `/api/factures/${draft.id}/issue` });
  assert.equal(issued.statusCode, 200, issued.body);
  const stored = await prisma.facture.findUniqueOrThrow({ where: { id: draft.id } });
  const issueDay = businessDay(stored.issuedAt!);
  assert.deepEqual(stored.dueDate, endOfBusinessDay(issueDay));
  assert.equal(stored.due, "À réception");
  // Le client lit toujours « À réception », pas une date.
  assert.equal(payloads[0].document.due, "À réception");
  assert.equal(payloads[0].document.dueDate, null);

  // Le jour même : pas en retard. Le lendemain : en retard. Trois jours
  // après : première relance.
  const lateOn = (now: Date) => prisma.facture.count({ where: { id: draft.id, ...overdueInvoiceWhere(now) } });
  assert.equal(await lateOn(stored.issuedAt!), 0);
  assert.equal(await lateOn(endOfBusinessDay(issueDay)), 0);
  assert.equal(await lateOn(new Date(endOfBusinessDay(issueDay).getTime() + 1)), 1);
  const reminder = evaluateReminder({ status: "SENT", dueDate: stored.dueDate, now: new Date(stored.issuedAt!.getTime() + 3 * DAY_MS), sentStages: [] });
  assert.equal(reminder.eligible, true);
  assert.equal(reminder.eligible && reminder.stage, 1);
});

// MET-07 : un devis « à réception » créé lundi et envoyé mercredi arrivait
// déjà expiré. La validité part du jour de l'envoi, et la page publique, le
// PDF, les listes et le tableau de bord donnent la même date.
test("MET-07 a quote is dated on the day it is sent and every screen gives the same validity", { skip: !enabled }, async (t) => {
  const payloads = pdfPayloads(t);
  const line = { label: "Prestation", quantity: 1, unitPrice: 500 };
  const today = businessDay(new Date());
  const twoDaysAgo = addDays(today, -2);

  // Le cas de l'audit : « à réception », créé il y a deux jours.
  const created = (await inject({ method: "POST", url: "/api/devis", payload: quoteBody([line], { date: twoDaysAgo, validityMode: "RECEPTION" }) })).json();
  assert.equal(created.date, twoDaysAgo);
  assert.equal(created.validUntil, addDays(twoDaysAgo, 1));
  const key = `met07-reception-${runId}`;
  const sent = await sendQuote(created.id, key);
  assert.equal(sent.date, today);
  assert.equal(sent.validUntil, addDays(today, 1));
  assert.equal(payloads[0].document.date, today);
  assert.equal(payloads[0].document.validityDays, 0);
  const page = (await publicGet(publicTokenFor(created.id, key))).json();
  assert.equal(page.expired, false);
  assert.equal(page.acceptable, true);
  assert.equal(page.validityDate, endOfBusinessDay(addDays(today, 1)).toISOString());

  // Une semaine : même date dans le PDF, la page, la liste et le tableau de bord.
  const week = (await inject({ method: "POST", url: "/api/devis", payload: quoteBody([line], { date: addDays(today, -10), validityMode: "ONE_WEEK" }) })).json();
  const weekKey = `met07-week-${runId}`;
  await sendQuote(week.id, weekKey);
  const lastDay = addDays(today, 7);
  assert.equal(payloads[1].document.validityDate, lastDay);
  assert.equal((await publicGet(publicTokenFor(week.id, weekKey))).json().validityDate, endOfBusinessDay(lastDay).toISOString());
  const listed = (await inject({ method: "GET", url: `/api/devis/${week.id}` })).json();
  assert.equal(listed.validUntil, lastDay);
  const summary = (await inject({ method: "GET", url: "/api/dashboard/summary" })).json();
  const row = summary.todo.expiring.find((entry: { id: string }) => entry.id === week.id);
  assert.equal(row?.expiresAt, endOfBusinessDay(lastDay).toISOString());
  assert.equal(row?.daysLeft, 7);

  // Une date choisie dans le futur est conservée.
  const future = (await inject({ method: "POST", url: "/api/devis", payload: quoteBody([line], { date: addDays(today, 3) }) })).json();
  assert.equal((await sendQuote(future.id, `met07-future-${runId}`)).date, addDays(today, 3));

  // Validité personnalisée déjà dépassée : l'envoi est refusé, rien ne part.
  const stale = (await inject({ method: "POST", url: "/api/devis", payload: quoteBody([line], {
    date: addDays(today, -10), validityMode: "CUSTOM", validityDate: addDays(today, -5),
  }) })).json();
  const refused = await inject({ method: "POST", url: `/api/devis/${stale.id}/send`, headers: { "idempotency-key": `met07-stale-${runId}` }, payload: { to: "client@example.test" } });
  assert.equal(refused.statusCode, 400, refused.body);
  assert.equal(refused.json().error, `La validité du devis (${formatDay(addDays(today, -5))}) est déjà dépassée. Corrige-la avant de l'envoyer.`);
  assert.equal((await prisma.devis.findUniqueOrThrow({ where: { id: stale.id } })).status, "DRAFT");
  assert.equal(payloads.length, 3);
});

// MET-15 : l'année d'un numéro était celle du temps universel.
test("MET-15 a document created on 1 January at 00:30 Swiss time takes the new year", { skip: !enabled }, async () => {
  const number = await prisma.$transaction((tx) => reserveDocumentNumber(tx as any, userId, "D", new Date("2030-12-31T23:30:00.000Z")));
  assert.match(number, /^D-2031-/);
  const sameYear = await prisma.$transaction((tx) => reserveDocumentNumber(tx as any, userId, "D", new Date("2030-12-31T22:30:00.000Z")));
  assert.match(sameYear, /^D-2030-/);
});

// MET-03 : le numéro d'une facture était réservé dès le brouillon. Deux
// brouillons recevaient 0001 et 0002 ; le premier supprimé, le 0001 n'existait
// jamais. Le numéro est maintenant attribué à l'émission, dans la transaction
// qui fige la facture : la suite n'a pas de trou et suit l'ordre d'émission.
test("MET-03 invoice numbers are given at issuance, in issue order, with no gap", { skip: !enabled }, async (t) => {
  // Compte neuf : la suite des numéros part de 0001.
  const session = randomBytes(32).toString("base64url");
  const tenant = await prisma.user.create({ data: {
    email: `met03-${runId}@example.test`, passwordHash: "unused", emailVerified: true,
    name: "Numéros", initials: "NU", company: "Numéros SA", address: "Rue du Test 1", postalCode: "1000",
    city: "Lausanne", country: "CH", countryCode: "CH", vatRegime: "FRANCHISE", defaultCurrency: "CHF",
    iban: "CH9300762011623852957",
  } });
  t.after(() => deleteIntegrationTenants(prisma, [tenant.id]));
  const customer = await prisma.client.create({ data: { userId: tenant.id, name: "Client numéros", addressLine1: "Rue du Test 2", postalCode: "1200", city: "Genève", country: "CH" } });
  await prisma.session.create({ data: { userId: tenant.id, tokenHash: hashSessionToken(session), expiresAt: new Date(Date.now() + 3_600_000) } });
  const call = (options: any) => app.inject({ ...options, headers: { cookie: `otabill_session=${session}`, ...options.headers } });
  const draft = async () => {
    const created = await call({ method: "POST", url: "/api/factures", payload: {
      status: "brouillon", amount: 0, clientId: customer.id, dueMode: "NET_30",
      lines: [{ label: "Prestation", quantity: 1, unitPrice: 500 }],
    } });
    assert.equal(created.statusCode, 201, created.body);
    return created.json();
  };
  const issue = (id: string) => call({ method: "POST", url: `/api/factures/${id}/issue` });
  const year = businessYear(new Date());
  const numbered = (value: number) => `F-${year}-${String(value).padStart(4, "0")}`;

  let pdfOutage = false;
  const payloads: any[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) => {
    if (pdfOutage) return new Response("panne", { status: 500 });
    payloads.push(JSON.parse(String(options.body)));
    return new Response("%PDF-1.7 test");
  });

  // Le parcours de l'audit : deux brouillons, le premier supprimé, un troisième.
  const first = await draft();
  const second = await draft();
  assert.equal(first.number, null);
  assert.equal(second.number, null);
  assert.equal(await prisma.documentCounter.count({ where: { userId: tenant.id, documentType: "F" } }), 0);
  assert.equal((await call({ method: "DELETE", url: `/api/factures/${first.id}` })).statusCode, 204);
  const third = await draft();
  assert.equal(third.number, null);

  // Le PDF de travail d'un brouillon dit « Brouillon » à la place du numéro.
  const working = await call({ method: "GET", url: `/api/factures/${third.id}/pdf` });
  assert.equal(working.statusCode, 200, working.body);
  assert.equal(payloads.at(-1).document.number, "Brouillon");
  assert.match(String(working.headers["content-disposition"]), /Facture brouillon\.pdf/);

  // La base elle-même refuse un numéro sur un brouillon.
  await assert.rejects(prisma.facture.update({ where: { id: third.id }, data: { number: numbered(99) } }));

  // Le numéro suit l'ordre d'émission, pas l'ordre de création, et le
  // brouillon supprimé n'a rien consommé.
  const issuedThird = await issue(third.id);
  assert.equal(issuedThird.statusCode, 200, issuedThird.body);
  assert.equal(issuedThird.json().number, numbered(1));
  // Le PDF figé et la photographie légale portent ce même numéro.
  assert.equal(payloads.at(-1).document.number, numbered(1));
  const storedThird = await prisma.facture.findUniqueOrThrow({ where: { id: third.id } });
  assert.equal((storedThird.snapshot as { number: string }).number, numbered(1));
  const issuedSecond = await issue(second.id);
  assert.equal(issuedSecond.json().number, numbered(2));
  // Rejouer l'émission ne change pas le numéro et n'en consomme pas.
  assert.equal((await issue(second.id)).json().number, numbered(2));

  // Une émission qui échoue ne consomme pas de numéro : panne du service PDF,
  // puis facture non conforme (client sans adresse).
  const unlucky = await draft();
  pdfOutage = true;
  assert.equal((await issue(unlucky.id)).statusCode, 502);
  pdfOutage = false;
  const incomplete = await prisma.client.create({ data: { userId: tenant.id, name: "Client sans adresse" } });
  const invalid = await call({ method: "POST", url: "/api/factures", payload: {
    status: "brouillon", amount: 0, clientId: incomplete.id, lines: [{ label: "Prestation", quantity: 1, unitPrice: 100 }],
  } });
  assert.equal((await issue(invalid.json().id)).statusCode, 422);
  const counter = await prisma.documentCounter.findUniqueOrThrow({ where: { userId_documentType_year: { userId: tenant.id, documentType: "F", year } } });
  assert.equal(counter.lastValue, 2);
  for (const id of [unlucky.id, invalid.json().id]) {
    const kept = await prisma.facture.findUniqueOrThrow({ where: { id } });
    assert.equal(kept.number, null);
    assert.equal(kept.status, "DRAFT");
  }
  assert.equal((await issue(unlucky.id)).json().number, numbered(3));

  // Huit émissions simultanées : huit numéros qui se suivent, aucun doublon.
  const batch = await Promise.all(Array.from({ length: 8 }, () => draft()));
  const issuedBatch = await Promise.all(batch.map((doc) => issue(doc.id)));
  assert.deepEqual(issuedBatch.map((response) => response.statusCode), Array(8).fill(200));
  assert.deepEqual(
    issuedBatch.map((response) => response.json().number).sort(),
    Array.from({ length: 8 }, (_, index) => numbered(4 + index)),
  );

  // Deux processus (ici deux transactions hors file d'attente) qui visent le
  // même numéro : un seul l'obtient, l'autre recommence avec le suivant.
  const [raceA, raceB] = [await draft(), await draft()];
  let renders = 0;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const slow = issueFactureIfNeeded(prisma, tenant.id, raceA.id, async () => {
    renders += 1;
    if (renders === 1) await gate; // le premier rendu attend que l'autre processus émette
    return Buffer.from("%PDF-race");
  });
  while (renders === 0) await new Promise((resolve) => setTimeout(resolve, 5));
  // L'« autre processus » : même numéro prévu, il passe en premier.
  const fast = await prisma.$transaction(async (tx) => {
    const number = await reserveDocumentNumber(tx as any, tenant.id, "F");
    return tx.facture.update({ where: { id: raceB.id }, data: { number, status: "ISSUED", issuedAt: new Date() } });
  });
  assert.equal(fast.number, numbered(12));
  release();
  const retried = await slow;
  assert.equal(retried.number, numbered(13));
  assert.equal(renders, 2, "le PDF a été rendu une seconde fois avec le numéro suivant");
  assert.equal((retried.snapshot as { number: string }).number, numbered(13));

  // Un avoir reçoit lui aussi son numéro (A-…) à l'émission ; la suite des
  // factures n'en est pas affectée.
  const credit = await call({ method: "POST", url: `/api/factures/${third.id}/avoir`, headers: { "idempotency-key": `met03-${runId}` }, payload: {} });
  assert.equal(credit.statusCode, 201, credit.body);
  assert.equal(credit.json().avoir.number, `A-${year}-0001`);

  // Bilan : treize factures émises, numérotées de 1 à 13 sans trou, dans
  // l'ordre de leur émission ; aucun brouillon ne porte de numéro.
  const issued = await prisma.facture.findMany({
    where: { userId: tenant.id, kind: "INVOICE", issuedAt: { not: null } }, orderBy: { number: "asc" }, select: { number: true, issuedAt: true },
  });
  assert.deepEqual(issued.map((row) => row.number), Array.from({ length: 13 }, (_, index) => numbered(1 + index)));
  for (let index = 1; index < issued.length; index += 1) {
    assert.ok(issued[index].issuedAt! >= issued[index - 1].issuedAt!, `${issued[index].number} émise avant ${issued[index - 1].number}`);
  }
  assert.equal(await prisma.facture.count({ where: { userId: tenant.id, issuedAt: null, number: { not: null } } }), 0);
});

// MET-04 : un compte neuf (pays : Suisse) naissait avec l'euro pour devise.
// Son premier document partait en EUR, QR-facture comprise. La devise vient
// maintenant du pays du compte, l'utilisateur la confirme une fois, et un
// brouillon parti dans la mauvaise devise peut en changer.
test("MET-04 a Swiss account invoices in CHF, confirms its currency once and can fix a draft", { skip: !enabled }, async (t) => {
  const created: string[] = [];
  t.after(() => deleteIntegrationTenants(prisma, created));
  const account = async (data: Record<string, unknown> = {}) => {
    const session = randomBytes(32).toString("base64url");
    const user = await prisma.user.create({ data: {
      email: `met04-${randomUUID()}@example.test`, passwordHash: "unused", emailVerified: true, name: "Devise", initials: "DE", ...data,
    } });
    created.push(user.id);
    await prisma.session.create({ data: { userId: user.id, tokenHash: hashSessionToken(session), expiresAt: new Date(Date.now() + 3_600_000) } });
    const customer = await prisma.client.create({ data: { userId: user.id, name: "Client devise" } });
    const call = (options: any) => app.inject({ ...options, headers: { cookie: `otabill_session=${session}`, ...options.headers } });
    const draft = async (extra: Record<string, unknown> = {}) => {
      const response = await call({ method: "POST", url: "/api/factures", payload: {
        status: "brouillon", amount: 0, clientId: customer.id, lines: [{ label: "Prestation", quantity: 1, unitPrice: 500 }], ...extra,
      } });
      assert.equal(response.statusCode, 201, response.body);
      return response.json();
    };
    return { user, customer, call, draft };
  };

  // Compte neuf, créé sans rien préciser : la Suisse, donc le franc.
  const fresh = await account();
  const me = (await fresh.call({ method: "GET", url: "/api/auth/me" })).json();
  assert.equal(me.countryCode, "CH");
  assert.equal(me.defaultCurrency, "CHF");
  assert.equal(me.countryCurrency, "CHF");
  assert.equal(me.currencyConfirmed, false, "la devise reste à confirmer à la première connexion");
  assert.equal((await fresh.draft()).currency, "CHF");
  const quote = await fresh.call({ method: "POST", url: "/api/devis", payload: {
    status: "brouillon", amount: 0, clientId: fresh.customer.id, lines: [{ label: "Prestation", quantity: 1, unitPrice: 500 }],
  } });
  assert.equal(quote.json().currency, "CHF");

  // L'utilisateur confirme, même sans rien changer : la question ne revient pas.
  const confirmed = await fresh.call({ method: "PUT", url: "/api/auth/me", payload: { defaultCurrency: "CHF", confirmCurrency: true } });
  assert.equal(confirmed.statusCode, 200, confirmed.body);
  assert.equal(confirmed.json().currencyConfirmed, true);
  assert.equal(confirmed.json().defaultCurrency, "CHF");

  // Le compte de l'audit : suisse, resté en euros sans l'avoir choisi. Rien
  // n'est changé d'office, la question lui est posée.
  const legacy = await account({ defaultCurrency: "EUR" });
  const legacyMe = (await legacy.call({ method: "GET", url: "/api/auth/me" })).json();
  assert.equal(legacyMe.defaultCurrency, "EUR");
  assert.equal(legacyMe.countryCurrency, "CHF");
  assert.equal(legacyMe.currencyConfirmed, false);
  const euroDraft = await legacy.draft();
  assert.equal(euroDraft.currency, "EUR");

  // Enregistrer ses réglages sans toucher à la devise ne vaut pas confirmation.
  const untouched = await legacy.call({ method: "PUT", url: "/api/auth/me", payload: { company: "Atelier", defaultCurrency: "EUR" } });
  assert.equal(untouched.json().currencyConfirmed, false);
  // Choisir une autre devise, si.
  const switched = await legacy.call({ method: "PUT", url: "/api/auth/me", payload: { defaultCurrency: "CHF" } });
  assert.equal(switched.json().defaultCurrency, "CHF");
  assert.equal(switched.json().currencyConfirmed, true);
  assert.equal((await legacy.draft()).currency, "CHF");

  // Le brouillon créé avant reste en euros tant qu'on ne le change pas…
  const body = { status: "brouillon", amount: 0, clientId: legacy.customer.id, lines: [{ label: "Prestation", quantity: 1, unitPrice: 500 }] };
  const saved = await legacy.call({ method: "PUT", url: `/api/factures/${euroDraft.id}`, payload: { ...body, version: euroDraft.version } });
  assert.equal(saved.statusCode, 200, saved.body);
  assert.equal(saved.json().currency, "EUR");
  // … et passe en francs quand l'utilisateur le demande, montant inchangé.
  const fixed = await legacy.call({ method: "PUT", url: `/api/factures/${euroDraft.id}`, payload: { ...body, version: saved.json().version, currency: "CHF" } });
  assert.equal(fixed.statusCode, 200, fixed.body);
  assert.equal(fixed.json().currency, "CHF");
  assert.equal(fixed.json().amount, 500);
  // Idem pour un devis en brouillon.
  const euroQuote = await legacy.call({ method: "POST", url: "/api/devis", payload: { ...body, currency: "EUR" } });
  assert.equal(euroQuote.json().currency, "EUR");
  const fixedQuote = await legacy.call({ method: "PUT", url: `/api/devis/${euroQuote.json().id}`, payload: { ...body, version: euroQuote.json().version, currency: "CHF" } });
  assert.equal(fixedQuote.statusCode, 200, fixedQuote.body);
  assert.equal(fixedQuote.json().currency, "CHF");

  // Une facture créée depuis un devis garde la devise du devis (celle du
  // contrat), quoi qu'envoie le navigateur.
  const contract = await prisma.devis.create({ data: {
    userId: legacy.user.id, clientId: legacy.customer.id, number: `D-MET04-${runId.slice(0, 8)}`, status: "DRAFT", amountCts: 50000, currency: "EUR",
    lines: { create: [{ label: "Prestation", quantityMilli: 1000, unitPriceCts: 50000 }] },
  } });
  await prisma.devis.update({ where: { id: contract.id }, data: { status: "ACCEPTED" } });
  const fromQuote = await legacy.draft({ devisId: contract.id, currency: "CHF" });
  assert.equal(fromQuote.currency, "EUR");
  const kept = await legacy.call({ method: "PUT", url: `/api/factures/${fromQuote.id}`, payload: { ...body, devisId: contract.id, version: fromQuote.version, currency: "CHF" } });
  assert.equal(kept.statusCode, 200, kept.body);
  assert.equal(kept.json().currency, "EUR");

  // Une facture émise ne change plus de devise : son contenu est figé.
  t.mock.method(globalThis, "fetch", async () => new Response("%PDF-1.7 test"));
  await prisma.user.update({ where: { id: legacy.user.id }, data: { company: "Atelier SA", address: "Rue du Test 1", postalCode: "1000", city: "Lausanne", country: "CH", iban: "CH9300762011623852957" } });
  await prisma.client.update({ where: { id: legacy.customer.id }, data: { addressLine1: "Rue du Test 2", postalCode: "1200", city: "Genève", country: "CH" } });
  const issued = await legacy.call({ method: "POST", url: `/api/factures/${euroDraft.id}/issue` });
  assert.equal(issued.statusCode, 200, issued.body);
  const refused = await legacy.call({ method: "PUT", url: `/api/factures/${euroDraft.id}`, payload: { ...body, version: issued.json().version, currency: "EUR" } });
  assert.equal(refused.statusCode, 409);

  // Un compte sans devise enregistrée suit son pays : l'euro en France.
  const french = await account({ countryCode: "FR", defaultCurrency: null });
  const frenchMe = (await french.call({ method: "GET", url: "/api/auth/me" })).json();
  assert.equal(frenchMe.defaultCurrency, "EUR");
  assert.equal(frenchMe.countryCurrency, "EUR");
  assert.equal((await french.draft()).currency, "EUR");
});

// MET-08 : l'acceptation d'un devis en ligne ne prévenait personne. Le
// prestataire reçoit maintenant un e-mail, le client une confirmation avec le
// PDF accepté, et l'historique du devis en garde la trace. Un fournisseur
// d'e-mails en panne ne fait jamais échouer l'acceptation.
test("MET-08 accepting a quote online notifies the owner and confirms to the client with the accepted PDF", { skip: !enabled }, async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("%PDF-1.7 devis accepté"));
  const sentMails: Mail[] = [];
  let providerDown = false;
  const mailer = {
    provider: "test",
    send: async (mail: Mail) => {
      if (providerDown) throw new MailerError("Resend a répondu 503");
      sentMails.push(mail);
      return { id: `met08-${sentMails.length}-${runId}` };
    },
  };
  const publicApp = Fastify({ logger: false });
  publicApp.decorate("prisma", prisma);
  await publicApp.register(makePublicRoutes(undefined, mailer), { prefix: "/api/public" });
  await publicApp.ready();
  t.after(() => publicApp.close());
  const accept = (linkToken: string, signerName = "Claire Dubois") =>
    publicApp.inject({ method: "POST", url: `/api/public/documents/${linkToken}/accept`, payload: { signerName, accept: true } });
  // Les envois partent sans faire attendre le client : on attend leur trace.
  const until = async (ready: () => Promise<boolean> | boolean) => {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (await ready()) return;
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
    assert.fail("les e-mails d'acceptation ne sont pas partis");
  };
  const timeline = async (id: string) => (await inject({ method: "GET", url: `/api/devis/${id}/timeline` })).json() as Array<{ type: string; label: string }>;

  const quote = (await inject({ method: "POST", url: "/api/devis", payload: quoteBody([{ label: "Atelier", quantity: 1, unitPrice: 500 }]) })).json();
  const key = `met08-send-${runId}`;
  await sendQuote(quote.id, key);
  const linkToken = publicTokenFor(quote.id, key);
  const pdf = await publicGet(linkToken, "/pdf");

  const accepted = await accept(linkToken);
  assert.equal(accepted.statusCode, 200, accepted.body);
  await until(() => sentMails.length >= 2);

  const account = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const owner = sentMails.find((mail) => mail.to === account.email);
  assert.ok(owner, "le prestataire est prévenu à l'adresse de son compte");
  assert.equal(owner.subject, `Devis ${quote.number} accepté par Claire Dubois`);
  assert.match(owner.text, /Client : Client audit/);
  assert.match(owner.text, new RegExp(`/devis/${quote.id}$`));

  // Le client reçoit la confirmation là où il a reçu le lien, avec le PDF
  // exact qu'il a accepté (celui de la preuve d'acceptation).
  const confirmation = sentMails.find((mail) => mail.to === "client@example.test");
  assert.ok(confirmation, "le client reçoit sa confirmation");
  assert.match(confirmation.subject, new RegExp(`^Confirmation de votre accord : devis ${quote.number}`));
  assert.match(String(confirmation.from), /Audit SA/);
  assert.equal(confirmation.attachments?.length, 1);
  assert.equal(confirmation.attachments?.[0].filename, `Devis ${quote.number}.pdf`);
  const proof = await prisma.devisAcceptance.findUniqueOrThrow({ where: { devisId: quote.id } });
  assert.equal(sha256(confirmation.attachments![0].content), proof.sha256);
  assert.equal(sha256(confirmation.attachments![0].content), sha256(pdf.rawPayload));

  await until(async () => (await timeline(quote.id)).some((event) => event.type === "CONFIRMATION_SENT"));
  const labels = (await timeline(quote.id)).map((event) => event.label);
  assert.ok(labels.includes("Devis accepté par Claire Dubois"), labels.join(" | "));
  assert.ok(labels.includes("Confirmation de l'accord envoyée à client@example.test"), labels.join(" | "));

  // Un second clic (ou un rechargement) ne renvoie rien.
  const replay = await accept(linkToken);
  assert.equal(replay.statusCode, 200);
  assert.equal(replay.json().alreadyAccepted, true);
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.equal(sentMails.length, 2);

  // Fournisseur d'e-mails en panne : l'acceptation aboutit quand même, et
  // l'historique dit que la confirmation n'est pas partie.
  const second = (await inject({ method: "POST", url: "/api/devis", payload: quoteBody([{ label: "Suivi", quantity: 1, unitPrice: 300 }]) })).json();
  const secondKey = `met08-down-${runId}`;
  await sendQuote(second.id, secondKey);
  providerDown = true;
  const acceptedDown = await accept(publicTokenFor(second.id, secondKey), "Paul Martin");
  assert.equal(acceptedDown.statusCode, 200, acceptedDown.body);
  assert.equal((await prisma.devis.findUniqueOrThrow({ where: { id: second.id } })).status, "ACCEPTED");
  await until(async () => (await timeline(second.id)).some((event) => event.type === "FAILED"));
  const downLabels = (await timeline(second.id)).map((event) => event.label);
  assert.ok(downLabels.includes("La confirmation de l'accord n'a pas pu être envoyée au client"), downLabels.join(" | "));
  assert.equal(sentMails.length, 2);
});

// MAIL-01 : un e-mail rejeté n'apparaissait que dans l'historique du document.
// Le document restait « envoyé » dans les listes et sur l'accueil alors que le
// client n'avait rien reçu. Le rejet remonte maintenant partout, et un renvoi
// réussi l'efface.
test("MAIL-01 a bounced e-mail marks the document as not delivered in lists and on the dashboard until it is sent again", { skip: !enabled }, async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("%PDF-1.7 mail01"));
  const hooks = Fastify({ logger: false });
  hooks.decorate("prisma", prisma);
  await hooks.register(makeWebhookRoutes({ postmarkToken: "mail01-token" }), { prefix: "/api/webhooks" });
  await hooks.ready();
  t.after(() => hooks.close());
  // Le fournisseur de test ne reçoit pas de webhooks : l'e-mail est rattaché
  // à Postmark comme en production, puis Postmark annonce le rejet.
  const bounce = async (docKey: "devisId" | "factureId", docId: string) => {
    const message = await prisma.emailMessage.findFirstOrThrow({ where: { [docKey]: docId, status: "sent" }, orderBy: { createdAt: "desc" } });
    const providerId = message.provider === "postmark" && message.providerId ? message.providerId : `pm-${message.id}`;
    await prisma.emailMessage.update({ where: { id: message.id }, data: { provider: "postmark", providerId } });
    const res = await hooks.inject({
      method: "POST", url: "/api/webhooks/email/postmark", headers: { authorization: "Bearer mail01-token" },
      payload: { RecordType: "Bounce", MessageID: providerId },
    });
    assert.equal(res.statusCode, 200, res.body);
    assert.deepEqual(res.json(), { ok: true });
    return message;
  };
  const listed = async (kind: "devis" | "factures", id: string) => {
    const page = await inject({ method: "GET", url: `/api/${kind}/page?limit=100` });
    assert.equal(page.statusCode, 200, page.body);
    return (page.json().items as Array<{ id: string; status: string; deliveryIssue: any }>).find((doc) => doc.id === id)!;
  };
  const todo = async () => (await inject({ method: "GET", url: "/api/dashboard/summary?currency=CHF" })).json().todo;

  // Devis envoyé : rien à signaler tant que la messagerie ne l'a pas rejeté.
  const quote = (await inject({ method: "POST", url: "/api/devis", payload: quoteBody([{ label: "Audit", quantity: 1, unitPrice: 800 }]) })).json();
  const sent = await sendQuote(quote.id, `mail01-first-${runId}`);
  assert.equal(sent.deliveryIssue, null);
  assert.equal((await listed("devis", quote.id)).deliveryIssue, null);
  const before = await todo();

  const first = await bounce("devisId", quote.id);
  const flagged = await listed("devis", quote.id);
  assert.equal(flagged.status, "envoyé");
  assert.equal(flagged.deliveryIssue.kind, "bounced");
  assert.equal(flagged.deliveryIssue.toEmail, "client@example.test");
  assert.equal((await inject({ method: "GET", url: `/api/devis/${quote.id}` })).json().deliveryIssue.toEmail, "client@example.test");
  // Le journal brut des e-mails ne sort pas dans la liste.
  assert.equal("emailMessages" in flagged, false);
  assert.equal("events" in flagged, false);
  const after = await todo();
  assert.equal(after.undeliveredCount, before.undeliveredCount + 1);
  assert.deepEqual(
    after.undelivered.filter((row: any) => row.id === quote.id).map((row: any) => [row.docType, row.number, row.toEmail]),
    [["devis", sent.number, "client@example.test"]],
  );
  const timeline = (await inject({ method: "GET", url: `/api/devis/${quote.id}/timeline` })).json() as Array<{ type: string; label: string }>;
  assert.equal(timeline.find((event) => event.type === "BOUNCED")?.label, "Email non remis : la messagerie de client@example.test l'a rejeté");

  // Adresse corrigée et renvoi : le repère disparaît, y compris si Postmark
  // rejoue plus tard le rejet du premier e-mail.
  const resent = await inject({
    method: "POST", url: `/api/devis/${quote.id}/send`, headers: { "idempotency-key": `mail01-second-${runId}` },
    payload: { to: "bonne.adresse@example.test", confirmRecipient: true },
  });
  assert.equal(resent.statusCode, 200, resent.body);
  assert.equal(resent.json().email.status, "sent");
  assert.equal(resent.json().devis.deliveryIssue, null);
  const replay = await hooks.inject({
    method: "POST", url: "/api/webhooks/email/postmark", headers: { authorization: "Bearer mail01-token" },
    payload: { RecordType: "Bounce", MessageID: `pm-${first.id}` },
  });
  assert.equal(replay.statusCode, 200, replay.body);
  assert.equal((await listed("devis", quote.id)).deliveryIssue, null);
  assert.equal((await todo()).undeliveredCount, before.undeliveredCount);

  // Facture émise et envoyée : même repère ; une fois payée, il n'a plus lieu
  // d'être.
  const draft = await draftInvoice({ dueMode: "NET_30" });
  assert.equal((await inject({ method: "POST", url: `/api/factures/${draft.id}/issue` })).statusCode, 200);
  const invoiceSent = await inject({
    method: "POST", url: `/api/factures/${draft.id}/send`, headers: { "idempotency-key": `mail01-invoice-${runId}` },
    payload: { to: "compta@example.test", confirmRecipient: true },
  });
  assert.equal(invoiceSent.statusCode, 200, invoiceSent.body);
  assert.equal(invoiceSent.json().facture.deliveryIssue, null);
  await bounce("factureId", draft.id);
  const invoice = await listed("factures", draft.id);
  assert.equal(invoice.status, "envoyée");
  assert.equal(invoice.deliveryIssue.toEmail, "compta@example.test");
  assert.equal((await todo()).undelivered.some((row: any) => row.id === draft.id && row.docType === "facture"), true);
  const paid = await inject({
    method: "POST", url: `/api/factures/${draft.id}/pay`, headers: { "idempotency-key": `mail01-pay-${runId}` },
    payload: { paidAt: new Date().toISOString(), paymentMethod: "Virement" },
  });
  assert.equal(paid.statusCode, 200, paid.body);
  assert.equal(paid.json().facture.deliveryIssue, null);
  assert.equal((await listed("factures", draft.id)).deliveryIssue, null);
  assert.equal((await todo()).undelivered.some((row: any) => row.id === draft.id), false);
});

// MET-09 : le pays d'un client était un texte libre. « Belgique » bloquait
// l'émission sans que le message dise pourquoi. La fiche enregistre le code
// du pays, l'émission lit aussi les anciens textes, et un pays inconnu est
// nommé dans le refus.
test("MET-09 a client's country is stored as a code, printed by name, and an unknown one is named when issuing", { skip: !enabled }, async (t) => {
  const payloads = pdfPayloads(t);
  const base = { name: "Atelier bruxellois", addressLine1: "Rue de la Loi 16", postalCode: "1000", city: "Bruxelles" };

  // Fiche créée avec le nom du pays (ancienne interface, assistant, import).
  const created = await inject({ method: "POST", url: "/api/clients", payload: { ...base, country: "Belgique" } });
  assert.equal(created.statusCode, 201, created.body);
  assert.equal(created.json().country, "BE");

  // Fiche d'avant la correction, avec son texte libre tel qu'il est en base.
  const legacy = await prisma.client.create({ data: { userId, ...base, name: "Ancienne fiche", country: "Belgique" } });
  const typo = await prisma.client.create({ data: { userId, ...base, name: "Fiche à corriger", country: "Belgik" } });
  const drafts: string[] = [];
  const issueFor = async (client: string) => {
    const draft = await invoiceFor(client);
    drafts.push(draft.id);
    return inject({ method: "POST", url: `/api/factures/${draft.id}/issue` });
  };
  for (const client of [created.json().id, legacy.id]) {
    const issued = await issueFor(client);
    assert.equal(issued.statusCode, 200, issued.body);
    const payload = payloads.at(-1);
    assert.equal(payload.client.country, "Belgique");
    assert.equal(payload.paymentSection.debtor.country, "BE");
  }

  const refused = await issueFor(typo.id);
  assert.equal(refused.statusCode, 422, refused.body);
  assert.deepEqual(refused.json().issues, [
    "Le pays du client (« Belgik ») n'est pas reconnu : choisis-le dans la liste de sa fiche pour émettre la QR-facture.",
  ]);

  // Corrigée dans la fiche (la liste envoie le code) : l'émission passe.
  const fixed = await inject({ method: "PUT", url: `/api/clients/${typo.id}`, payload: { ...base, name: "Fiche à corriger", country: "BE" } });
  assert.equal(fixed.statusCode, 200, fixed.body);
  assert.equal(fixed.json().country, "BE");
  const retried = await inject({ method: "POST", url: `/api/factures/${drafts.at(-1)}/issue` });
  assert.equal(retried.statusCode, 200, retried.body);

  // Pays retiré : la fiche reste enregistrable, vide.
  const cleared = await inject({ method: "PUT", url: `/api/clients/${created.json().id}`, payload: { ...base, country: "" } });
  assert.equal(cleared.statusCode, 200, cleared.body);
  assert.equal(cleared.json().country, null);
});

// FE-01 : un compte de 200 devis. Les écrans ne chargent que les 50 derniers ;
// ce dont une conversion a besoin (devis acceptés sans facture, lien d'un
// devis vers sa facture) doit venir du serveur, quel que soit le rang.
test("FE-01 on a 200-quote account, accepted quotes and their invoice link are served beyond the first page", { skip: !enabled }, async (t) => {
  const session = randomBytes(32).toString("base64url");
  const tenant = await prisma.user.create({ data: {
    email: `fe01-${randomUUID()}@example.test`, passwordHash: "unused", emailVerified: true, name: "Listes", initials: "LI",
  } });
  t.after(() => deleteIntegrationTenants(prisma, [tenant.id]));
  await prisma.session.create({ data: { userId: tenant.id, tokenHash: hashSessionToken(session), expiresAt: new Date(Date.now() + 3_600_000) } });
  const customer = await prisma.client.create({ data: { userId: tenant.id, name: "Client aux 200 devis" } });
  const call = (options: any) => app.inject({ ...options, headers: { cookie: `otabill_session=${session}`, ...options.headers } });

  // Les dix devis acceptés sont les plus anciens : hors des 50 premiers.
  const base = Date.now() - 200 * 60_000;
  const number = (i: number) => `D-2026-${String(i + 1).padStart(4, "0")}`;
  await prisma.devis.createMany({ data: Array.from({ length: 200 }, (_, i) => ({
    userId: tenant.id, clientId: customer.id, number: number(i), amountCts: 10_000 + i,
    status: i < 10 ? "ACCEPTED" as const : i % 2 ? "SENT" as const : "DRAFT" as const,
    createdAt: new Date(base + i * 60_000),
  })) });
  const accepted = await prisma.devis.findMany({ where: { userId: tenant.id, status: "ACCEPTED" }, orderBy: { number: "asc" } });
  assert.equal(accepted.length, 10);
  // Les cinq premiers ont déjà leur facture (brouillon, donc sans numéro).
  const invoiced = accepted.slice(0, 5);
  const open = accepted.slice(5);
  for (const quote of invoiced) {
    await prisma.facture.create({ data: { userId: tenant.id, clientId: customer.id, devisId: quote.id, amountCts: quote.amountCts, status: "DRAFT" } });
  }

  const page = async (query: string) => {
    const response = await call({ method: "GET", url: `/api/devis/page?${query}` });
    assert.equal(response.statusCode, 200, response.body);
    return response.json() as { items: any[]; nextCursor: string | null };
  };

  // Ce que l'application charge à l'ouverture : aucun devis accepté.
  const first = await page("limit=50");
  assert.equal(first.items.length, 50);
  assert.ok(first.nextCursor);
  assert.equal(first.items.filter((item) => item.status === "accepté").length, 0);

  // L'éditeur de facture demande les devis à convertir : les cinq, et eux seuls.
  const convertible = await page(`status=${encodeURIComponent("accepté")}&uninvoiced=true&limit=100`);
  assert.deepEqual(convertible.items.map((item) => item.number).sort(), open.map((quote) => quote.number));
  assert.equal(convertible.nextCursor, null);
  assert.ok(convertible.items.every((item) => item.invoice === null && item.client?.name === "Client aux 200 devis"));

  // Sans le filtre, chaque devis porte le lien vers sa facture.
  const everyAccepted = await page(`status=${encodeURIComponent("accepté")}&limit=100`);
  assert.equal(everyAccepted.items.length, 10);
  for (const item of everyAccepted.items) {
    const expected = invoiced.some((quote) => quote.id === item.id);
    assert.equal(Boolean(item.invoice), expected, item.number);
    if (expected) assert.deepEqual(Object.keys(item.invoice).sort(), ["id", "number", "status"]);
    assert.equal("facture" in item, false);
  }
  const linked = everyAccepted.items.find((item) => item.id === invoiced[0].id);
  assert.equal(linked.invoice.number, null);
  assert.equal(linked.invoice.status, "brouillon");

  // Un devis ouvert par son identifiant porte le même lien.
  const single = await call({ method: "GET", url: `/api/devis/${invoiced[0].id}` });
  assert.equal(single.statusCode, 200, single.body);
  assert.equal(single.json().invoice.id, linked.invoice.id);

  // Converti : il sort de la liste « à convertir » et une seconde conversion est refusée.
  const converted = await call({ method: "POST", url: "/api/devis/bulk/convert", payload: { ids: [open[0].id] } });
  assert.equal(converted.statusCode, 200, converted.body);
  assert.equal(converted.json().results[0].success, true);
  const remaining = await page(`status=${encodeURIComponent("accepté")}&uninvoiced=true&limit=100`);
  assert.deepEqual(remaining.items.map((item) => item.number).sort(), open.slice(1).map((quote) => quote.number));
  const again = await call({ method: "POST", url: "/api/devis/bulk/convert", payload: { ids: [open[0].id] } });
  assert.equal(again.json().results[0].success, false);

  // Le suivi financier charge la suite d'une colonne page par page : les 95
  // devis envoyés arrivent tous, sans doublon.
  const seen = new Set<string>();
  let cursor: string | null = null;
  let rounds = 0;
  do {
    const next: { items: any[]; nextCursor: string | null } = await page(`status=${encodeURIComponent("envoyé")}&limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
    for (const item of next.items) seen.add(item.id);
    cursor = next.nextCursor;
    rounds += 1;
  } while (cursor && rounds < 10);
  assert.equal(seen.size, 95);
  assert.equal(rounds, 2);
});

// MAIL-03 : un avoir partait avec le texte d'une facture (« merci de son
// règlement »), et un devis refusé ou annulé pouvait être renvoyé au client.
test("MAIL-03 a credit note is sent with its own text, and a refused or cancelled quote is not sent", { skip: !enabled }, async (t) => {
  pdfPayloads(t);
  const draft = await invoiceFor(clientId);
  const issued = await inject({ method: "POST", url: `/api/factures/${draft.id}/issue` });
  assert.equal(issued.statusCode, 200, issued.body);
  const created = await inject({ method: "POST", url: `/api/factures/${draft.id}/avoir`, headers: { "idempotency-key": `mail03-credit-${runId}` }, payload: {} });
  assert.equal(created.statusCode, 201, created.body);
  const credit = created.json().avoir;
  assert.match(credit.number, /^A-/);
  assert.equal(credit.relatedFactureNumber, issued.json().number);

  // L'avoir sait quelle facture il corrige : l'écran d'envoi en a besoin.
  const read = await inject({ method: "GET", url: `/api/factures/${credit.id}` });
  assert.equal(read.json().relatedFactureNumber, issued.json().number);
  assert.equal((await inject({ method: "GET", url: `/api/factures/${draft.id}` })).json().relatedFactureNumber, null);

  // Envoyé sans texte saisi : le serveur écrit celui de l'avoir.
  const sent = await inject({
    method: "POST", url: `/api/factures/${credit.id}/send`, headers: { "idempotency-key": `mail03-send-${runId}` },
    payload: { to: "client@example.test" },
  });
  assert.equal(sent.statusCode, 200, sent.body);
  assert.equal(sent.json().email.status, "sent");
  const mail = await prisma.emailMessage.findFirstOrThrow({ where: { factureId: credit.id }, select: { subject: true, bodyText: true } });
  assert.match(mail.subject, new RegExp(`^Avoir ${credit.number}`));
  assert.match(mail.bodyText, new RegExp(`l'avoir ${credit.number} d'un montant de 500\\.00\\sCHF, établi sur la facture ${issued.json().number}\\.`));
  assert.match(mail.bodyText, /n'appelle aucun règlement de votre part/);
  assert.doesNotMatch(mail.bodyText, /remercie par avance|ci-joint la facture/);

  // Devis refusé, puis devis annulé : l'envoi est refusé, rien ne part.
  const line = { label: "Prestation", quantity: 1, unitPrice: 500 };
  for (const [status, word] of [["refusé", "refusé"], ["annulé", "annulé"]] as const) {
    const quote = (await inject({ method: "POST", url: "/api/devis", payload: quoteBody([line]) })).json();
    const closed = await inject({ method: "PATCH", url: "/api/devis/bulk/status", payload: { ids: [quote.id], status } });
    assert.equal(closed.statusCode, 200, closed.body);
    const refused = await inject({
      method: "POST", url: `/api/devis/${quote.id}/send`, headers: { "idempotency-key": `mail03-${status === "refusé" ? "refused" : "cancelled"}-${runId}` },
      payload: { to: "client@example.test" },
    });
    assert.equal(refused.statusCode, 409, refused.body);
    assert.match(refused.json().error, new RegExp(`^Ce devis (a été|est) ${word}`));
    assert.equal(await prisma.emailMessage.count({ where: { devisId: quote.id } }), 0);
    assert.equal(await prisma.publicDocumentAccess.count({ where: { devisId: quote.id } }), 0);
    assert.equal((await prisma.devis.findUniqueOrThrow({ where: { id: quote.id } })).status, status === "refusé" ? "REFUSED" : "CANCELLED");
  }

  // Un devis accepté peut encore être renvoyé (copie demandée par le client).
  const accepted = (await inject({ method: "POST", url: "/api/devis", payload: quoteBody([line]) })).json();
  await sendQuote(accepted.id, `mail03-first-${runId}`);
  const accept = await inject({ method: "PATCH", url: "/api/devis/bulk/status", payload: { ids: [accepted.id], status: "accepté" } });
  assert.equal(accept.statusCode, 200, accept.body);
  const copy = await inject({
    method: "POST", url: `/api/devis/${accepted.id}/send`, headers: { "idempotency-key": `mail03-copy-${runId}` },
    payload: { to: "client@example.test" },
  });
  assert.equal(copy.statusCode, 200, copy.body);
});

// MAIL-04 : en cas d'échec, l'écran affichait la réponse brute du fournisseur
// (« Resend a répondu 403 : {"statusCode":403,…} »). L'utilisateur lit
// maintenant une phrase stable ; la réponse brute reste en base, pour le support.
test("MAIL-04 a failed send shows a stable sentence and keeps the provider's raw answer out of the API", { skip: !enabled }, async () => {
  const line = { label: "Prestation", quantity: 1, unitPrice: 500 };
  const quote = (await inject({ method: "POST", url: "/api/devis", payload: quoteBody([line]) })).json();
  const loaded = await prisma.devis.findUniqueOrThrow({ where: { id: quote.id }, include: { client: true } });
  const raw = 'Resend a répondu 403 : {"statusCode":403,"name":"validation_error","message":"You can only send testing emails to your own email address (owner@example.test)."}';
  const failing = { provider: "resend", send: async () => { throw new MailerError(raw, "failed", "configuration"); } };
  const renderPdf = async () => Buffer.from("%PDF-1.7 test");

  const outcome = await deliverQuoteEmail({ prisma, mailer: failing, renderPdf }, userId, loaded, `mail04-failed-${runId}`, { to: "client@example.test" });
  assert.equal(outcome.sent, false);
  assert.equal(outcome.transitioned, false);
  const stored = await prisma.emailMessage.findFirstOrThrow({ where: { devisId: quote.id } });
  assert.equal(stored.status, "failed");
  assert.equal(stored.error, MAIL_FAILURE_MESSAGES.configuration);
  assert.equal(stored.errorDetail, raw);
  assert.equal((await prisma.devis.findUniqueOrThrow({ where: { id: quote.id } })).status, "DRAFT");

  // Ce que l'écran reçoit : la phrase, jamais le détail du fournisseur.
  const listed = await inject({ method: "GET", url: `/api/devis/${quote.id}/emails` });
  assert.equal(listed.statusCode, 200, listed.body);
  assert.equal(listed.json()[0].error, MAIL_FAILURE_MESSAGES.configuration);
  assert.doesNotMatch(listed.body, /Resend a répondu|statusCode|testing emails|owner@example\.test|errorDetail/);
  const timeline = await inject({ method: "GET", url: `/api/devis/${quote.id}/timeline` });
  assert.doesNotMatch(timeline.body, /Resend a répondu|statusCode|testing emails|owner@example\.test/);

  // Résultat inconnu (délai dépassé) : la phrase prévient qu'il est peut-être parti.
  const other = (await inject({ method: "POST", url: "/api/devis", payload: quoteBody([line]) })).json();
  const timedOut = { provider: "resend", send: async () => { throw new MailerError("Délai provider dépassé (10000 ms).", "unknown"); } };
  await deliverQuoteEmail({ prisma, mailer: timedOut, renderPdf }, userId, await prisma.devis.findUniqueOrThrow({ where: { id: other.id }, include: { client: true } }), `mail04-unknown-${runId}`, { to: "client@example.test" });
  const unknown = await prisma.emailMessage.findFirstOrThrow({ where: { devisId: other.id } });
  assert.equal(unknown.status, "unknown");
  assert.equal(unknown.error, MAIL_FAILURE_MESSAGES.unconfirmed);
  assert.equal(unknown.errorDetail, "Délai provider dépassé (10000 ms).");
});

// FE-04 : pendant l'émission, un enregistrement automatique pouvait croiser la
// commande. L'éditeur attend désormais sa file d'enregistrement, puis émet en
// donnant la version qu'il vient d'enregistrer : le serveur émet ce contenu-là
// ou refuse, sans rien écrire.
test("FE-04 issuing with the version the editor last saved refuses a draft changed meanwhile", { skip: !enabled }, async (t) => {
  const session = randomBytes(32).toString("base64url");
  const tenant = await prisma.user.create({ data: {
    email: `fe04-${runId}@example.test`, passwordHash: "unused", emailVerified: true,
    name: "Émission", initials: "EM", company: "Émission SA", address: "Rue du Test 1", postalCode: "1000",
    city: "Lausanne", country: "CH", countryCode: "CH", vatRegime: "FRANCHISE", defaultCurrency: "CHF",
    iban: "CH9300762011623852957",
  } });
  t.after(() => deleteIntegrationTenants(prisma, [tenant.id]));
  const customer = await prisma.client.create({ data: { userId: tenant.id, name: "Client émission", addressLine1: "Rue du Test 2", postalCode: "1200", city: "Genève", country: "CH" } });
  await prisma.session.create({ data: { userId: tenant.id, tokenHash: hashSessionToken(session), expiresAt: new Date(Date.now() + 3_600_000) } });
  const call = (options: any) => app.inject({ ...options, headers: { cookie: `otabill_session=${session}`, ...options.headers } });
  t.mock.method(globalThis, "fetch", async () => new Response("%PDF-1.7 test"));

  const body = (unitPrice: number) => ({
    status: "brouillon", amount: 0, clientId: customer.id, dueMode: "NET_30",
    lines: [{ label: "Prestation", quantity: 1, unitPrice }],
  });
  const created = await call({ method: "POST", url: "/api/factures", payload: body(500) });
  assert.equal(created.statusCode, 201, created.body);
  const draft = created.json();

  // Un enregistrement passe entre la version que l'écran connaît et l'émission.
  const saved = await call({ method: "PUT", url: `/api/factures/${draft.id}`, payload: { ...body(650), version: draft.version } });
  assert.equal(saved.statusCode, 200, saved.body);
  assert.notEqual(saved.json().version, draft.version);

  const stale = await call({ method: "POST", url: `/api/factures/${draft.id}/issue`, payload: { expectedVersion: draft.version } });
  assert.equal(stale.statusCode, 409, stale.body);
  assert.equal(stale.json().code, "VERSION_CONFLICT");
  const untouched = await prisma.facture.findUniqueOrThrow({ where: { id: draft.id } });
  assert.equal(untouched.issuedAt, null);
  assert.equal(untouched.number, null);
  assert.equal(untouched.issuanceToken, null);

  // Avec la version du dernier enregistrement, la facture émise porte bien ce contenu.
  const issued = await call({ method: "POST", url: `/api/factures/${draft.id}/issue`, payload: { expectedVersion: saved.json().version } });
  assert.equal(issued.statusCode, 200, issued.body);
  assert.equal(issued.json().amount, 650);
  assert.ok(issued.json().number);

  // Rejouer la commande, même avec une version dépassée, rend la facture émise.
  const replay = await call({ method: "POST", url: `/api/factures/${draft.id}/issue`, payload: { expectedVersion: draft.version } });
  assert.equal(replay.statusCode, 200, replay.body);
  assert.equal(replay.json().number, issued.json().number);

  // Sans version (anciens clients, outils), l'émission fonctionne comme avant.
  const other = (await call({ method: "POST", url: "/api/factures", payload: body(120) })).json();
  const plain = await call({ method: "POST", url: `/api/factures/${other.id}/issue` });
  assert.equal(plain.statusCode, 200, plain.body);
});
