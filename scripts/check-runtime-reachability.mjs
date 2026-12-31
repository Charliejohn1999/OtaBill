#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const forbiddenLegacyPaths = [
  "devisai-mvp.jsx",
  "backend/backend",
  "OtaBill Design System/Refonte landing page",
];
for (const path of forbiddenLegacyPaths) {
  if (existsSync(join(root, path))) {
    console.error(`Prototype/chemin dupliqué revenu dans le dépôt : ${path}`);
    process.exitCode = 1;
  }
}
const sourceRoot = join(root, "src");
const extensions = [".js", ".jsx", ".css"];
const files = [];

function walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (extensions.includes(extname(entry.name)) && !entry.name.includes(".test.")) files.push(path);
  }
}

walk(sourceRoot);
const known = new Set(files);

function resolveLocalImport(from, specifier) {
  const base = specifier.startsWith("@/")
    ? join(sourceRoot, specifier.slice(2))
    : specifier.startsWith(".")
      ? resolve(dirname(from), specifier)
      : null;
  if (!base) return null;

  const candidates = [
    base,
    ...extensions.map((extension) => `${base}${extension}`),
    ...extensions.map((extension) => join(base, `index${extension}`)),
  ];
  return candidates.find((candidate) => known.has(candidate)) || null;
}

const importPatterns = [
  /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g,
  /import\(['"]([^'"]+)['"]\)/g,
  /@import\s+(?:url\()?['"]([^'"]+)['"]/g,
];

const graph = new Map();
for (const file of files) {
  const source = readFileSync(file, "utf8");
  const dependencies = [];
  for (const pattern of importPatterns) {
    let match;
    while ((match = pattern.exec(source))) {
      const dependency = resolveLocalImport(file, match[1]);
      if (dependency) dependencies.push(dependency);
    }
  }
  graph.set(file, dependencies);
}

const reachable = new Set();
function visit(file) {
  if (reachable.has(file)) return;
  reachable.add(file);
  for (const dependency of graph.get(file) || []) visit(dependency);
}

visit(join(sourceRoot, "main.jsx"));
const unreachable = files.filter((file) => !reachable.has(file)).sort();

if (unreachable.length) {
  console.error("Fichiers runtime frontend inaccessibles depuis src/main.jsx :");
  for (const file of unreachable) console.error(`- ${relative(root, file)}`);
  process.exitCode = 1;
} else {
  console.log(`Reachability frontend vérifiée : ${reachable.size}/${files.length} fichiers runtime.`);
}

const backendRoot = join(root, "backend", "src");
const backendFiles = [];
function walkBackend(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      // `integration` : tests sur base réelle ; `testing` : simulations
      // partagées par les tests unitaires. Ni l'un ni l'autre n'est du runtime.
      if (entry.name !== "integration" && entry.name !== "testing") walkBackend(path);
    } else if (entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") && !entry.name.endsWith(".d.ts")) {
      backendFiles.push(path);
    }
  }
}

walkBackend(backendRoot);
const knownBackend = new Set(backendFiles);
function resolveBackendImport(from, specifier) {
  if (!specifier.startsWith(".")) return null;
  const base = resolve(dirname(from), specifier);
  const withoutJs = base.endsWith(".js") ? base.slice(0, -3) : base;
  return [base, withoutJs, `${withoutJs}.ts`, join(withoutJs, "index.ts")]
    .find((candidate) => knownBackend.has(candidate)) || null;
}

const backendGraph = new Map();
for (const file of backendFiles) {
  const source = readFileSync(file, "utf8");
  const dependencies = [];
  for (const pattern of importPatterns.slice(0, 2)) {
    let match;
    while ((match = pattern.exec(source))) {
      const dependency = resolveBackendImport(file, match[1]);
      if (dependency) dependencies.push(dependency);
    }
  }
  backendGraph.set(file, dependencies);
}

const reachableBackend = new Set();
function visitBackend(file) {
  if (reachableBackend.has(file)) return;
  reachableBackend.add(file);
  for (const dependency of backendGraph.get(file) || []) visitBackend(dependency);
}

visitBackend(join(backendRoot, "server.ts"));
visitBackend(join(backendRoot, "seed.ts"));
// Source des fixtures TVA, importée uniquement par les tests qui contrôlent
// son miroir SQL dans les migrations.
visitBackend(join(backendRoot, "countries", "vatSeed.ts"));
for (const file of backendFiles.filter((candidate) => dirname(candidate) === join(backendRoot, "scripts"))) {
  visitBackend(file);
}

const unreachableBackend = backendFiles.filter((file) => !reachableBackend.has(file)).sort();
if (unreachableBackend.length) {
  console.error("Fichiers runtime backend inaccessibles depuis les entrypoints déclarés :");
  for (const file of unreachableBackend) console.error(`- ${relative(root, file)}`);
  process.exitCode = 1;
} else {
  console.log(`Reachability backend vérifiée : ${reachableBackend.size}/${backendFiles.length} fichiers runtime.`);
}
