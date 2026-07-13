import { randomBytes, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

export default async function globalSetup() {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const backend = path.join(root, "backend");
  const password = randomBytes(24).toString("base64url");
  const runId = randomUUID().replaceAll("-", "").slice(0, 16);
  const tsx = path.join(backend, "node_modules", ".bin", "tsx");

  const output = execFileSync(tsx, ["src/integration/e2eFixture.ts"], {
    cwd: backend,
    encoding: "utf8",
    env: {
      ...process.env,
      NODE_ENV: "test",
      E2E_FIXTURE: "1",
      E2E_FIXTURE_PASSWORD: password,
      E2E_FIXTURE_RUN_ID: runId,
    },
  });
  const lastLine = output.trim().split("\n").at(-1);
  if (!lastLine) throw new Error("La fixture E2E n'a retourné aucun identifiant.");

  const fixture = JSON.parse(lastLine);
  process.env.E2E_FIXTURE_JSON = JSON.stringify({ ...fixture, password });
}
