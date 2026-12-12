import { expect, test } from "@playwright/test";

test("une panne du résumé laisse les clients accessibles et le nouvel essai reste ciblé", async ({ page }) => {
  const { owner, password } = JSON.parse(process.env.E2E_FIXTURE_JSON);
  let summaries = 0;
  let clients = 0;
  await page.route("**/api/dashboard/summary", (route) => {
    if (++summaries === 1) {
      return route.fulfill({ status: 503, json: { error: "Résumé indisponible" } });
    }
    return route.continue();
  });
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/clients") clients++;
  });
  await page.goto("/connexion");
  await page.locator("#otb-auth-email").fill(owner.email);
  await page.locator("#otb-auth-password").fill(password);
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  const error = page.getByText("Impossible de charger le tableau de bord");
  await expect(error).toBeVisible();
  await page.getByTitle("Clients", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Nouveau client" })).toBeVisible();
  await page.getByTitle("Tableau de bord", { exact: true }).click();
  const before = clients;
  const response = page.waitForResponse("**/api/dashboard/summary");
  await page.getByRole("button", { name: "Réessayer" }).click();
  expect((await response).status()).toBe(200);
  await expect(error).toBeHidden();
  await expect(page.getByRole("button", { name: "Nouveau devis" }).first()).toBeVisible();
  expect(summaries).toBe(2);
  expect(clients).toBe(before);
  await page.getByTitle("Se déconnecter").click();
  const login = page.getByRole("link", { name: "Se connecter", exact: true }).first();
  await expect(login).toBeVisible();
  expect((await page.request.get("/api/auth/me")).status()).toBe(401);
  await login.click();
  await expect(page.locator("#otb-auth-email")).toBeVisible();
});
