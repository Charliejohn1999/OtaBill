import { defineConfig } from "vitest/config";

// Tests de logique pure (pas de navigateur) : rapides, sans jsdom.
// Cible la logique qui a déjà régressé en prod (routing, TVA, QR, mapping API).
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.{js,jsx}"],
    // `npm run test:coverage` : mesure seulement, aucun seuil (audit de
    // décembre 2026, TST-03). Tous les fichiers de src comptent, y compris
    // ceux qu'aucun test ne charge : le chiffre dit ce qui reste à couvrir.
    coverage: {
      provider: "v8",
      include: ["src/**/*.{js,jsx}"],
      exclude: ["src/**/*.test.{js,jsx}"],
      reporter: ["text-summary"],
    },
  },
});
