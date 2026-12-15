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

// Audit de décembre 2026, MET-04 : un compte suisse resté en euros confirme sa
// devise une fois, puis corrige le brouillon créé avant, sans conversion.
// Une seule connexion (celle de l'écran) : les appels d'API passent par la
// session du navigateur, pour rester sous la limite de connexions par minute.
test("un compte suisse en euros confirme sa devise une fois et corrige un brouillon", async ({ page }) => {
  const { newcomer, password } = fixture();
  const api = page.request;
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/connexion");
  await page.locator("#otb-auth-email").fill(newcomer.email);
  await page.locator("#otb-auth-password").fill(password);
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();

  // La fenêtre s'ouvre : compte en euros sans document, le franc est proposé.
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Votre devise de facturation")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "CHF", exact: true })).toHaveAttribute("aria-pressed", "true");
  const before = await json(await api.get("/api/auth/me"), 200);
  expect(before.defaultCurrency).toBe("EUR");
  expect(before.countryCurrency).toBe("CHF");
  expect(before.currencyConfirmed).toBe(false);

  // Brouillon créé avant la confirmation : il naît dans la devise du compte.
  const client = await json(await api.post("/api/clients", {
    headers,
    data: { name: "Devise Confirmée SA", email: "contact@devise-confirmee.test", city: "Genève", country: "CH" },
  }), 201);
  const quote = await json(await api.post("/api/devis", {
    headers,
    data: {
      clientId: client.id,
      status: "brouillon",
      amount: 900,
      lines: [{ label: "Atelier", quantity: 1, unitPrice: 900, unit: "day" }],
    },
  }), 201);
  expect(quote.currency).toBe("EUR");

  // Rien n'a changé tant que la personne n'a pas confirmé ; elle peut choisir.
  await dialog.getByRole("button", { name: "EUR", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Facturer en EUR", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "CHF", exact: true }).click();
  await dialog.getByRole("button", { name: "Facturer en CHF", exact: true }).click();
  await expect(dialog).toHaveCount(0);

  const after = await json(await api.get("/api/auth/me"), 200);
  expect(after.defaultCurrency).toBe("CHF");
  expect(after.currencyConfirmed).toBe(true);

  // Une seule fois : elle ne revient pas au rechargement.
  await page.reload();
  await expect(page.getByText("Vues rapides")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Le brouillon d'avant est resté en euros : l'éditeur propose d'en changer.
  expect((await json(await api.get(`/api/devis/${quote.id}`), 200)).currency).toBe("EUR");
  await page.goto(`/devis/${quote.id}`);
  await expect(page.getByText("Brouillon en EUR")).toBeVisible();
  await page.getByRole("button", { name: "Passer en CHF", exact: true }).click();
  await expect(page.getByText("Brouillon passé en CHF")).toBeVisible();
  await expect.poll(async () => (await json(await api.get(`/api/devis/${quote.id}`), 200)).currency, { timeout: 15_000 }).toBe("CHF");

  // Le montant n'a pas été converti.
  expect((await json(await api.get(`/api/devis/${quote.id}`), 200)).amount).toBe(900);
  expect(errors).toEqual([]);
});
