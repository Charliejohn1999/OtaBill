import { randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { createDraftInvoice, createDraftQuote } from "./domain/draftDocuments.js";
import { issueFactureIfNeeded, type IssuanceSource } from "./domain/issuance.js";
import { recordFullPayment } from "./domain/payments.js";
import { transitionDocumentStatus } from "./domain/statusCommands.js";
import type { DocStatusValue } from "./domain/status.js";
import type { ApiLineInput } from "./domain/totals.js";
import { generateDocumentPdf } from "./services/pdfService.js";

const prisma = new PrismaClient();

// Données de démonstration pour un poste de développement. La seed ne
// contient QUE des données fictives (identités, IBAN d'exemple officiel
// CH93…). Aucun mot de passe par défaut : le compte principal exige
// ADMIN_PASSWORD, le compte démo reçoit un mot de passe aléatoire affiché une
// seule fois. Ces deux comptes sont explicitement provisionnés par
// l'opérateur, donc leur email est considéré vérifié ; la seed ne modifie
// jamais un compte préexistant.
//
// Les documents passent par les mêmes commandes que le produit (brouillon,
// changement de statut, émission, règlement) : la seed ne peut donc pas écrire
// un état que l'application refuserait, et elle casse en CI le jour où une
// règle change (audit de décembre 2026, TST-04). En production elle ne crée
// que le compte : des factures de démonstration y consommeraient de vrais
// numéros.

const DAY_MS = 24 * 60 * 60 * 1000;

function line(label: string, quantity: number, unitPrice: number, description?: string): ApiLineInput {
  return { label, quantity, unitPrice, ...(description ? { description } : {}) };
}

// PDF d'une page, valide, pour les factures de démonstration émises sans
// service PDF (poste sans pdf-service, CI). Texte en Helvetica, WinAnsi.
function placeholderPdf(lines: string[]): Buffer {
  const escape = (text: string) => text.replace(/[\\()]/g, (char) => `\\${char}`);
  const content = ["BT", "/F1 12 Tf", "72 770 Td", "16 TL", ...lines.map((text) => `(${escape(text)}) Tj T*`), "ET"].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(body, "latin1"));
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(body, "latin1");
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  body += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
}

async function main() {
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log("Users already exist, skipping seed.");
    return;
  }

  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword || adminPassword.length < 8) {
    throw new Error("ADMIN_PASSWORD (8 caractères minimum) est requis pour exécuter la seed.");
  }
  const adminEmail = process.env.ADMIN_EMAIL || "admin@otabill.local";

  const admin = await prisma.user.create({
    data: {
      email: adminEmail, passwordHash: await bcrypt.hash(adminPassword, 12), name: "Alex Exemple", initials: "AE",
      emailVerified: true,
      company: "Studio Exemple", address: "Rue de l'Exemple 1",
      phone: "+41 21 000 00 00", bankName: "Banque Exemple", iban: "CH93 0076 2011 6238 5295 7", bic: "EXAMPLECHXXX",
      postalCode: "1000", city: "Lausanne", country: "Suisse", siret: "CHE-000.000.000",
      paymentTerms: "Paiement par virement bancaire.", legalMentions: "Non assujetti à la TVA.",
      // Le compte de démonstration ne demande pas de confirmer sa devise.
      defaultCurrency: "CHF", currencyConfirmedAt: new Date(),
    },
  });

  if (process.env.NODE_ENV === "production") {
    console.log("Users seeded. Production : aucune donnée de démonstration.");
    return;
  }

  const demoPassword = process.env.DEMO_PASSWORD || randomBytes(9).toString("base64url");
  await prisma.user.create({
    data: {
      email: "demo@otabill.local",
      passwordHash: await bcrypt.hash(demoPassword, 12),
      name: "Utilisateur Demo", initials: "UD", company: "Demo Corp",
      emailVerified: true,
    },
  });
  console.log(`Demo account: demo@otabill.local / ${demoPassword}`);
  console.log("Users seeded.");

  const userId = admin.id;
  const client = (data: { name: string; type: string; contact: string; email: string; phone: string; addressLine1: string; postalCode: string; city: string; color: string }) =>
    prisma.client.create({ data: { ...data, country: "Suisse", userId } });
  const [c1, c2, c3, c4, c5, c6] = await Promise.all([
    client({ name: "Cabinet médical des Alpes", type: "Santé", contact: "Dr Hélène Vasseur", email: "contact@cabinet-des-alpes.example", phone: "+41 21 000 00 01", addressLine1: "Avenue de l'Exemple 12", postalCode: "1003", city: "Lausanne", color: "#0F529F" }),
    client({ name: "Cabinet dentaire Lemoine", type: "Santé", contact: "Marc Lemoine", email: "m.lemoine@dentaire-lemoine.example", phone: "+41 22 000 00 02", addressLine1: "Rue du Modèle 4", postalCode: "1201", city: "Genève", color: "#1A9E5F" }),
    client({ name: "Atelier céramique Lila", type: "Artisanat", contact: "Lila Bonnet", email: "hello@atelier-lila.example", phone: "+41 26 000 00 03", addressLine1: "Chemin de l'Essai 7", postalCode: "1700", city: "Fribourg", color: "#C2790B" }),
    client({ name: "Studio yoga Mandala", type: "Bien-être", contact: "Camille Roy", email: "camille@yoga-mandala.example", phone: "+41 32 000 00 04", addressLine1: "Rue de la Démo 21", postalCode: "2000", city: "Neuchâtel", color: "#9B5BE0" }),
    client({ name: "Garage Pellerin", type: "Automobile", contact: "Théo Pellerin", email: "contact@garage-pellerin.example", phone: "+41 27 000 00 05", addressLine1: "Route de l'Exemple 88", postalCode: "1950", city: "Sion", color: "#D63B3B" }),
    client({ name: "Boulangerie Mauvieux", type: "Commerce", contact: "Sophie Mauvieux", email: "s.mauvieux@boulangerie-mauvieux.example", phone: "+41 24 000 00 06", addressLine1: "Place du Test 3", postalCode: "1400", city: "Yverdon-les-Bains", color: "#5B57E0" }),
  ]);

  // Devis : créés à des jours différents, puis amenés à leur statut par la
  // commande de transition (journal du document compris).
  const now = Date.now();
  const quotes: Array<{ daysAgo: number; clientId: string; title: string; status: DocStatusValue; lines: ApiLineInput[] }> = [
    { daysAgo: 28, clientId: c1.id, title: "Espace professionnel", status: "ACCEPTED", lines: [
      line("Espace pro et gestion des accès", 1, 900), line("Gabarit d'agenda", 1, 300), line("Boutons d'action personnalisés", 1, 400),
    ] },
    { daysAgo: 21, clientId: c3.id, title: "Maintenance mensuelle", status: "REFUSED", lines: [
      line("Mises à jour du site et des extensions", 1, 90), line("Sauvegardes quotidiennes", 1, 40), line("Supervision sécurité et disponibilité", 1, 50),
    ] },
    { daysAgo: 14, clientId: c6.id, title: "Site vitrine", status: "DRAFT", lines: [
      line("Maquette de la page d'accueil", 1, 350), line("Intégration responsive", 5, 100, "5 pages"), line("Formulaire de contact", 1, 150), line("Mise en ligne", 1, 120),
    ] },
    { daysAgo: 9, clientId: c2.id, title: "Référencement", status: "SENT", lines: [
      line("Audit technique et sémantique", 1, 450), line("Optimisation des pages", 5, 80, "5 pages ciblées"), line("Rapport de positionnement mensuel", 1, 150),
    ] },
    { daysAgo: 6, clientId: c4.id, title: "Site vitrine", status: "SENT", lines: [
      line("Maquette de la page d'accueil", 1, 350), line("Intégration responsive", 5, 100, "5 pages"), line("Formulaire de contact", 1, 150), line("Mise en ligne", 1, 120),
    ] },
    { daysAgo: 2, clientId: c1.id, title: "Refonte du site", status: "ACCEPTED", lines: [
      line("Audit et nouvelle arborescence", 1, 300), line("Gabarit sur mesure", 1, 150), line("Refonte des pages", 6, 100, "6 pages complètes"),
      line("Migration du contenu existant", 1, 250), line("Espace adhérent sécurisé", 1, 900), line("Bannière promotionnelle", 1, 400),
    ] },
  ];
  const quoteIds: string[] = [];
  for (const quote of quotes) {
    const id = await createDraftQuote(
      { prisma, userId, now: new Date(now - quote.daysAgo * DAY_MS) },
      { clientId: quote.clientId, title: quote.title, validityMode: "ONE_MONTH", lines: quote.lines },
    );
    if (quote.status !== "DRAFT") {
      await transitionDocumentStatus(prisma, { userId, kind: "devis", id, to: "SENT", source: "system" });
      if (quote.status !== "SENT") await transitionDocumentStatus(prisma, { userId, kind: "devis", id, to: quote.status, source: "system" });
    }
    quoteIds.push(id);
  }

  // Factures : brouillons, puis émission réelle (numéro, date du jour, contenu
  // figé, PDF archivé). Le PDF vient du service PDF quand il répond ; sinon
  // une page de remplacement, pour que la seed tourne sans lui.
  const pdfService: { state: "unknown" | "up" | "down" } = { state: "unknown" };
  const renderFor = (factureId: string) => async (source: IssuanceSource) => {
    if (pdfService.state !== "down") {
      try {
        const pdf = await generateDocumentPdf(prisma, { userId, docType: "facture", docId: factureId, issuanceSource: source });
        pdfService.state = "up";
        return pdf.buffer;
      } catch (error) {
        if (pdfService.state === "up") throw error;
        pdfService.state = "down";
      }
    }
    return placeholderPdf([
      `Facture ${source.facture.number ?? ""}`,
      "Document de démonstration.",
      "Le service PDF ne répondait pas quand ces données ont été créées :",
      "ce fichier remplace le PDF de la facture.",
    ]);
  };
  const invoices: Array<{ quoteId?: string; clientId?: string; title?: string; dueMode: string; paid?: string; lines?: ApiLineInput[] }> = [
    { quoteId: quoteIds[0], dueMode: "NET_30", paid: "Virement bancaire" },
    { clientId: c4.id, title: "Forfait site vitrine", dueMode: "RECEPTION", paid: "Virement bancaire", lines: [line("Forfait site vitrine complet", 1, 1450)] },
    { quoteId: quoteIds[5], dueMode: "NET_30" },
    { clientId: c2.id, title: "Maintenance trimestrielle", dueMode: "NET_15", lines: [line("Forfait de maintenance trimestriel", 1, 800)] },
    { clientId: c5.id, title: "Réparation du site", dueMode: "RECEPTION", lines: [line("Réparation du site et mise à jour", 1, 1200)] },
  ];
  for (const invoice of invoices) {
    const id = await createDraftInvoice({ prisma, userId }, {
      clientId: invoice.clientId, quoteId: invoice.quoteId, title: invoice.title, dueMode: invoice.dueMode, lines: invoice.lines,
    });
    const issued = await issueFactureIfNeeded(prisma, userId, id, renderFor(id), "system");
    if (!issued?.issuedAt || !issued.number) throw new Error("Une facture de démonstration n'a pas pu être émise.");
    if (invoice.paid) {
      await recordFullPayment(prisma, { userId, factureId: id, idempotencyKey: randomUUID(), paidAt: new Date(), paymentMethod: invoice.paid });
    }
  }
  // Un sixième document reste en brouillon : sans numéro tant qu'il n'est pas émis.
  await createDraftInvoice({ prisma, userId }, { clientId: c3.id, title: "Atelier photo", dueMode: "NET_30", lines: [line("Séance photo des créations", 1, 380)] });

  // La seed vérifie ce qu'elle annonce : la CI l'exécute sur une base vide.
  const [quoteCount, issuedCount, paidCount, draftCount, artifacts] = await Promise.all([
    prisma.devis.count({ where: { userId } }),
    prisma.facture.count({ where: { userId, issuedAt: { not: null }, number: { not: null } } }),
    prisma.facture.count({ where: { userId, status: "PAID" } }),
    prisma.facture.count({ where: { userId, status: "DRAFT", number: null } }),
    prisma.factureArtifact.count({ where: { facture: { userId } } }),
  ]);
  const found = `${quoteCount} devis, ${issuedCount} factures émises dont ${paidCount} réglées, ${draftCount} brouillon, ${artifacts} PDF archivés`;
  if (quoteCount !== 6 || issuedCount !== 5 || paidCount !== 2 || draftCount !== 1 || artifacts !== 5) {
    throw new Error(`Seed incomplète : ${found}.`);
  }
  console.log(`Seed completed successfully: ${found}.`);
  if (pdfService.state === "down") {
    console.log("Service PDF injoignable : les factures de démonstration portent une page de remplacement à la place de leur PDF.");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
