#!/usr/bin/env node
// Gate CI « npm audit » avec exceptions ciblées. Échoue sur toute vulnérabilité
// de sévérité >= --level, sauf les avis listés un par un (identifiant GHSA,
// paquet, justification, date d'expiration) dans le fichier d'exceptions.
// Une exception expirée ou un audit illisible font échouer le gate.
// Politique et exceptions en cours : docs/dependency-audit.md.
//
// Usage, depuis le dossier du package audité :
//   node ../scripts/npm-audit-gate.mjs --level moderate --exceptions npm-audit-exceptions.json
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const SEVERITIES = ["info", "low", "moderate", "high", "critical"];
const ADVISORY_ID = /^GHSA(-[a-z0-9]{4}){3}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function fail(message) {
  console.error(`Audit npm : ${message}`);
  process.exit(1);
}

function readArgs(argv) {
  const args = { level: "high", exceptions: null };
  for (let index = 0; index < argv.length; index += 2) {
    const [flag, value] = [argv[index], argv[index + 1]];
    if (flag === "--level") args.level = value;
    else if (flag === "--exceptions") args.exceptions = value;
    else fail(`option inconnue « ${flag} ».`);
  }
  if (!SEVERITIES.includes(args.level)) fail(`niveau invalide « ${args.level} » (${SEVERITIES.join(", ")}).`);
  return args;
}

function loadExceptions(path) {
  if (!path) return [];
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(resolve(path), "utf8"));
  } catch (error) {
    fail(`fichier d'exceptions illisible (${path}) : ${error.message}`);
  }
  if (!Array.isArray(parsed?.exceptions)) fail(`${path} doit contenir un tableau « exceptions ».`);
  for (const entry of parsed.exceptions) {
    if (!ADVISORY_ID.test(entry?.advisory ?? "")) fail(`exception sans identifiant GHSA valide : ${JSON.stringify(entry?.advisory)}.`);
    if (!entry.package || !entry.reason?.trim()) fail(`exception ${entry.advisory} : « package » et « reason » sont obligatoires.`);
    if (!ISO_DATE.test(entry.expires ?? "")) fail(`exception ${entry.advisory} : « expires » doit être une date AAAA-MM-JJ.`);
  }
  return parsed.exceptions;
}

function runAudit() {
  const result = spawnSync("npm", ["audit", "--json"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (result.error) fail(`impossible de lancer npm audit : ${result.error.message}`);
  let report;
  try {
    report = JSON.parse(result.stdout);
  } catch {
    fail(`sortie illisible (code ${result.status}) : ${String(result.stderr).trim().slice(0, 500)}`);
  }
  if (report.error) fail(`npm audit a échoué : ${report.error.summary || JSON.stringify(report.error)}`);
  if (!report.vulnerabilities || typeof report.vulnerabilities !== "object") fail("rapport sans section « vulnerabilities ».");
  return report;
}

// Un paquet qui dépend d'un paquet vulnérable est listé avec `via` = nom de
// paquet : il hérite de l'avis racine. Seuls les avis réels (objets) sont
// évalués, une fois chacun.
function collectAdvisories(report) {
  const advisories = new Map();
  for (const vulnerability of Object.values(report.vulnerabilities)) {
    for (const via of vulnerability.via ?? []) {
      if (!via || typeof via !== "object") continue;
      const id = String(via.url ?? "").split("/").pop() || `npm-${via.source}`;
      if (!advisories.has(id)) {
        advisories.set(id, { id, package: via.name, severity: via.severity, title: via.title });
      }
    }
  }
  return [...advisories.values()];
}

function severityRank(severity) {
  // Sévérité inconnue : traitée comme la plus haute (échec par défaut).
  return SEVERITIES.includes(severity) ? SEVERITIES.indexOf(severity) : SEVERITIES.length;
}

const { level, exceptions: exceptionsPath } = readArgs(process.argv.slice(2));
const exceptions = loadExceptions(exceptionsPath);
const advisories = collectAdvisories(runAudit());
const today = new Date().toISOString().slice(0, 10);
let blocking = 0;

for (const advisory of advisories) {
  if (severityRank(advisory.severity) < SEVERITIES.indexOf(level)) continue;
  const label = `[${advisory.severity}] ${advisory.package} ${advisory.id} — ${advisory.title}`;
  const exception = exceptions.find((entry) => entry.advisory === advisory.id && entry.package === advisory.package);
  if (!exception) {
    blocking += 1;
    console.error(`BLOQUANT  ${label}`);
  } else if (exception.expires < today) {
    blocking += 1;
    console.error(`EXPIRÉE   ${label} (exception échue le ${exception.expires} : réévaluer)`);
  } else {
    console.log(`EXCEPTION ${label} (acceptée jusqu'au ${exception.expires})`);
  }
}

for (const entry of exceptions) {
  if (!advisories.some((advisory) => advisory.id === entry.advisory)) {
    console.warn(`Exception devenue inutile, à retirer : ${entry.advisory} (${entry.package}).`);
  }
}

if (blocking > 0) fail(`${blocking} vulnérabilité(s) de niveau ${level} ou plus sans exception valide.`);
console.log(`Audit npm : aucune vulnérabilité bloquante (niveau ${level} ; ${advisories.length} avis, ${exceptions.length} exception(s) déclarée(s)).`);
