import assert from "node:assert/strict";
import { generateKeyPairSync, createSign } from "node:crypto";
import test from "node:test";
import { buildGoogleAuthorizationUrl, verifyGoogleIdToken } from "./googleOAuth.js";

function withGoogleEnv(run: () => Promise<void> | void) {
  const previous = {
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI,
  };
  process.env.GOOGLE_CLIENT_ID = "client-id.test";
  process.env.GOOGLE_CLIENT_SECRET = "client-secret.test";
  process.env.GOOGLE_REDIRECT_URI = "http://localhost:3001/api/auth/google/callback";
  return Promise.resolve(run()).finally(() => {
    if (previous.GOOGLE_CLIENT_ID === undefined) delete process.env.GOOGLE_CLIENT_ID; else process.env.GOOGLE_CLIENT_ID = previous.GOOGLE_CLIENT_ID;
    if (previous.GOOGLE_CLIENT_SECRET === undefined) delete process.env.GOOGLE_CLIENT_SECRET; else process.env.GOOGLE_CLIENT_SECRET = previous.GOOGLE_CLIENT_SECRET;
    if (previous.GOOGLE_REDIRECT_URI === undefined) delete process.env.GOOGLE_REDIRECT_URI; else process.env.GOOGLE_REDIRECT_URI = previous.GOOGLE_REDIRECT_URI;
  });
}

function signedGoogleToken(payload: Record<string, unknown>) {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = publicKey.export({ format: "jwk" }) as Record<string, unknown>;
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT", kid: "kid-test" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${body}`);
  signer.end();
  const signature = signer.sign(privateKey, "base64url");
  return {
    token: `${header}.${body}.${signature}`,
    jwks: { keys: [{ ...jwk, kid: "kid-test", alg: "RS256", use: "sig" }] },
  };
}

test("buildGoogleAuthorizationUrl includes the expected OAuth parameters", async () => {
  await withGoogleEnv(() => {
    const url = new URL(buildGoogleAuthorizationUrl("state-test"));

    assert.equal(url.origin + url.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
    assert.equal(url.searchParams.get("client_id"), "client-id.test");
    assert.equal(url.searchParams.get("redirect_uri"), "http://localhost:3001/api/auth/google/callback");
    assert.equal(url.searchParams.get("response_type"), "code");
    assert.equal(url.searchParams.get("scope"), "openid email profile");
    assert.equal(url.searchParams.get("state"), "state-test");
  });
});

test("verifyGoogleIdToken validates the signature and returns a profile", async () => {
  await withGoogleEnv(async () => {
    const now = Math.floor(Date.now() / 1000);
    const { token, jwks } = signedGoogleToken({
      iss: "https://accounts.google.com",
      aud: "client-id.test",
      sub: "google-user-1",
      email: "USER@Example.com",
      email_verified: true,
      name: "Google User",
      picture: "https://example.com/avatar.png",
      exp: now + 600,
      iat: now,
    });
    const fetcher: typeof fetch = async () => new Response(JSON.stringify(jwks), { status: 200 });

    const profile = await verifyGoogleIdToken(token, fetcher);

    assert.deepEqual(profile, {
      providerUserId: "google-user-1",
      email: "user@example.com",
      emailVerified: true,
      name: "Google User",
      picture: "https://example.com/avatar.png",
    });
  });
});
