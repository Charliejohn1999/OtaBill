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

// Audit de décembre 2026, MET-03 : une facture n'a pas de numéro tant qu'elle
// est un brouillon ; il lui est attribué quand elle est émise, à l'écran.
// Régression couverte au passage : sur un écran de 1280 px, la liste des
// factures était vide (seuil d'affichage différent entre le script et la
// feuille de style). Une seule connexion, celle de l'écran.
test("une facture en brouillon n'a pas de numéro, l'émission à l'écran lui en donne un", async ({ page }) => {
  const { owner, password } = fixture();
  const api = page.request;
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/connexion");
  await page.locator("#otb-auth-email").fill(owner.email);
  await page.locator("#otb-auth-password").fill(password);
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  await expect(page.getByText("Vues rapides")).toBeVisible();

  const client = await json(await api.post("/api/clients", {
    headers,
    data: { name: "Numéro Émission SA", email: "contact@numero-emission.test", addressLine1: "Rue du Test 3", postalCode: "1000", city: "Lausanne", country: "CH" },
  }), 201);
  const draft = await json(await api.post("/api/factures", {
    headers,
    data: {
      status: "brouillon",
      amount: 640,
      clientId: client.id,
      dueMode: "NET_30",
      lines: [{ label: "Atelier numérotation", quantity: 4, unitPrice: 160, unit: "hour" }],
    },
  }), 201);
  expect(draft.number).toBeNull();

  // La liste et l'éditeur disent « Brouillon », jamais un numéro provisoire.
  await page.goto("/factures");
  await expect(page.getByText("Numéro Émission SA · Brouillon")).toBeVisible();
  await page.goto(`/factures/${draft.id}`);
  await expect(page.getByText("Attribué à l'émission")).toBeVisible();

  await page.getByRole("button", { name: "Émettre", exact: true }).first().click();
  await page.getByRole("button", { name: "Émettre seulement", exact: true }).click();
  // Le bandeau d'une facture émise remplace le formulaire modifiable.
  await expect(page.getByText("son contenu est définitif et son PDF est figé")).toBeVisible({ timeout: 30_000 });

  const issued = await json(await api.get(`/api/factures/${draft.id}`), 200);
  expect(issued.status).toBe("émise");
  expect(issued.number).toMatch(/^F-\d{4}-\d{4}$/);
  await expect(page.getByText(issued.number, { exact: true }).first()).toBeVisible();
  // Une facture émise n'a plus rien à enregistrer.
  await expect(page.getByText("Modifications non enregistrées")).toHaveCount(0);
  expect(errors).toEqual([]);
});
