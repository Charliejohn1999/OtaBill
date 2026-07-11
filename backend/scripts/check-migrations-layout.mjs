// Garde-fou : empêche une migration Prisma d'atterrir hors du chemin reconnu
// (backend/prisma/migrations). Régression déjà vue (backend/backend/prisma/...).
// Exécuté en prebuild : casse le build (et donc l'image Docker) si violation.
import { readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd(); // = backend/ pendant le build
const errors = [];

// 1. Aucun sous-dossier "backend" parasite.
if (existsSync(join(root, "backend"))) {
  errors.push('Dossier parasite "backend/backend" détecté — migrations/prisma mal placés.');
}

// 2. Tout migration.sql doit vivre sous prisma/migrations/.
const allowedPrefix = join(root, "prisma", "migrations");
function scan(dir) {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "dist" || entry === ".git") continue;
    const full = join(dir, entry);
    let st;
    try { st = statSync(full); } catch { continue; }
    if (st.isDirectory()) scan(full);
    else if (entry === "migration.sql" && !full.startsWith(allowedPrefix)) {
      errors.push(`Migration hors chemin: ${full} (attendu sous ${allowedPrefix})`);
    }
  }
}
scan(root);

if (errors.length) {
  console.error("check-migrations-layout: ÉCHEC");
  for (const e of errors) console.error("  - " + e);
  process.exit(1);
}
console.log("check-migrations-layout: OK");
