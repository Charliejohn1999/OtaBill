import { expect, test } from "@playwright/test";

const webUrl = process.env.E2E_WEB_URL || "http://127.0.0.1:4173";
const headers = { Origin: webUrl };

function fixture() {
  const raw = process.env.E2E_FIXTURE_JSON;
  if (!raw) throw new Error("E2E_FIXTURE_JSON absent : global-setup n'a pas provisionné la base isolée.");
  return JSON.parse(raw);
}

async function json(response, status) {
  const body = await response.text();
  expect(response.status(), body).toBe(status);
  return body ? JSON.parse(body) : null;
}

// Audit de décembre 2026, TST-02 : les tests unitaires du frontend tournent
// sans navigateur, aucun écran n'y est monté. Une fiche client vide en
// production (un hook placé après un retour anticipé) était passée ainsi.
// Ce scénario ouvre chaque écran dans Chromium, sur un écran d'ordinateur puis
// de téléphone, et exige : le titre de l'écran, aucune exception, aucune
// erreur dans la console, aucune réponse 5xx. Une seule connexion.
//
// L'administration (second facteur), le consentement d'une application et la
// page publique d'un document ont leurs propres scénarios.

const VIEWPORTS = [
  { name: "ordinateur", size: { width: 1280, height: 800 } },
  { name: "téléphone", phone: true, size: { width: 390, height: 844 } },
];

const PUBLIC_SCREENS = [
  { path: "/", heading: /Devis, factures, relances/ },
  { path: "/inscription", heading: /inscriptions/i },
  { path: "/connexion", heading: "Bon retour !" },
];

// Ce que l'écran a fait de travers, et ses appels d'API encore en cours.
function watch(page) {
  const problems = [];
  const inFlight = new Set();
  const isApi = (request) => new URL(request.url()).pathname.startsWith("/api/");
  page.on("request", (request) => { if (isApi(request)) inFlight.add(request); });
  page.on("requestfinished", (request) => inFlight.delete(request));
  page.on("requestfailed", (request) => inFlight.delete(request));
  page.on("pageerror", (error) => problems.push(`exception : ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console : ${message.text()}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 500) problems.push(`HTTP ${response.status()} sur ${new URL(response.url()).pathname}`);
  });
  return { problems, inFlight };
}

async function open(page, { problems, inFlight }, screen, viewport, ignore = () => false) {
  await test.step(`${screen.path} (${viewport.name})`, async () => {
    problems.length = 0;
    await page.goto(screen.path);
    // Sur téléphone, l'éditeur occupe tout l'écran, sans la barre du haut qui
    // porte le titre : sa première section sert de repère.
    const title = viewport.phone && screen.phoneSection
      ? page.getByRole("heading", { level: 2, name: screen.phoneSection })
      : page.getByRole("heading", { level: 1, name: screen.heading });
    await expect(title.first()).toBeVisible();
    // Le titre vient de la barre du haut : un contenu propre à l'écran prouve
    // que l'écran lui-même s'est monté (la fiche client vide gardait son titre).
    if (screen.content) await expect(page.getByRole("main").getByText(screen.content).first()).toBeVisible();
    // Tous les appels d'API de l'écran sont allés au bout : aucun ne reste en
    // suspens (une réponse jamais lue gardait sa connexion ouverte), et leurs
    // erreurs ont eu le temps de remonter.
    await expect.poll(() => inFlight.size, { message: `appels d'API en cours sur ${screen.path}` }).toBe(0);
    await page.waitForTimeout(200);
    expect(problems.filter((problem) => !ignore(problem)), `${screen.path} sur ${viewport.name}`).toEqual([]);
  });
}

test("chaque écran s'ouvre sans erreur, sur ordinateur et sur téléphone", async ({ page }) => {
  const { owner, password } = fixture();
  const api = page.request;
  const watched = watch(page);

  // Sans session, l'application demande qui est connecté et reçoit 401 : c'est
  // la seule erreur de console attendue, et seulement avant la connexion.
  const anonymousProbe = (problem) => problem.startsWith("console :") && problem.includes("401");
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport.size);
    for (const screen of PUBLIC_SCREENS) await open(page, watched, screen, viewport, anonymousProbe);
  }

  await page.setViewportSize(VIEWPORTS[0].size);
  await page.goto("/connexion");
  await page.locator("#otb-auth-email").fill(owner.email);
  await page.locator("#otb-auth-password").fill(password);
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Que facturons-nous/ })).toBeVisible();

  // Un client, un devis et une facture en brouillon, pour ouvrir leurs écrans.
  const client = await json(await api.post("/api/clients", {
    headers,
    data: { name: "Tour des Écrans SA", email: "contact@tour-des-ecrans.test", addressLine1: "Rue du Test 5", postalCode: "1000", city: "Lausanne", country: "CH" },
  }), 201);
  const lines = [{ label: "Atelier tour des écrans", quantity: 2, unitPrice: 150, unit: "hour" }];
  const quote = await json(await api.post("/api/devis", {
    headers,
    data: { status: "brouillon", amount: 300, clientId: client.id, lines },
  }), 201);
  const invoice = await json(await api.post("/api/factures", {
    headers,
    data: { status: "brouillon", amount: 300, clientId: client.id, dueMode: "NET_30", lines },
  }), 201);

  const screens = [
    { path: "/", heading: /Que facturons-nous/ },
    { path: "/suivi", heading: "Suivi financier" },
    { path: "/clients", heading: "Clients" },
    { path: `/clients/${client.id}`, heading: "Fiche client", content: "contact@tour-des-ecrans.test" },
    { path: "/devis", heading: "Devis" },
    { path: "/devis/nouveau", heading: "Édition du devis", phoneSection: "Informations générales" },
    { path: `/devis/${quote.id}`, heading: "Édition du devis", phoneSection: "Informations générales" },
    { path: "/factures", heading: "Factures" },
    { path: "/factures/nouvelle", heading: "Édition de la facture", phoneSection: "Informations générales" },
    { path: `/factures/${invoice.id}`, heading: "Édition de la facture", phoneSection: "Informations générales" },
    { path: "/apparence", heading: "Apparence" },
    { path: "/reglages", heading: "Réglages" },
    { path: "/assistant", heading: "Otarie IA" },
    // Un compte sans rôle d'administrateur retombe sur le tableau de bord.
    { path: "/admin", heading: /Que facturons-nous/ },
  ];
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport.size);
    for (const screen of screens) await open(page, watched, screen, viewport);
  }
});
