/**
 * Live smoke test for the Swiss UID register PublicServices SOAP web service.
 *
 * Hits the REAL endpoint (https://www.uid-wse.admin.ch/V5.0/PublicServices.svc),
 * so it requires outbound network access and is intentionally NOT part of the
 * mocked unit-test suite (`npm run test` only runs `*.test.ts`). It is meant to
 * be run by hand from an environment that can reach admin.ch:
 *
 *     npm run test:uid-live
 *
 * It performs a real `Search` for a well-known company, then a real `GetByUID`,
 * prints the HTTP status, any SOAP fault, the number of companies received and
 * the normalized data, and confirms the key fields. No credentials are sent.
 */
import { SwissUidRegistryProvider, CompanyRegistryUnavailableError } from "../services/companyRegistry.js";

const SEARCH_TERM = process.argv[2] ?? "Nestlé";

function operationFromBody(init?: RequestInit): string {
  const action = new Headers(init?.headers).get("SOAPAction") ?? "";
  return action.split("/").pop()?.replace(/"$/, "") || "request";
}

function extractFaultString(xml: string): string | undefined {
  const match = /<(?:[\w.-]+:)?faultstring[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?faultstring>/i.exec(xml);
  if (match) return match[1].trim();
  return /<(?:[\w.-]+:)?Fault\b/i.test(xml) ? "SOAP fault (no faultstring)" : undefined;
}

// fetch wrapper that surfaces HTTP status and SOAP faults for the smoke output.
const loggingFetch: typeof fetch = async (input, init) => {
  const operation = operationFromBody(init);
  const response = await fetch(input, init);
  console.log(`  [${operation}] HTTP ${response.status} ${response.statusText}`);
  const fault = extractFaultString(await response.clone().text());
  if (fault) console.error(`  [${operation}] SOAP fault: ${fault}`);
  return response;
};

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

async function main() {
  const provider = new SwissUidRegistryProvider(loggingFetch);

  console.log(`\n== Search "${SEARCH_TERM}" ==`);
  const results = await provider.search(SEARCH_TERM, 5);
  console.log(`  Companies received: ${results.length}`);
  assert(results.length > 0, "Search returned at least one company");

  const first = results[0];
  console.log("  First normalized company:");
  console.log(JSON.stringify(first, null, 2).replace(/^/gm, "    "));
  assert(first.registryNumber, "first result has a UID");

  console.log(`\n== GetByUID ${first.registryNumber} ==`);
  const detail = await provider.get(first.registryNumber!);
  console.log("  Normalized organisation:");
  console.log(JSON.stringify(detail, null, 2).replace(/^/gm, "    "));

  assert(detail, "GetByUID returned an organisation");
  assert(detail.legalName, "legalName present");
  assert(detail.registryNumber, "UID present");
  assert(detail.address?.street, "street present");
  assert(detail.address?.postalCode, "postalCode present");
  assert(detail.address?.city, "city present");
  assert(detail.status, "status present");

  console.log("\nConfirmed fields:");
  console.log(`  raison sociale : ${detail.legalName}`);
  console.log(`  UID            : ${detail.registryNumber}`);
  console.log(`  rue            : ${detail.address?.street}`);
  console.log(`  code postal    : ${detail.address?.postalCode}`);
  console.log(`  ville          : ${detail.address?.city}`);
  console.log(`  statut         : ${detail.status}`);
  console.log("\nOK — UID register live smoke test passed.");
}

main().catch((error) => {
  if (error instanceof CompanyRegistryUnavailableError) {
    console.error(`\nUID register unavailable: ${error.message}`);
  } else {
    console.error("\nUID register live smoke test FAILED:", error);
  }
  process.exit(1);
});
