import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// La seed ne contient QUE des données fictives (identités, IBAN d'exemple
// officiel CH93…). Aucun mot de passe par défaut : le compte principal exige
// ADMIN_PASSWORD, le compte démo reçoit un mot de passe aléatoire affiché une
// seule fois (et n'est jamais créé en production). Ces deux comptes sont
// explicitement provisionnés par l'opérateur, donc leur email est considéré
// vérifié ; la seed ne modifie jamais un compte préexistant.

// Lignes de démo : quantités en millièmes, prix en centimes.
function demoLine(label: string, quantity: number, unitPrice: number, description?: string) {
  return {
    label,
    ...(description ? { description } : {}),
    quantityMilli: Math.round(quantity * 1000),
    unitPriceCts: Math.round(unitPrice * 100),
  };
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
  const hash1 = await bcrypt.hash(adminPassword, 12);

  const admin = await prisma.user.create({
    data: {
      email: adminEmail, passwordHash: hash1, name: "Alex Exemple", initials: "AE",
      emailVerified: true,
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
        emailVerified: true,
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

  // Les lignes d'un devis ne s'écrivent que sur un brouillon (garde-fou en
  // base) : chaque devis naît brouillon, son statut de démo est posé ensuite.
  const devisArr = await Promise.all([
    prisma.devis.create({
      data: {
        number: "D-2026-0014", clientId: c1.id, amountCts: 275000, status: "DRAFT" as const, date: "28 mai 2026",
        payment: "Paiement à réception par virement.", legal: "TVA non applicable, art. 293 B du CGI.",
        userId: admin.id,
        lines: {
          create: [
            demoLine("Audit & nouvelle arborescence", 1, 300),
            demoLine("Template Elementor sur-mesure", 1, 150),
            demoLine("Refonte des pages", 6, 100, "6 pages complètes"),
            demoLine("Migration du contenu existant", 1, 250),
            demoLine("Espace adhérent sécurisé", 1, 900),
            demoLine("Bannière promotionnelle", 1, 400),
          ],
        },
      },
    }),
    prisma.devis.create({
      data: {
        number: "D-2026-0013", clientId: c4.id, amountCts: 112000, status: "DRAFT" as const, date: "24 mai 2026",
        payment: "30% à la commande, solde à la livraison.", legal: "TVA non applicable, art. 293 B du CGI.",
        userId: admin.id,
        lines: {
          create: [
            demoLine("Maquette UI/UX (page d'accueil)", 1, 350),
            demoLine("Intégration responsive", 5, 100, "5 pages"),
            demoLine("Formulaire de contact + anti-spam", 1, 150),
            demoLine("Mise en ligne & configuration DNS", 1, 120),
          ],
        },
      },
    }),
    prisma.devis.create({
      data: {
        number: "D-2026-0012", clientId: c2.id, amountCts: 100000, status: "DRAFT" as const, date: "21 mai 2026",
        payment: "Audit à la commande, suivi facturé mensuellement.", legal: "TVA non applicable, art. 293 B du CGI.",
        userId: admin.id,
        lines: {
          create: [
            demoLine("Audit SEO technique & sémantique", 1, 450),
            demoLine("Optimisation on-page", 5, 80, "5 pages ciblées"),
            demoLine("Rapport de positionnement mensuel", 1, 150),
          ],
        },
      },
    }),
    prisma.devis.create({
      data: {
        number: "D-2026-0011", clientId: c6.id, amountCts: 112000, status: "DRAFT" as const, date: "19 mai 2026",
        payment: "30% à la commande, solde à la livraison.", legal: "TVA non applicable, art. 293 B du CGI.",
        userId: admin.id,
        lines: {
          create: [
            demoLine("Maquette UI/UX (page d'accueil)", 1, 350),
            demoLine("Intégration responsive", 5, 100, "5 pages"),
            demoLine("Formulaire de contact + anti-spam", 1, 150),
            demoLine("Mise en ligne & configuration DNS", 1, 120),
          ],
        },
      },
    }),
    prisma.devis.create({
      data: {
        number: "D-2026-0010", clientId: c3.id, amountCts: 18000, status: "DRAFT" as const, date: "12 mai 2026",
        payment: "Prélèvement mensuel, sans engagement.", legal: "TVA non applicable, art. 293 B du CGI.",
        userId: admin.id,
        lines: {
          create: [
            demoLine("Mises à jour cœur + extensions", 1, 90),
            demoLine("Sauvegardes quotidiennes hors-site", 1, 40),
            demoLine("Supervision sécurité & uptime", 1, 50),
          ],
        },
      },
    }),
    prisma.devis.create({
      data: {
        number: "D-2026-0009", clientId: c1.id, amountCts: 160000, status: "DRAFT" as const, date: "06 mai 2026",
        payment: "Paiement à réception par virement.", legal: "TVA non applicable, art. 293 B du CGI.",
        userId: admin.id,
        lines: {
          create: [
            demoLine("Espace pro + gestion des accès", 1, 900),
            demoLine("Template agenda (MEC)", 1, 300),
            demoLine("Boutons / CTA personnalisés", 1, 400),
          ],
        },
      },
    }),
  ]);

  const demoQuoteStatuses = ["ACCEPTED", "SENT", "SENT", "DRAFT", "REFUSED", "ACCEPTED"] as const;
  await Promise.all(devisArr.map((quote, index) => demoQuoteStatuses[index] === "DRAFT"
    ? quote
    : prisma.devis.update({ where: { id: quote.id }, data: { status: demoQuoteStatuses[index] } })));

  await Promise.all([
    prisma.facture.create({
      data: {
        number: "F-2026-0011", clientId: c1.id, devisId: devisArr[0].id, amountCts: 275000, status: "OVERDUE" as const, date: "29 mai 2026", due: "À réception",
        payment: "Paiement à réception par virement.", legal: "TVA non applicable, art. 293 B du CGI.", userId: admin.id,
        lines: {
          create: [
            demoLine("Audit & nouvelle arborescence", 1, 300),
            demoLine("Template Elementor sur-mesure", 1, 150),
            demoLine("Refonte des pages", 6, 100, "6 pages complètes"),
            demoLine("Migration du contenu existant", 1, 250),
            demoLine("Espace adhérent sécurisé", 1, 900),
            demoLine("Bannière promotionnelle", 1, 400),
          ],
        },
      },
    }),
    prisma.facture.create({
      data: {
        number: "F-2026-0010", clientId: c4.id, amountCts: 145000, status: "PAID" as const, date: "20 mai 2026", due: "Réglée",
        payment: "Paiement à réception par virement.", legal: "TVA non applicable, art. 293 B du CGI.", userId: admin.id,
        lines: {
          create: [
            demoLine("Forfait site vitrine complet", 1, 1450),
          ],
        },
      },
    }),
    prisma.facture.create({
      data: {
        number: "F-2026-0009", clientId: c1.id, devisId: devisArr[5].id, amountCts: 160000, status: "OVERDUE" as const, date: "08 mai 2026", due: "En retard",
        payment: "Paiement à réception par virement.", legal: "TVA non applicable, art. 293 B du CGI.", userId: admin.id,
        lines: {
          create: [
            demoLine("Espace pro + gestion des accès", 1, 900),
            demoLine("Template agenda (MEC)", 1, 300),
            demoLine("Boutons / CTA personnalisés", 1, 400),
          ],
        },
      },
    }),
    prisma.facture.create({
      data: {
        number: "F-2026-0008", clientId: c2.id, amountCts: 80000, status: "PAID" as const, date: "02 mai 2026", due: "Réglée",
        payment: "Paiement à réception par virement.", legal: "TVA non applicable, art. 293 B du CGI.", userId: admin.id,
        lines: {
          create: [
            demoLine("Forfait maintenance trimestriel", 1, 800),
          ],
        },
      },
    }),
    prisma.facture.create({
      data: {
        number: "F-2026-0007", clientId: c5.id, amountCts: 120000, status: "OVERDUE" as const, date: "28 avr. 2026", due: "À réception",
        payment: "Paiement à réception par virement.", legal: "TVA non applicable, art. 293 B du CGI.", userId: admin.id,
        lines: {
          create: [
            demoLine("Réparation site + mise à jour", 1, 1200),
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
