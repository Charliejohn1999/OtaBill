import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";

function fixture() {
  const raw = process.env.E2E_FIXTURE_JSON;
  if (!raw) throw new Error("E2E_FIXTURE_JSON absent : global-setup n'a pas provisionné la base isolée.");
  return JSON.parse(raw);
}

// Le code qu'afficherait une application d'authentification (RFC 6238).
const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function totp(secret, step) {
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of secret.replace(/\s/g, "")) {
    value = (value << 5) | BASE32.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", Buffer.from(bytes)).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

// Audit de décembre 2026, SEC-09 : l'administration ne s'ouvre qu'après un
// code d'application d'authentification. Une seule connexion ; les appels
// d'API passent par la session du navigateur.
test("l'administration se configure avec un second facteur avant de montrer un seul compte", async ({ page }) => {
  const { admin, owner, password } = fixture();
  const api = page.request;
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/connexion");
  await page.locator("#otb-auth-email").fill(admin.email);
  await page.locator("#otb-auth-password").fill(password);
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  await expect(page.getByText("Vues rapides")).toBeVisible();
  await page.goto("/admin");

  // Mot de passe seul : ni l'écran ni l'API ne montrent de compte.
  await expect(page.getByRole("heading", { name: "Protéger l'administration" })).toBeVisible();
  await expect(page.locator(".otb-admin__table")).toHaveCount(0);
  const closed = await api.get("/api/admin/users");
  expect(closed.status()).toBe(403);
  expect((await closed.json()).code).toBe("ADMIN_SECOND_FACTOR_SETUP");

  await page.getByLabel("Mot de passe de votre compte").fill(password);
  await page.getByRole("button", { name: "Continuer" }).click();

  // Code QR et clé, puis le code que l'application afficherait.
  await expect(page.getByRole("img", { name: "Code QR à scanner avec l'application d'authentification" })).toBeVisible();
  const secret = (await page.locator(".otb-asec__key-value").innerText()).replace(/\s/g, "");
  expect(secret).toMatch(/^[A-Z2-7]{32}$/);
  await page.getByLabel("Code à six chiffres").fill(totp(secret, Math.floor(Date.now() / 30_000)));
  await page.getByRole("button", { name: "Activer" }).click();

  // Codes de secours : l'ouverture attend qu'ils soient rangés.
  await expect(page.getByRole("heading", { name: "Gardez vos codes de secours" })).toBeVisible();
  await expect(page.locator(".otb-asec__codes li")).toHaveCount(10);
  const open = page.getByRole("button", { name: "Ouvrir l'administration" });
  await expect(open).toBeDisabled();
  await page.getByText("J'ai mis ces codes en lieu sûr").click();
  await open.click();

  // Administration ouverte : comptes, journal, et l'API suit.
  await expect(page.locator(".otb-admin__table").first().getByText(owner.email)).toBeVisible();
  // La ligne la plus récente du journal (une base réutilisée en garde d'autres).
  await expect(page.locator(".otb-alog").getByText("Double authentification activée").first()).toBeVisible();
  await expect(page.getByText("Double authentification active", { exact: true })).toBeVisible();
  expect((await api.get("/api/admin/users")).status()).toBe(200);
  expect(errors).toEqual([]);
});
