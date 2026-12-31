import assert from "node:assert/strict";
import test from "node:test";
import { adminSecurityEmail } from "./adminSecurityEmails.js";

test("SEC-09 security notices say what happened, when, and what to do if it was someone else", () => {
  const at = new Date("2026-12-15T18:20:00.000Z");
  const enabled = adminSecurityEmail("enabled", at);
  assert.equal(enabled.subject, "Double authentification de l'administration activée");
  assert.match(enabled.text, /activée le 15\.12\.2026 à 19:20/);
  const removed = adminSecurityEmail("removed", at);
  assert.match(removed.text, /retirée le 15\.12\.2026 à 19:20/);
  const locked = adminSecurityEmail("locked", at);
  assert.equal(locked.subject, "Codes erronés sur l'administration d'OtaBill");
  assert.match(locked.text, /fermée pendant une heure/);
  for (const mail of [enabled, removed, locked]) {
    assert.match(mail.text, /Ce n'est pas vous : quelqu'un connaît votre mot de passe/);
    assert.doesNotMatch(mail.subject, /[\r\n]/);
  }
});
