import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import { isTokenAuthenticatedPath } from "../app.js";
import { resolveMcpEnabled } from "../config.js";
import { hashOAuthToken } from "../services/oauth.js";
import { makeMcpRoutes } from "./mcp.js";
import { makeOAuthRoutes } from "./oauth.js";

const FRONTEND = "https://otabill.example";

async function build(prisma: any, enabled = true) {
  const app = Fastify({ logger: false });
  app.decorate("prisma", prisma);
  app.decorate("authenticate", async (_request: any, reply: any) => reply.code(401).send({ error: "Non authentifié." }));
  await app.register(makeOAuthRoutes({ enabled, frontendUrl: FRONTEND }));
  await app.register(makeMcpRoutes({ enabled, frontendUrl: FRONTEND, rateLimitMax: 3 }));
  await app.ready();
  return app;
}

function prismaWithToken(overrides: Record<string, unknown> = {}) {
  const record = {
    grantId: "grant-1",
    accessExpiresAt: new Date(Date.now() + 60_000),
    grant: { userId: "user-a", scope: "otabill:read", createdAt: new Date(), revokedAt: null, lastUsedAt: new Date(), client: { name: "Client" }, user: { status: "ACTIVE", emailVerified: true } },
    ...overrides,
  };
  return {
    oAuthToken: { findUnique: async ({ where }: any) => (where.accessHash === hashOAuthToken("good-token") ? record : null) },
    oAuthGrant: { update: async () => ({}) },
  };
}

const post = (app: any, token: string | null, payload: unknown = { jsonrpc: "2.0", id: 1, method: "ping" }, headers: Record<string, string> = {}) => app.inject({
  method: "POST", url: "/mcp", payload, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
});

test("MCP is closed by default in production and nothing is routed when disabled", async () => {
  assert.equal(resolveMcpEnabled({}, "production"), false);
  assert.equal(resolveMcpEnabled({}, "development"), true);
  assert.equal(resolveMcpEnabled({ MCP_ENABLED: "true" }, "production"), true);
  assert.throws(() => resolveMcpEnabled({ MCP_ENABLED: "yes" }, "production"));
  const app = await build({}, false);
  for (const url of ["/mcp", "/.well-known/oauth-protected-resource", "/.well-known/oauth-authorization-server", "/api/oauth/grants"]) {
    assert.equal((await app.inject({ url })).statusCode, 404, url);
  }
  assert.equal((await post(app, "good-token")).statusCode, 404);
  await app.close();
});

test("only the token-authenticated paths skip the session and origin guards", () => {
  for (const path of ["/mcp", "/mcp?x=1", "/api/oauth/token", "/api/oauth/register", "/api/oauth/revoke", "/.well-known/oauth-protected-resource/mcp", "/.well-known/oauth-authorization-server"]) {
    assert.equal(isTokenAuthenticatedPath(path), true, path);
  }
  for (const path of ["/api/oauth/authorize", "/api/oauth/grants", "/api/oauth/grants/1", "/api/oauth/token/extra", "/mcp/other", "/api/clients", "/api/mcp"]) {
    assert.equal(isTokenAuthenticatedPath(path), false, path);
  }
});

test("discovery documents describe the public URLs", async () => {
  const app = await build({});
  const resource = (await app.inject({ url: "/.well-known/oauth-protected-resource" })).json();
  assert.equal(resource.resource, `${FRONTEND}/mcp`);
  const server = (await app.inject({ url: "/.well-known/oauth-authorization-server" })).json();
  assert.equal(server.issuer, FRONTEND);
  assert.equal(server.authorization_endpoint, `${FRONTEND}/oauth/authorize`);
  assert.equal(server.token_endpoint, `${FRONTEND}/api/oauth/token`);
  assert.deepEqual(server.token_endpoint_auth_methods_supported, ["none"]);
  await app.close();
});

test("the MCP endpoint demands a valid, unexpired, unrevoked bearer token", async () => {
  const app = await build(prismaWithToken());
  const anonymous = await post(app, null);
  assert.equal(anonymous.statusCode, 401);
  assert.equal(anonymous.headers["www-authenticate"], `Bearer resource_metadata="${FRONTEND}/.well-known/oauth-protected-resource/mcp", scope="otabill:read otabill:propose otabill:write otabill:act"`);
  const wrong = await post(app, "bad-token");
  assert.equal(wrong.statusCode, 401);
  assert.match(String(wrong.headers["www-authenticate"]), /error="invalid_token"/);
  const good = await post(app, "good-token");
  assert.equal(good.statusCode, 200);
  assert.deepEqual(good.json(), { jsonrpc: "2.0", id: 1, result: {} });
  assert.equal(good.headers["cache-control"], "no-store");
  assert.equal((await post(app, "good-token", { jsonrpc: "2.0", method: "notifications/initialized" })).statusCode, 202);
  assert.equal((await post(app, "good-token", undefined, { "mcp-protocol-version": "1999-01-01" })).statusCode, 400);
  assert.equal((await post(app, "good-token")).statusCode, 429, "limite par autorisation");
  assert.equal((await app.inject({ url: "/mcp" })).statusCode, 405);
  await app.close();

  for (const overrides of [
    { accessExpiresAt: new Date(Date.now() - 1) },
    { grant: { userId: "user-a", scope: "otabill:read", createdAt: new Date(), revokedAt: new Date(), lastUsedAt: null, client: { name: "c" }, user: { status: "ACTIVE", emailVerified: true } } },
    { grant: { userId: "user-a", scope: "otabill:read", createdAt: new Date(), revokedAt: null, lastUsedAt: null, client: { name: "c" }, user: { status: "SUSPENDED", emailVerified: true } } },
    { grant: { userId: "user-a", scope: "otabill:read", createdAt: new Date(), revokedAt: null, lastUsedAt: null, client: { name: "c" }, user: { status: "ACTIVE", emailVerified: false } } },
    // IA-04 : une autorisation plus vieille que sa durée maximale ne vaut plus rien, même avec un jeton encore daté valide.
    { grant: { userId: "user-a", scope: "otabill:read", createdAt: new Date(Date.now() - 91 * 24 * 60 * 60 * 1000), revokedAt: null, lastUsedAt: null, client: { name: "c" }, user: { status: "ACTIVE", emailVerified: true } } },
  ]) {
    const closed = await build(prismaWithToken(overrides));
    assert.equal((await post(closed, "good-token")).statusCode, 401);
    await closed.close();
  }
});

test("client registration validates metadata and the token endpoint speaks OAuth errors", async () => {
  const created: any[] = [];
  const app = await build({
    oAuthAuthorizationCode: { deleteMany: async () => ({}), findUnique: async () => null },
    oAuthClient: { deleteMany: async () => ({}), create: async ({ data }: any) => { created.push(data); return { ...data, createdAt: new Date() }; } },
  });
  const register = (payload: unknown) => app.inject({ method: "POST", url: "/api/oauth/register", payload: payload as any });
  const ok = await register({ client_name: "Claude‮\nfake", redirect_uris: ["https://claude.ai/api/mcp/auth_callback"], client_uri: "http://insecure.example" });
  assert.equal(ok.statusCode, 201);
  assert.equal(ok.json().client_name, "Claude fake");
  assert.equal(ok.json().client_uri, undefined);
  assert.match(ok.json().client_id, /^otb_client_/);
  assert.equal((await register({ redirect_uris: ["javascript:alert(1)"] })).json().error, "invalid_redirect_uri");
  assert.equal((await register({ redirect_uris: [] })).json().error, "invalid_redirect_uri");
  assert.equal((await register({ redirect_uris: ["https://a.example/cb"], grant_types: ["client_credentials"] })).json().error, "invalid_client_metadata");

  const token = (body: string) => app.inject({ method: "POST", url: "/api/oauth/token", payload: body, headers: { "content-type": "application/x-www-form-urlencoded" } });
  assert.equal((await token("grant_type=password&username=a")).json().error, "unsupported_grant_type");
  assert.equal((await token("grant_type=authorization_code&code=nope&client_id=x&code_verifier=y")).json().error, "invalid_grant");
  assert.equal((await token("grant_type=authorization_code")).json().error, "invalid_request");
  assert.equal((await app.inject({ url: "/api/oauth/grants" })).statusCode, 401);
  await app.close();
});
