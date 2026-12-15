import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import {
  buildLoggerOptions,
  handleRequestError,
  inputLimitMessage,
  requestIdFromHeader,
  requestIdFromRequest,
  setRequestIdHeader,
} from "./requestContext.js";

async function withApp(app: FastifyInstance, run: (app: FastifyInstance) => Promise<void>) {
  try {
    await app.ready();
    await run(app);
  } finally {
    await app.close();
  }
}

test("request id accepts safe inbound values and rejects unsafe ones", () => {
  assert.equal(requestIdFromHeader(" req_123-abc.45:xyz "), "req_123-abc.45:xyz");
  assert.equal(requestIdFromHeader(["first", "second"]), "first");
  assert.equal(requestIdFromHeader("bad value"), null);
  assert.equal(requestIdFromHeader("x".repeat(129)), null);
  assert.equal(requestIdFromHeader(""), null);
});

test("logger options redact sensitive request data outside tests", () => {
  assert.equal(buildLoggerOptions("test"), false);

  const loggerOptions = buildLoggerOptions("production");
  assert.notEqual(loggerOptions, false);
  if (loggerOptions === false) return;

  assert.ok(loggerOptions.redact.paths.includes("req.headers.authorization"));
  assert.ok(loggerOptions.redact.paths.includes("req.headers.cookie"));
  assert.ok(loggerOptions.redact.paths.includes("body.password"));
  const sensitiveRequest = {
    method: "GET",
    url: "/p/private-token?email=person@example.test",
    headers: { cookie: "otabill_session=secret" },
  };
  const serialized = loggerOptions.serializers.req(sensitiveRequest);
  assert.deepEqual(serialized, { method: "GET" });
  assert.doesNotMatch(JSON.stringify(serialized), /private-token|person@example|secret/);
});

test("unhandled errors include the request id without exposing internals", async () => {
  const app = Fastify({ logger: false, genReqId: requestIdFromRequest });
  app.addHook("onRequest", setRequestIdHeader);
  app.setErrorHandler(handleRequestError);
  app.get("/boom", async () => {
    throw new Error("database exploded");
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "GET",
      url: "/boom",
      headers: { "x-request-id": "req-123" },
    });

    assert.equal(response.statusCode, 500);
    assert.equal(response.headers["x-request-id"], "req-123");
    assert.deepEqual(JSON.parse(response.body), { error: "Erreur interne.", requestId: "req-123" });
  });
});

test("an exceeded input limit is reported in French and names the field", async () => {
  const issue = (keyword: string, instancePath: string, limit: number) => [{ keyword, instancePath, params: { limit } }];
  assert.equal(inputLimitMessage(issue("maxLength", "/name", 200)), "Nom : 200 caractères au maximum.");
  assert.equal(inputLimitMessage(issue("maxLength", "/pdfSettings/footerText", 500)), "Pied de page : 500 caractères au maximum.");
  assert.equal(inputLimitMessage(issue("maxLength", "/lines/2/description", 5000)), `Ligne 3, description : ${new Intl.NumberFormat("fr-FR").format(5000)} caractères au maximum.`);
  assert.equal(inputLimitMessage(issue("maximum", "/lines/0/unitPrice", 10_000_000)), `Ligne 1, prix unitaire : ${new Intl.NumberFormat("fr-FR").format(10_000_000)} au maximum.`);
  // Champ inconnu, autre règle ou erreur sans détail : message d'origine.
  assert.equal(inputLimitMessage(issue("maxLength", "/internalField", 10)), null);
  assert.equal(inputLimitMessage(issue("enum", "/name", 3)), null);
  assert.equal(inputLimitMessage(undefined), null);

  const app = Fastify({ logger: false, genReqId: requestIdFromRequest });
  app.setErrorHandler(handleRequestError);
  app.post("/clients", { schema: { body: { type: "object", required: ["name"], properties: { name: { type: "string", maxLength: 5 }, kind: { type: "string", enum: ["a"] } } } } }, async () => ({ ok: true }));
  await withApp(app, async () => {
    const tooLong = await app.inject({ method: "POST", url: "/clients", payload: { name: "trop long" } });
    assert.equal(tooLong.statusCode, 400);
    assert.equal(JSON.parse(tooLong.body).error, "Nom : 5 caractères au maximum.");
    const other = await app.inject({ method: "POST", url: "/clients", payload: { name: "ok", kind: "b" } });
    assert.equal(other.statusCode, 400);
    assert.equal(JSON.parse(other.body).error, "body/kind must be equal to one of the allowed values");
  });
});
