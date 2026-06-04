export const INIT_CLIENTS = [
  { id: "c1", name: "CPTS Montreuil", type: "Santé", contact: "Dr. Hélène Vasseur", email: "contact@cpts-montreuil.fr", phone: "01 48 70 12 90", city: "Montreuil", color: "#0F529F" },
  { id: "c2", name: "Cabinet Dentaire Lemoine", type: "Santé", contact: "Marc Lemoine", email: "m.lemoine@dentaire-paris.fr", phone: "01 42 11 88 04", city: "Paris 11e", color: "#1A9E5F" },
  { id: "c3", name: "Atelier Céramique Lila", type: "Artisanat", contact: "Lila Bonnet", email: "hello@atelier-lila.fr", phone: "06 71 22 09 18", city: "Nantes", color: "#C2790B" },
  { id: "c4", name: "Studio Yoga Mandala", type: "Bien-être", contact: "Camille Roy", email: "camille@yoga-mandala.fr", phone: "06 09 55 14 73", city: "Bordeaux", color: "#9B5BE0" },
  { id: "c5", name: "Garage Pellerin", type: "Automobile", contact: "Théo Pellerin", email: "contact@garage-pellerin.fr", phone: "03 20 41 76 22", city: "Lille", color: "#D63B3B" },
  { id: "c6", name: "Boulangerie Mauvieux", type: "Commerce", contact: "Sophie Mauvieux", email: "s.mauvieux@gmail.com", phone: "04 78 03 51 60", city: "Lyon", color: "#5B57E0" },
];

export const INIT_TEMPLATES = [
  {
    id: "t1", name: "Site vitrine", icon: "🌐", tag: "Création",
    desc: "Site 5 pages responsive, design sur-mesure, formulaire de contact et mise en ligne.",
    lines: [
      { label: "Maquette UI/UX (page d'accueil)", unit: "forfait", qty: 1, price: 350 },
      { label: "Intégration responsive — 5 pages", unit: "page", qty: 5, price: 100 },
      { label: "Formulaire de contact + anti-spam", unit: "forfait", qty: 1, price: 150 },
      { label: "Mise en ligne & configuration DNS", unit: "forfait", qty: 1, price: 120 },
    ],
    options: [],
    payment: "30% à la commande, solde à la livraison.",
    legal: "TVA non applicable, art. 293 B du CGI.",
  },
  {
    id: "t2", name: "Refonte WordPress", icon: "🔄", tag: "Création",
    desc: "Audit, refonte design Elementor, migration de contenu et optimisation des performances.",
    lines: [
      { label: "Audit & nouvelle arborescence", unit: "forfait", qty: 1, price: 300 },
      { label: "Template Elementor sur-mesure", unit: "template", qty: 1, price: 150 },
      { label: "Refonte des pages", unit: "page", qty: 6, price: 100 },
      { label: "Migration du contenu existant", unit: "forfait", qty: 1, price: 250 },
    ],
    options: [
      { label: "Espace adhérent sécurisé + gestion des accès", price: 900 },
      { label: "Bannière / pop-up promotionnelle", price: 400 },
      { label: "Newsletter Brevo (config + template)", price: 600 },
    ],
    payment: "Paiement à réception par virement.",
    legal: "TVA non applicable, art. 293 B du CGI.",
  },
  {
    id: "t3", name: "Maintenance", icon: "🛠️", tag: "Récurrent",
    desc: "Forfait mensuel : mises à jour, sauvegardes, supervision sécurité et support prioritaire.",
    lines: [
      { label: "Mises à jour cœur + extensions", unit: "mois", qty: 1, price: 90 },
      { label: "Sauvegardes quotidiennes hors-site", unit: "mois", qty: 1, price: 40 },
      { label: "Supervision sécurité & uptime", unit: "mois", qty: 1, price: 50 },
    ],
    options: [],
    payment: "Prélèvement mensuel, sans engagement.",
    legal: "TVA non applicable, art. 293 B du CGI.",
  },
  {
    id: "t4", name: "SEO", icon: "📈", tag: "Récurrent",
    desc: "Audit SEO complet, optimisation on-page et suivi mensuel des positions.",
    lines: [
      { label: "Audit SEO technique & sémantique", unit: "forfait", qty: 1, price: 450 },
      { label: "Optimisation on-page", unit: "page", qty: 5, price: 80 },
      { label: "Rapport de positionnement mensuel", unit: "mois", qty: 1, price: 150 },
    ],
    options: [],
    payment: "Audit à la commande, suivi facturé mensuellement.",
    legal: "TVA non applicable, art. 293 B du CGI.",
  },
  {
    id: "t5", name: "Espace pro CPTS", icon: "🔐", tag: "Personnalisé",
    desc: "Modèle créé sur-mesure : espace professionnel de santé avec agenda et documents partagés.",
    lines: [
      { label: "Espace pro + gestion des accès", unit: "forfait", qty: 1, price: 900 },
      { label: "Template agenda (MEC)", unit: "forfait", qty: 1, price: 300 },
      { label: "Boutons / CTA personnalisés", unit: "forfait", qty: 1, price: 400 },
    ],
    options: [],
    payment: "Paiement à réception par virement.",
    legal: "TVA non applicable, art. 293 B du CGI.",
    custom: true,
  },
];

export const INIT_DEVIS = [
  { id: "D-2026-0014", clientId: "c1", tplId: "t2", amount: 2750, status: "accepté", date: "28 mai 2026", selectedOptions: [] },
  { id: "D-2026-0013", clientId: "c4", tplId: "t1", amount: 1120, status: "envoyé", date: "24 mai 2026", selectedOptions: [] },
  { id: "D-2026-0012", clientId: "c2", tplId: "t4", amount: 1000, status: "envoyé", date: "21 mai 2026", selectedOptions: [] },
  { id: "D-2026-0011", clientId: "c6", tplId: "t1", amount: 1120, status: "brouillon", date: "19 mai 2026", selectedOptions: [] },
  { id: "D-2026-0010", clientId: "c3", tplId: "t3", amount: 180, status: "refusé", date: "12 mai 2026", selectedOptions: [] },
  { id: "D-2026-0009", clientId: "c1", tplId: "t5", amount: 1600, status: "accepté", date: "06 mai 2026", selectedOptions: [] },
];

export const INIT_FACTURES = [
  { id: "F-2026-0011", clientId: "c1", fromDevis: "D-2026-0014", amount: 2750, status: "impayé", date: "29 mai 2026", due: "À réception" },
  { id: "F-2026-0010", clientId: "c4", fromDevis: "", amount: 1450, status: "payé", date: "20 mai 2026", due: "Réglée" },
  { id: "F-2026-0009", clientId: "c1", fromDevis: "D-2026-0009", amount: 1600, status: "impayé", date: "08 mai 2026", due: "En retard" },
  { id: "F-2026-0008", clientId: "c2", fromDevis: "", amount: 800, status: "payé", date: "02 mai 2026", due: "Réglée" },
  { id: "F-2026-0007", clientId: "c5", fromDevis: "D-2026-0005", amount: 1200, status: "impayé", date: "28 avr. 2026", due: "À réception" },
];

export const CHART = [
  { m: "Déc", v: 3200 }, { m: "Jan", v: 4100 }, { m: "Fév", v: 2800 },
  { m: "Mar", v: 5600 }, { m: "Avr", v: 4900 }, { m: "Mai", v: 7300 },
];

export const COLORS = ["#0F529F", "#1A9E5F", "#C2790B", "#9B5BE0", "#D63B3B", "#5B57E0", "#0891B2", "#DB2777", "#4F46E5", "#059669"];
export const ICONS = ["🌐", "🔄", "🛠️", "📈", "🔐", "📊", "🎨", "📦", "💻", "📱"];
