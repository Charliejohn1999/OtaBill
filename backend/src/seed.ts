import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  let adminUser;

  const existingUsers = await prisma.user.count();
  if (existingUsers === 0) {
    const hash1 = await bcrypt.hash(process.env.ADMIN_PASSWORD || "otabill2026", 12);
    const hash2 = await bcrypt.hash("demo123456", 12);
    const users = await Promise.all([
      prisma.user.create({ data: { email: "charles@otarie.studio", passwordHash: hash1, name: "Charles Sarfati", initials: "CS", company: "Otarie Studio · EI" } }),
      prisma.user.create({ data: { email: "demo@otabill.com", passwordHash: hash2, name: "Utilisateur Demo", initials: "UD", company: "Demo Corp" } }),
    ]);
    adminUser = users[0];
    console.log("Users seeded.");
  } else {
    adminUser = await prisma.user.findFirst({ orderBy: { createdAt: "asc" } });
  }

  if (!adminUser) {
    console.log("No user found, skipping data seed.");
    return;
  }

  const existing = await prisma.client.count();
  if (existing > 0) {
    console.log("Data already seeded, skipping.");
    return;
  }

  const uid = adminUser.id;

  const clients = await Promise.all([
    prisma.client.create({ data: { name: "CPTS Montreuil", type: "Santé", contact: "Dr. Hélène Vasseur", email: "contact@cpts-montreuil.fr", phone: "01 48 70 12 90", city: "Montreuil", color: "#0F529F", userId: uid } }),
    prisma.client.create({ data: { name: "Cabinet Dentaire Lemoine", type: "Santé", contact: "Marc Lemoine", email: "m.lemoine@dentaire-paris.fr", phone: "01 42 11 88 04", city: "Paris 11e", color: "#1A9E5F", userId: uid } }),
    prisma.client.create({ data: { name: "Atelier Céramique Lila", type: "Artisanat", contact: "Lila Bonnet", email: "hello@atelier-lila.fr", phone: "06 71 22 09 18", city: "Nantes", color: "#C2790B", userId: uid } }),
    prisma.client.create({ data: { name: "Studio Yoga Mandala", type: "Bien-être", contact: "Camille Roy", email: "camille@yoga-mandala.fr", phone: "06 09 55 14 73", city: "Bordeaux", color: "#9B5BE0", userId: uid } }),
    prisma.client.create({ data: { name: "Garage Pellerin", type: "Automobile", contact: "Théo Pellerin", email: "contact@garage-pellerin.fr", phone: "03 20 41 76 22", city: "Lille", color: "#D63B3B", userId: uid } }),
    prisma.client.create({ data: { name: "Boulangerie Mauvieux", type: "Commerce", contact: "Sophie Mauvieux", email: "s.mauvieux@gmail.com", phone: "04 78 03 51 60", city: "Lyon", color: "#5B57E0", userId: uid } }),
  ]);

  const [c1, c2, c3, c4, c5, c6] = clients;

  const templates = await Promise.all([
    prisma.template.create({
      data: {
        name: "Site vitrine", icon: "🌐", tag: "Création",
        description: "Site 5 pages responsive, design sur-mesure, formulaire de contact et mise en ligne.",
        options: [],
        payment: "30% à la commande, solde à la livraison.",
        legal: "TVA non applicable, art. 293 B du CGI.",
        userId: uid,
        lines: {
          create: [
            { label: "Maquette UI/UX (page d'accueil)", unit: "forfait", quantity: 1, unitPrice: 350 },
            { label: "Intégration responsive — 5 pages", unit: "page", quantity: 5, unitPrice: 100 },
            { label: "Formulaire de contact + anti-spam", unit: "forfait", quantity: 1, unitPrice: 150 },
            { label: "Mise en ligne & configuration DNS", unit: "forfait", quantity: 1, unitPrice: 120 },
          ],
        },
      },
    }),
    prisma.template.create({
      data: {
        name: "Refonte WordPress", icon: "🔄", tag: "Création",
        description: "Audit, refonte design Elementor, migration de contenu et optimisation des performances.",
        options: [
          { label: "Espace adhérent sécurisé + gestion des accès", price: 900 },
          { label: "Bannière / pop-up promotionnelle", price: 400 },
          { label: "Newsletter Brevo (config + template)", price: 600 },
        ],
        payment: "Paiement à réception par virement.",
        legal: "TVA non applicable, art. 293 B du CGI.",
        userId: uid,
        lines: {
          create: [
            { label: "Audit & nouvelle arborescence", unit: "forfait", quantity: 1, unitPrice: 300 },
            { label: "Template Elementor sur-mesure", unit: "template", quantity: 1, unitPrice: 150 },
            { label: "Refonte des pages", unit: "page", quantity: 6, unitPrice: 100 },
            { label: "Migration du contenu existant", unit: "forfait", quantity: 1, unitPrice: 250 },
          ],
        },
      },
    }),
    prisma.template.create({
      data: {
        name: "Maintenance", icon: "🛠️", tag: "Récurrent",
        description: "Forfait mensuel : mises à jour, sauvegardes, supervision sécurité et support prioritaire.",
        options: [],
        payment: "Prélèvement mensuel, sans engagement.",
        legal: "TVA non applicable, art. 293 B du CGI.",
        userId: uid,
        lines: {
          create: [
            { label: "Mises à jour cœur + extensions", unit: "mois", quantity: 1, unitPrice: 90 },
            { label: "Sauvegardes quotidiennes hors-site", unit: "mois", quantity: 1, unitPrice: 40 },
            { label: "Supervision sécurité & uptime", unit: "mois", quantity: 1, unitPrice: 50 },
          ],
        },
      },
    }),
    prisma.template.create({
      data: {
        name: "SEO", icon: "📈", tag: "Récurrent",
        description: "Audit SEO complet, optimisation on-page et suivi mensuel des positions.",
        options: [],
        payment: "Audit à la commande, suivi facturé mensuellement.",
        legal: "TVA non applicable, art. 293 B du CGI.",
        userId: uid,
        lines: {
          create: [
            { label: "Audit SEO technique & sémantique", unit: "forfait", quantity: 1, unitPrice: 450 },
            { label: "Optimisation on-page", unit: "page", quantity: 5, unitPrice: 80 },
            { label: "Rapport de positionnement mensuel", unit: "mois", quantity: 1, unitPrice: 150 },
          ],
        },
      },
    }),
    prisma.template.create({
      data: {
        name: "Espace pro CPTS", icon: "🔐", tag: "Personnalisé",
        description: "Modèle créé sur-mesure : espace professionnel de santé avec agenda et documents partagés.",
        options: [],
        payment: "Paiement à réception par virement.",
        legal: "TVA non applicable, art. 293 B du CGI.",
        custom: true,
        userId: uid,
        lines: {
          create: [
            { label: "Espace pro + gestion des accès", unit: "forfait", quantity: 1, unitPrice: 900 },
            { label: "Template agenda (MEC)", unit: "forfait", quantity: 1, unitPrice: 300 },
            { label: "Boutons / CTA personnalisés", unit: "forfait", quantity: 1, unitPrice: 400 },
          ],
        },
      },
    }),
  ]);

  const [t1, t2, t3, t4, t5] = templates;

  const devisArr = await Promise.all([
    prisma.devis.create({ data: { number: "D-2026-0014", clientId: c1.id, templateId: t2.id, amount: 2750, status: "accepté", date: "28 mai 2026", selectedOptions: [], userId: uid } }),
    prisma.devis.create({ data: { number: "D-2026-0013", clientId: c4.id, templateId: t1.id, amount: 1120, status: "envoyé", date: "24 mai 2026", selectedOptions: [], userId: uid } }),
    prisma.devis.create({ data: { number: "D-2026-0012", clientId: c2.id, templateId: t4.id, amount: 1000, status: "envoyé", date: "21 mai 2026", selectedOptions: [], userId: uid } }),
    prisma.devis.create({ data: { number: "D-2026-0011", clientId: c6.id, templateId: t1.id, amount: 1120, status: "brouillon", date: "19 mai 2026", selectedOptions: [], userId: uid } }),
    prisma.devis.create({ data: { number: "D-2026-0010", clientId: c3.id, templateId: t3.id, amount: 180, status: "refusé", date: "12 mai 2026", selectedOptions: [], userId: uid } }),
    prisma.devis.create({ data: { number: "D-2026-0009", clientId: c1.id, templateId: t5.id, amount: 1600, status: "accepté", date: "06 mai 2026", selectedOptions: [], userId: uid } }),
  ]);

  await Promise.all([
    prisma.facture.create({ data: { number: "F-2026-0011", clientId: c1.id, devisId: devisArr[0].id, amount: 2750, status: "impayé", date: "29 mai 2026", due: "À réception", userId: uid } }),
    prisma.facture.create({ data: { number: "F-2026-0010", clientId: c4.id, amount: 1450, status: "payé", date: "20 mai 2026", due: "Réglée", userId: uid } }),
    prisma.facture.create({ data: { number: "F-2026-0009", clientId: c1.id, devisId: devisArr[5].id, amount: 1600, status: "impayé", date: "08 mai 2026", due: "En retard", userId: uid } }),
    prisma.facture.create({ data: { number: "F-2026-0008", clientId: c2.id, amount: 800, status: "payé", date: "02 mai 2026", due: "Réglée", userId: uid } }),
    prisma.facture.create({ data: { number: "F-2026-0007", clientId: c5.id, amount: 1200, status: "impayé", date: "28 avr. 2026", due: "À réception", userId: uid } }),
  ]);

  console.log("Seed completed successfully.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
