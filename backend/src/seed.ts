import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// La seed ne contient QUE des données fictives (identités, IBAN d'exemple
// officiel CH93…). Aucun mot de passe par défaut : le compte principal exige
// ADMIN_PASSWORD, le compte démo reçoit un mot de passe aléatoire affiché une
// seule fois (et n'est jamais créé en production).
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
  const hash1 = await bcrypt.hash(adminPassword, 12);

  const admin = await prisma.user.create({
    data: {
      email: adminEmail, passwordHash: hash1, name: "Alex Exemple", initials: "AE",
      company: "Studio Exemple", address: "Rue de l'Exemple 1",
      phone: "+41 21 000 00 00", bankName: "Banque Exemple", iban: "CH93 0076 2011 6238 5295 7", bic: "EXAMPLECHXXX",
      postalCode: "1000", city: "Lausanne", country: "Suisse", siret: "CHE-000.000.000",
      paymentTerms: "Paiement à réception par virement bancaire.", legalMentions: "TVA non applicable, art. 293 B du CGI.",
    },
  });

  if (process.env.NODE_ENV !== "production") {
    const demoPassword = process.env.DEMO_PASSWORD || randomBytes(9).toString("base64url");
    await prisma.user.create({
      data: {
        email: "demo@otabill.local",
        passwordHash: await bcrypt.hash(demoPassword, 12),
        name: "Utilisateur Demo", initials: "UD", company: "Demo Corp",
      },
    });
    console.log(`Demo account: demo@otabill.local / ${demoPassword}`);
  }

  console.log("Users seeded.");

  const clients = await Promise.all([
    prisma.client.create({ data: { name: "CPTS Montreuil", type: "Santé", contact: "Dr. Hélène Vasseur", email: "contact@cpts-montreuil.fr", phone: "01 48 70 12 90", city: "Montreuil", color: "#0F529F", userId: admin.id } }),
    prisma.client.create({ data: { name: "Cabinet Dentaire Lemoine", type: "Santé", contact: "Marc Lemoine", email: "m.lemoine@dentaire-paris.fr", phone: "01 42 11 88 04", city: "Paris 11e", color: "#1A9E5F", userId: admin.id } }),
    prisma.client.create({ data: { name: "Atelier Céramique Lila", type: "Artisanat", contact: "Lila Bonnet", email: "hello@atelier-lila.fr", phone: "06 71 22 09 18", city: "Nantes", color: "#C2790B", userId: admin.id } }),
    prisma.client.create({ data: { name: "Studio Yoga Mandala", type: "Bien-être", contact: "Camille Roy", email: "camille@yoga-mandala.fr", phone: "06 09 55 14 73", city: "Bordeaux", color: "#9B5BE0", userId: admin.id } }),
    prisma.client.create({ data: { name: "Garage Pellerin", type: "Automobile", contact: "Théo Pellerin", email: "contact@garage-pellerin.fr", phone: "03 20 41 76 22", city: "Lille", color: "#D63B3B", userId: admin.id } }),
    prisma.client.create({ data: { name: "Boulangerie Mauvieux", type: "Commerce", contact: "Sophie Mauvieux", email: "s.mauvieux@gmail.com", phone: "04 78 03 51 60", city: "Lyon", color: "#5B57E0", userId: admin.id } }),
  ]);

  const [c1, c2, c3, c4, c5, c6] = clients;

  const devisArr = await Promise.all([
    prisma.devis.create({
      data: {
        number: "D-2026-0014", clientId: c1.id, amount: 2750, status: "accepté", date: "28 mai 2026",
        payment: "Paiement à réception par virement.", legal: "TVA non applicable, art. 293 B du CGI.",
        userId: admin.id,
        lines: {
          create: [
            { label: "Audit & nouvelle arborescence", quantity: 1, unitPrice: 300 },
            { label: "Template Elementor sur-mesure", quantity: 1, unitPrice: 150 },
            { label: "Refonte des pages", description: "6 pages complètes", quantity: 6, unitPrice: 100 },
            { label: "Migration du contenu existant", quantity: 1, unitPrice: 250 },
            { label: "Espace adhérent sécurisé", quantity: 1, unitPrice: 900 },
            { label: "Bannière promotionnelle", quantity: 1, unitPrice: 400 },
          ],
        },
      },
    }),
    prisma.devis.create({
      data: {
        number: "D-2026-0013", clientId: c4.id, amount: 1120, status: "envoyé", date: "24 mai 2026",
        payment: "30% à la commande, solde à la livraison.", legal: "TVA non applicable, art. 293 B du CGI.",
        userId: admin.id,
        lines: {
          create: [
            { label: "Maquette UI/UX (page d'accueil)", quantity: 1, unitPrice: 350 },
            { label: "Intégration responsive", description: "5 pages", quantity: 5, unitPrice: 100 },
            { label: "Formulaire de contact + anti-spam", quantity: 1, unitPrice: 150 },
            { label: "Mise en ligne & configuration DNS", quantity: 1, unitPrice: 120 },
          ],
        },
      },
    }),
    prisma.devis.create({
      data: {
        number: "D-2026-0012", clientId: c2.id, amount: 1000, status: "envoyé", date: "21 mai 2026",
        payment: "Audit à la commande, suivi facturé mensuellement.", legal: "TVA non applicable, art. 293 B du CGI.",
        userId: admin.id,
        lines: {
          create: [
            { label: "Audit SEO technique & sémantique", quantity: 1, unitPrice: 450 },
            { label: "Optimisation on-page", description: "5 pages ciblées", quantity: 5, unitPrice: 80 },
            { label: "Rapport de positionnement mensuel", quantity: 1, unitPrice: 150 },
          ],
        },
      },
    }),
    prisma.devis.create({
      data: {
        number: "D-2026-0011", clientId: c6.id, amount: 1120, status: "brouillon", date: "19 mai 2026",
        payment: "30% à la commande, solde à la livraison.", legal: "TVA non applicable, art. 293 B du CGI.",
        userId: admin.id,
        lines: {
          create: [
            { label: "Maquette UI/UX (page d'accueil)", quantity: 1, unitPrice: 350 },
            { label: "Intégration responsive", description: "5 pages", quantity: 5, unitPrice: 100 },
            { label: "Formulaire de contact + anti-spam", quantity: 1, unitPrice: 150 },
            { label: "Mise en ligne & configuration DNS", quantity: 1, unitPrice: 120 },
          ],
        },
      },
    }),
    prisma.devis.create({
      data: {
        number: "D-2026-0010", clientId: c3.id, amount: 180, status: "refusé", date: "12 mai 2026",
        payment: "Prélèvement mensuel, sans engagement.", legal: "TVA non applicable, art. 293 B du CGI.",
        userId: admin.id,
        lines: {
          create: [
            { label: "Mises à jour cœur + extensions", quantity: 1, unitPrice: 90 },
            { label: "Sauvegardes quotidiennes hors-site", quantity: 1, unitPrice: 40 },
            { label: "Supervision sécurité & uptime", quantity: 1, unitPrice: 50 },
          ],
        },
      },
    }),
    prisma.devis.create({
      data: {
        number: "D-2026-0009", clientId: c1.id, amount: 1600, status: "accepté", date: "06 mai 2026",
        payment: "Paiement à réception par virement.", legal: "TVA non applicable, art. 293 B du CGI.",
        userId: admin.id,
        lines: {
          create: [
            { label: "Espace pro + gestion des accès", quantity: 1, unitPrice: 900 },
            { label: "Template agenda (MEC)", quantity: 1, unitPrice: 300 },
            { label: "Boutons / CTA personnalisés", quantity: 1, unitPrice: 400 },
          ],
        },
      },
    }),
  ]);

  await Promise.all([
    prisma.facture.create({
      data: {
        number: "F-2026-0011", clientId: c1.id, devisId: devisArr[0].id, amount: 2750, status: "impayé", date: "29 mai 2026", due: "À réception",
        payment: "Paiement à réception par virement.", legal: "TVA non applicable, art. 293 B du CGI.", userId: admin.id,
        lines: {
          create: [
            { label: "Audit & nouvelle arborescence", quantity: 1, unitPrice: 300 },
            { label: "Template Elementor sur-mesure", quantity: 1, unitPrice: 150 },
            { label: "Refonte des pages", description: "6 pages complètes", quantity: 6, unitPrice: 100 },
            { label: "Migration du contenu existant", quantity: 1, unitPrice: 250 },
            { label: "Espace adhérent sécurisé", quantity: 1, unitPrice: 900 },
            { label: "Bannière promotionnelle", quantity: 1, unitPrice: 400 },
          ],
        },
      },
    }),
    prisma.facture.create({
      data: {
        number: "F-2026-0010", clientId: c4.id, amount: 1450, status: "payé", date: "20 mai 2026", due: "Réglée",
        payment: "Paiement à réception par virement.", legal: "TVA non applicable, art. 293 B du CGI.", userId: admin.id,
        lines: {
          create: [
            { label: "Forfait site vitrine complet", quantity: 1, unitPrice: 1450 },
          ],
        },
      },
    }),
    prisma.facture.create({
      data: {
        number: "F-2026-0009", clientId: c1.id, devisId: devisArr[5].id, amount: 1600, status: "impayé", date: "08 mai 2026", due: "En retard",
        payment: "Paiement à réception par virement.", legal: "TVA non applicable, art. 293 B du CGI.", userId: admin.id,
        lines: {
          create: [
            { label: "Espace pro + gestion des accès", quantity: 1, unitPrice: 900 },
            { label: "Template agenda (MEC)", quantity: 1, unitPrice: 300 },
            { label: "Boutons / CTA personnalisés", quantity: 1, unitPrice: 400 },
          ],
        },
      },
    }),
    prisma.facture.create({
      data: {
        number: "F-2026-0008", clientId: c2.id, amount: 800, status: "payé", date: "02 mai 2026", due: "Réglée",
        payment: "Paiement à réception par virement.", legal: "TVA non applicable, art. 293 B du CGI.", userId: admin.id,
        lines: {
          create: [
            { label: "Forfait maintenance trimestriel", quantity: 1, unitPrice: 800 },
          ],
        },
      },
    }),
    prisma.facture.create({
      data: {
        number: "F-2026-0007", clientId: c5.id, amount: 1200, status: "impayé", date: "28 avr. 2026", due: "À réception",
        payment: "Paiement à réception par virement.", legal: "TVA non applicable, art. 293 B du CGI.", userId: admin.id,
        lines: {
          create: [
            { label: "Réparation site + mise à jour", quantity: 1, unitPrice: 1200 },
          ],
        },
      },
    }),
  ]);

  console.log("Seed completed successfully.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
