import { createHash, randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";

// Connexion d'une application par MCP, vue du navigateur : la demande survit
// à l'écran de connexion, l'utilisateur accorde la lecture seule, le client
// reçoit son code, lit les outils, puis perd l'accès dès la déconnexion dans
// les réglages. Le protocole lui-même est couvert, avec le client officiel,
// par backend/src/integration/mcp.integration.ts.

const REDIRECT = "http://127.0.0.1:53999/callback";

test("une application se connecte en lecture seule puis est déconnectée depuis les réglages", async ({ page, baseURL }) => {
  const { owner, password } = JSON.parse(process.env.E2E_FIXTURE_JSON);
  const api = page.request;

  const challenge = await api.post("/mcp", { data: { jsonrpc: "2.0", id: 1, method: "tools/list" } });
  expect(challenge.status()).toBe(401);
  expect(challenge.headers()["www-authenticate"]).toContain(`${baseURL}/.well-known/oauth-protected-resource/mcp`);
  const metadata = await (await api.get("/.well-known/oauth-authorization-server")).json();
  expect(metadata.authorization_endpoint).toBe(`${baseURL}/oauth/authorize`);

  const registration = await api.post(new URL(metadata.registration_endpoint).pathname, { data: { client_name: "Assistant E2E", redirect_uris: [REDIRECT] } });
  expect(registration.status()).toBe(201);
  const { client_id: clientId } = await registration.json();

  const verifier = randomBytes(40).toString("base64url");
  const query = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: REDIRECT,
    state: "etat-e2e",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    resource: `${baseURL}/mcp`,
  });

  // Le client « natif » n'existe pas : on intercepte son adresse de retour.
  await page.route("http://127.0.0.1:53999/**", (route) => route.fulfill({ status: 200, contentType: "text/plain", body: "ok" }));

  await page.goto(`/oauth/authorize?${query}`);
  await expect(page).toHaveURL(/\/connexion$/);
  await page.locator("#otb-auth-email").fill(owner.email);
  await page.locator("#otb-auth-password").fill(password);
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();

  // Le titre nomme la destination réelle du retour ; le nom que l'application
  // se donne est présenté comme déclaré, non vérifié (audit de décembre 2026, IA-05).
  await expect(page.getByRole("heading", { name: "Connecter une application de cet appareil à OtaBill ?" })).toBeVisible();
  await expect(page.getByText("« Assistant E2E » (nom déclaré, non vérifié)")).toBeVisible();
  await expect(page.getByText(owner.email)).toBeVisible();
  await expect(page.getByText("127.0.0.1:53999").first()).toBeVisible();
  // La création n'est jamais cochée d'avance.
  await expect(page.locator("#oauth-allow-creation")).toHaveAttribute("aria-checked", "false");
  await expect(page.locator("#oauth-allow-actions")).toHaveAttribute("aria-checked", "false");
  await page.locator("#oauth-allow-proposals").click();
  await expect(page.locator("#oauth-allow-proposals")).toHaveAttribute("aria-checked", "false");
  await page.getByRole("button", { name: "Autoriser" }).click();

  await page.waitForURL(/127\.0\.0\.1:53999\/callback/);
  const callback = new URL(page.url());
  expect(callback.searchParams.get("state")).toBe("etat-e2e");
  expect(callback.searchParams.get("iss")).toBe(baseURL);

  const token = await api.post(new URL(metadata.token_endpoint).pathname, {
    form: { grant_type: "authorization_code", code: callback.searchParams.get("code"), client_id: clientId, redirect_uri: REDIRECT, code_verifier: verifier },
  });
  expect(token.status()).toBe(200);
  const { access_token: accessToken, scope } = await token.json();
  expect(scope).toBe("otabill:read");

  const listTools = () => api.post("/mcp", { headers: { authorization: `Bearer ${accessToken}` }, data: { jsonrpc: "2.0", id: 2, method: "tools/list" } });
  const tools = (await (await listTools()).json()).result.tools;
  expect(tools).toHaveLength(7);
  expect(tools.every((tool) => tool.annotations.readOnlyHint)).toBe(true);

  await page.goto("/reglages");
  // La ligne montre le nom déclaré, la destination et l'échéance de la connexion.
  const row = page.locator(".otb-capps__row").filter({ hasText: "Assistant E2E" });
  await expect(row).toContainText("Lecture seule");
  await expect(row).toContainText("127.0.0.1:53999");
  await expect(row).toContainText("à relier le");
  await row.getByRole("button", { name: "Déconnecter" }).click();
  await expect(page.getByText("Assistant E2E", { exact: true })).toBeHidden();
  expect((await listTools()).status()).toBe(401);

  // Une demande dont l'adresse de retour est falsifiée n'est jamais suivie.
  query.set("redirect_uri", "https://evil.example/callback");
  await page.goto(`/oauth/authorize?${query}`);
  await expect(page.getByRole("heading", { name: "Connexion impossible" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Autoriser" })).toHaveCount(0);
});
