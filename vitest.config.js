import { defineConfig } from "vitest/config";

// Tests de logique pure (pas de navigateur) : rapides, sans jsdom.
// Cible la logique qui a déjà régressé en prod (routing, TVA, QR, mapping API).
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.{js,jsx}"],
  },
});
