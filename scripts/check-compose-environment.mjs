import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const sourceRoot = join(root, "backend", "src");
const compose = readFileSync(join(root, "docker-compose.yml"), "utf8");

function sourceFiles(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      if (["integration"].includes(name)) return [];
      return sourceFiles(path);
    }
    if (!name.endsWith(".ts") || name.endsWith(".test.ts") || name === "seed.ts") return [];
    return [path];
  });
}

const required = new Set();
for (const path of sourceFiles(sourceRoot)) {
  const source = readFileSync(path, "utf8");
  for (const match of source.matchAll(/process\.env\.([A-Z][A-Z0-9_]*)/g)) required.add(match[1]);
  if (path.endsWith("config.ts")) {
    for (const match of source.matchAll(/\benv\.([A-Z][A-Z0-9_]*)/g)) required.add(match[1]);
    for (const match of source.matchAll(/\b(?:bounded|positive\w*|requireProductionEnv)\("([A-Z][A-Z0-9_]*)"/g)) required.add(match[1]);
  }
}

const environmentBlock = compose.match(/environment:\s*&backend-environment([\s\S]*?)\n\s+networks:/)?.[1] || "";
const provided = new Set([...environmentBlock.matchAll(/^\s{6}([A-Z][A-Z0-9_]*):/gm)].map((match) => match[1]));
const missing = [...required].filter((name) => !provided.has(name)).sort();

if (missing.length) {
  console.error(`Variables backend lues mais absentes de Compose : ${missing.join(", ")}`);
  process.exit(1);
}
if (compose.includes("JWT_SECRET")) {
  console.error("JWT_SECRET est legacy et ne doit pas revenir dans Compose.");
  process.exit(1);
}
console.log(`Compose transmet les ${required.size} variables runtime backend détectées.`);
