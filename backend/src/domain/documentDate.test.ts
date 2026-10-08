import assert from "node:assert/strict";
import test from "node:test";
import { formatDocumentDate } from "./documentDate.js";

test("formats the document date like the editor", () => {
  assert.equal(formatDocumentDate(new Date("2026-10-08T10:00:00Z")), "08 oct. 2026");
  assert.equal(formatDocumentDate(new Date("2026-02-01T10:00:00Z")), "01 fév. 2026");
  assert.equal(formatDocumentDate(new Date("2026-05-31T10:00:00Z")), "31 mai 2026");
});

test("uses the Europe/Zurich calendar day, not UTC", () => {
  // 23:30 UTC le 31 décembre = 00:30 le 1er janvier à Zurich.
  assert.equal(formatDocumentDate(new Date("2026-12-31T23:30:00Z")), "01 jan. 2027");
  // Heure d'été : 22:30 UTC = 00:30 le lendemain à Zurich.
  assert.equal(formatDocumentDate(new Date("2026-07-14T22:30:00Z")), "15 juil. 2026");
});
