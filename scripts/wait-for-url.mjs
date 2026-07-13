#!/usr/bin/env node

const [url, rawTimeout = "60000"] = process.argv.slice(2);
if (!url) {
  console.error("Usage: node scripts/wait-for-url.mjs <url> [timeout-ms]");
  process.exit(2);
}

const timeoutMs = Number(rawTimeout);
const deadline = Date.now() + (Number.isFinite(timeoutMs) ? timeoutMs : 60_000);
let lastError = "aucune réponse";

while (Date.now() < deadline) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3_000) });
    if (response.ok) {
      console.log(`${url} prêt (${response.status}).`);
      process.exit(0);
    }
    lastError = `HTTP ${response.status}`;
  } catch (error) {
    lastError = error instanceof Error ? error.message : String(error);
  }
  await new Promise((resolve) => setTimeout(resolve, 500));
}

console.error(`${url} indisponible après ${timeoutMs} ms : ${lastError}`);
process.exit(1);
