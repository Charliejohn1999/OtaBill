import { createHmac } from "node:crypto";
import { expect, request as requestFactory, test } from "@playwright/test";

const apiUrl = process.env.E2E_API_URL || "http://127.0.0.1:3001";
const webUrl = process.env.E2E_WEB_URL || "http://127.0.0.1:4173";

function fixture() {
  const raw = process.env.E2E_FIXTURE_JSON;
  if (!raw) throw new Error("E2E_FIXTURE_JSON absent : global-setup n'a pas provisionné la base isolée.");
  return JSON.parse(raw);
}

async function authenticatedApi(email, password) {
  const api = await requestFactory.newContext({
    baseURL: apiUrl,
    extraHTTPHeaders: { Origin: webUrl },
  });
  const login = await api.post("/api/auth/login", { data: { email, password } });
  expect(login.status(), await login.text()).toBe(200);
  return api;
}

async function json(response, status) {
  const body = await response.text();
  expect(response.status(), body).toBe(status);
  return body ? JSON.parse(body) : null;
}

function publicToken(secret, { userId, docType, docId, idempotencyKey }) {
  return createHmac("sha256", secret)
    .update(`${userId}\0${docType}\0${docId}\0${idempotencyKey}`)
    .digest("base64url");
}

test("parcours payant critique, isolation tenant et erreur QR contrôlée", async ({ page }) => {
  const { owner, outsider, password } = fixture();
  const ownerApi = await authenticatedApi(owner.email, password);
  const outsiderApi = await authenticatedApi(outsider.email, password);

  try {
    const client = await test.step("1. création d'un client suisse", async () => json(
      await ownerApi.post("/api/clients", {
        data: {
          name: "Client Playwright SA",
          email: "finance@client-playwright.test",
          addressLine1: "Rue du Rhône 10",
          postalCode: "1204",
          city: "Genève",
          country: "CH",
        },
      }),
      201,
    ));

    const quotePayload = {
      status: "accepté",
      amount: 1250,
      date: "13 juillet 2026",
      payment: "Paiement à 30 jours.",
      legal: "TVA non applicable — art. 10 LTVA.",
      clientId: client.id,
      lines: [{ label: "Audit Playwright", quantity: 5, unitPrice: 250, unit: "hour" }],
    };

    const quote = await test.step("2. création et autosave restent brouillon", async () => {
      const created = await json(await ownerApi.post("/api/devis", { data: quotePayload }), 201);
      expect(created.status).toBe("brouillon");
      const saved = await json(await ownerApi.put(`/api/devis/${created.id}`, {
        data: { ...quotePayload, version: created.version, subtitle: "Autosave E2E" },
      }), 200);
      expect(saved.status).toBe("brouillon");
      expect(saved.version).toBe(created.version + 1);
      return saved;
    });

    const invoice = await test.step("3. acceptation et conversion créent une facture brouillon", async () => {
      const transition = await json(await ownerApi.patch("/api/devis/bulk/status", {
        data: { ids: [quote.id], status: "accepté" },
      }), 200);
      expect(transition.updated[0].status).toBe("accepté");
      const conversion = await json(await ownerApi.post("/api/devis/bulk/convert", {
        data: { ids: [quote.id] },
      }), 200);
      expect(conversion.results).toHaveLength(1);
      expect(conversion.results[0].success).toBe(true);
      expect(conversion.results[0].facture.status).toBe("brouillon");
      return conversion.results[0].facture;
    });

    const issued = await test.step("4–5. émission explicite et PDF CHF avec QR", async () => {
      const first = await json(await ownerApi.post(`/api/factures/${invoice.id}/issue`), 200);
      expect(first.status).toBe("émise");
      expect(first.currency).toBe("CHF");
      expect(first.issuedAt).toBeTruthy();

      const replay = await json(await ownerApi.post(`/api/factures/${invoice.id}/issue`), 200);
      expect(replay.issuedAt).toBe(first.issuedAt);

      const pdf = await ownerApi.get(`/api/factures/${invoice.id}/pdf`);
      expect(pdf.status()).toBe(200);
      expect(pdf.headers()["content-type"]).toContain("application/pdf");
      const bytes = await pdf.body();
      expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
      expect(bytes.length).toBeGreaterThan(10_000);
      return first;
    });

    await test.step("8. un autre tenant ne peut lire ni PDF ni document", async () => {
      expect((await outsiderApi.get(`/api/factures/${invoice.id}`)).status()).toBe(404);
      expect((await outsiderApi.get(`/api/factures/${invoice.id}/pdf`)).status()).toBe(404);
    });

    const idempotencyKey = `e2e-send-${invoice.id}`;
    const email = await test.step("6. envoi email idempotent", async () => {
      const send = () => ownerApi.post(`/api/factures/${invoice.id}/send`, {
        headers: { "Idempotency-Key": idempotencyKey },
        data: { message: "Votre facture E2E est disponible." },
      });
      const first = await json(await send(), 200);
      const replay = await json(await send(), 200);
      expect(first.email.status).toBe("sent");
      expect(replay.email.id).toBe(first.email.id);
      const history = await json(await ownerApi.get(`/api/factures/${invoice.id}/emails`), 200);
      expect(history).toHaveLength(1);
      return first.email;
    });

    await test.step("7. le lien public ouvre le document réellement envoyé", async () => {
      expect(email.status).toBe("sent");
      const secret = process.env.PUBLIC_LINK_SECRET || "";
      expect(secret.length).toBeGreaterThanOrEqual(32);
      const token = publicToken(secret, {
        userId: owner.id,
        docType: "facture",
        docId: invoice.id,
        idempotencyKey,
      });
      await page.goto(`/p/${token}`);
      await expect(page.getByText(issued.number, { exact: true })).toBeVisible();
      await expect(page.getByText("Client Playwright SA", { exact: false })).toBeVisible();
      await expect(page.getByText("CHF", { exact: false }).first()).toBeVisible();
      await expect(page.getByRole("link", { name: "Télécharger le PDF" })).toBeVisible();
    });

    await test.step("9. création d'un avoir émis et plafonné", async () => {
      const result = await json(await ownerApi.post(`/api/factures/${invoice.id}/avoir`, {
        headers: { "Idempotency-Key": `e2e-credit-${invoice.id}` },
        data: { reason: "Correction totale E2E" },
      }), 201);
      expect(result.avoir.kind).toBe("CREDIT_NOTE");
      expect(result.avoir.status).toBe("émise");
      expect(result.avoir.amount).toBeLessThan(0);
    });

    await test.step("10. un QR invalide bloque proprement l'émission", async () => {
      const invalidClient = await json(await outsiderApi.post("/api/clients", {
        data: {
          name: "Client QR invalide",
          email: "invalid-qr@example.test",
          addressLine1: "Rue Test 2",
          postalCode: "1000",
          city: "Lausanne",
          country: "CH",
        },
      }), 201);
      const invalidInvoice = await json(await outsiderApi.post("/api/factures", {
        data: {
          status: "brouillon",
          amount: 100,
          clientId: invalidClient.id,
          lines: [{ label: "QR invalide", quantity: 1, unitPrice: 100, unit: "flat" }],
        },
      }), 201);
      const failed = await outsiderApi.post(`/api/factures/${invalidInvoice.id}/issue`);
      const failure = await json(failed, 422);
      expect(failure.issues.join(" ")).toMatch(/IBAN|QR-facture/);
      const unchanged = await json(await outsiderApi.get(`/api/factures/${invalidInvoice.id}`), 200);
      expect(unchanged.status).toBe("brouillon");
      expect(unchanged.issuedAt).toBeNull();
    });
  } finally {
    await ownerApi.dispose();
    await outsiderApi.dispose();
  }
});

// Régression : la fiche d'un client restait vide (ordre des hooks rompu une
// fois les données chargées). Aucun test n'ouvrait cet écran.
test("la fiche d'un client s'affiche depuis la liste", async ({ page }) => {
  const { owner, password } = fixture();
  const ownerApi = await authenticatedApi(owner.email, password);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  try {
    const client = await json(await ownerApi.post("/api/clients", {
      data: { name: "Fiche Visible SA", email: "contact@fiche-visible.test", city: "Lausanne", country: "CH" },
    }), 201);

    await page.goto("/connexion");
    await page.locator("#otb-auth-email").fill(owner.email);
    await page.locator("#otb-auth-password").fill(password);
    await page.getByRole("button", { name: "Se connecter", exact: true }).click();
    await expect(page.getByText("Vues rapides")).toBeVisible();

    await page.goto("/clients");
    await page.getByRole("button", { name: "Fiche Visible SA", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/clients/${client.id}$`));
    await expect(page.getByRole("button", { name: "Nouveau devis" }).first()).toBeVisible();
    await expect(page.getByText("contact@fiche-visible.test")).toBeVisible();

    // Sur un téléphone, la barre d'onglets recouvrait le pied des fenêtres :
    // « Enregistrer » était hors d'atteinte. Le clic échoue si elle revient.
    // Un particulier (audit de décembre 2026, SEC-04) : ni proposition de
    // site pendant la saisie, ni recherche de logo une fois la fiche créée.
    const lookups = [];
    page.on("request", (request) => {
      if (/\/api\/clients\/(site-suggestion|[^/]+\/logo\/fetch)/.test(request.url())) lookups.push(request.url());
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/clients");
    await page.getByRole("button", { name: "Nouveau client" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("switch").click();
    await dialog.getByLabel("Nom", { exact: true }).fill("Camille Particulier");
    await page.waitForTimeout(1200);
    const suggestionsWhileTyping = lookups.filter((url) => url.includes("site-suggestion")).length;
    await dialog.getByRole("button", { name: "Enregistrer" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Camille Particulier").first()).toBeVisible();
    const saved = (await json(await ownerApi.get("/api/clients"), 200)).find((row) => row.name === "Camille Particulier");
    expect(saved.isIndividual).toBe(true);
    await page.waitForTimeout(1200);
    expect(suggestionsWhileTyping).toBe(0);
    expect(lookups.filter((url) => url.includes(`/${saved.id}/logo/fetch`))).toEqual([]);
    expect(saved.logoSource).toBeNull();
    expect(errors).toEqual([]);
  } finally {
    await ownerApi.dispose();
  }
});
