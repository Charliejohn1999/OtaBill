import assert from "node:assert/strict";
import test from "node:test";
import { resolveAdminSecondFactor, resolveAiLimits, resolveAttachmentStorageBackend, resolveCommercialEmailAddress, resolveCorsOrigin, resolveEmailFrom, resolveRegistrationMode, validateEmailConfiguration } from "./config.js";

test("CORS origin falls back to localhost outside production", () => {
  assert.equal(resolveCorsOrigin({}, "development"), "http://localhost:5173");
  assert.equal(resolveCorsOrigin({ CORS_ORIGIN: "   " }, "test"), "http://localhost:5173");
});

test("CORS origin is required in production", () => {
  assert.throws(
    () => resolveCorsOrigin({}, "production"),
    /CORS_ORIGIN environment variable is required in production/,
  );
  assert.throws(
    () => resolveCorsOrigin({ CORS_ORIGIN: "   " }, "production"),
    /CORS_ORIGIN environment variable is required in production/,
  );
});

test("CORS origin cannot be wildcard in production", () => {
  assert.throws(
    () => resolveCorsOrigin({ CORS_ORIGIN: "*" }, "production"),
    /CORS_ORIGIN must not be '\*' in production/,
  );
});

test("CORS origin trims explicit configured values", () => {
  assert.equal(resolveCorsOrigin({ CORS_ORIGIN: " https://otabill.com " }, "production"), "https://otabill.com");
});

test("registration is closed by default in production and open only when explicit", () => {
  assert.equal(resolveRegistrationMode({}, "production"), "closed");
  assert.equal(resolveRegistrationMode({}, "development"), "open");
  assert.equal(resolveRegistrationMode({ REGISTRATION_MODE: "open" }, "production"), "open");
  assert.equal(resolveRegistrationMode({ REGISTRATION_MODE: " closed " }, "development"), "closed");
  assert.throws(
    () => resolveRegistrationMode({ REGISTRATION_MODE: "invite" }, "production"),
    /REGISTRATION_MODE/,
  );
});

test("production requires a real email provider", () => {
  assert.throws(
    () => validateEmailConfiguration({ PUBLIC_LINK_SECRET: "x".repeat(32) }, "production"),
    /RESEND_API_KEY or POSTMARK_SERVER_TOKEN/,
  );
});

test("production requires a strong public-link secret", () => {
  assert.throws(
    () => validateEmailConfiguration({ RESEND_API_KEY: "re_key" }, "production"),
    /PUBLIC_LINK_SECRET/,
  );
  assert.throws(
    () => validateEmailConfiguration({ RESEND_API_KEY: "re_key", PUBLIC_LINK_SECRET: "too-short" }, "production"),
    /PUBLIC_LINK_SECRET/,
  );
  assert.throws(
    () => validateEmailConfiguration({ RESEND_API_KEY: "re_key", PUBLIC_LINK_SECRET: "CHANGE_ME_32_RANDOM_CHARACTERS_MINIMUM" }, "production"),
    /PUBLIC_LINK_SECRET/,
  );
});

test("a valid production email configuration is accepted", () => {
  assert.deepEqual(
    validateEmailConfiguration({ POSTMARK_SERVER_TOKEN: "pm-token", PUBLIC_LINK_SECRET: "s".repeat(32) }, "production"),
    { providerConfigured: true, publicLinkSecret: "s".repeat(32) },
  );
});

test("development can use the non-delivering mailer and fallback link secret", () => {
  assert.deepEqual(validateEmailConfiguration({}, "development"), {
    providerConfigured: false,
    publicLinkSecret: "development-only-public-link-secret",
  });
});

test("attachment storage stays on the verified PostgreSQL backend", () => {
  assert.equal(resolveAttachmentStorageBackend({}), "postgres");
  assert.equal(resolveAttachmentStorageBackend({ ATTACHMENT_STORAGE_BACKEND: " postgres " }), "postgres");
  assert.throws(
    () => resolveAttachmentStorageBackend({ ATTACHMENT_STORAGE_BACKEND: "r2" }),
    /must not be enabled before migration verification/,
  );
});

test("AI timeout, output tokens and rate limits are bounded", () => {
  assert.deepEqual(resolveAiLimits({ AI_TIMEOUT_MS: "30000", AI_MAX_OUTPUT_TOKENS: "800", AI_RATE_LIMIT_MAX: "10" }), {
    aiTimeoutMs: 30_000, aiMaxOutputTokens: 800, aiRateLimitMax: 10,
  });
  assert.deepEqual(resolveAiLimits({ AI_TIMEOUT_MS: "999999", AI_MAX_OUTPUT_TOKENS: "999999", AI_RATE_LIMIT_MAX: "0" }), {
    aiTimeoutMs: 60_000, aiMaxOutputTokens: 1_400, aiRateLimitMax: 20,
  });
});

test("the conversational assistant is off without a key and defaults to a bounded effort", async () => {
  const { resolveAiChat } = await import("./config.js");
  assert.deepEqual(resolveAiChat({}, "test"), {
    aiChatProvider: "anthropic", anthropicApiKey: "", deepseekApiKey: "", deepseekBaseUrl: "https://api.deepseek.com",
    deepseekAllowed: true, aiChatModel: "claude-opus-5-5", aiChatEffort: "medium",
  });
  assert.equal(resolveAiChat({ AI_CHAT_EFFORT: "max" }).aiChatEffort, "medium");
  assert.equal(resolveAiChat({ AI_CHAT_EFFORT: "LOW", ANTHROPIC_API_KEY: " k " }).anthropicApiKey, "k");
});

test("the chat provider follows the configured key unless set explicitly", async () => {
  const { resolveAiChat } = await import("./config.js");
  const deepseek = resolveAiChat({ DEEPSEEK_API_KEY: "d" });
  assert.equal(deepseek.aiChatProvider, "deepseek");
  assert.equal(deepseek.aiChatModel, "deepseek-chat");
  assert.equal(resolveAiChat({ DEEPSEEK_API_KEY: "d", ANTHROPIC_API_KEY: "a" }).aiChatProvider, "anthropic");
  assert.equal(resolveAiChat({ DEEPSEEK_API_KEY: "d", ANTHROPIC_API_KEY: "a", AI_CHAT_PROVIDER: "deepseek" }).aiChatProvider, "deepseek");
  assert.equal(resolveAiChat({ DEEPSEEK_BASE_URL: "https://proxy.test/" }).deepseekBaseUrl, "https://proxy.test");
});

test("SEC-04 DeepSeek stays a test provider: production needs a written opt-in", async () => {
  const { resolveAiChat } = await import("./config.js");
  assert.equal(resolveAiChat({ DEEPSEEK_API_KEY: "d" }, "development").deepseekAllowed, true);
  assert.equal(resolveAiChat({ DEEPSEEK_API_KEY: "d" }, "production").deepseekAllowed, false);
  assert.equal(resolveAiChat({ DEEPSEEK_API_KEY: "d", AI_CHAT_DEEPSEEK_PRODUCTION: "true" }, "production").deepseekAllowed, false);
  assert.equal(resolveAiChat({ DEEPSEEK_API_KEY: "d", AI_CHAT_DEEPSEEK_PRODUCTION: " 1 " }, "production").deepseekAllowed, true);
});

// MAIL-04 (audit de décembre 2026) : l'expéditeur par défaut de Docker Compose
// était l'adresse d'essai du fournisseur.
test("production refuses to start without a real sender address", () => {
  assert.throws(() => resolveEmailFrom({}, "production"), /EMAIL_FROM environment variable is required in production/);
  assert.throws(() => resolveEmailFrom({ EMAIL_FROM: "   " }, "production"), /EMAIL_FROM environment variable is required in production/);
  assert.throws(() => resolveEmailFrom({ EMAIL_FROM: "OtaBill <onboarding@resend.dev>" }, "production"), /test address/);
  assert.throws(() => resolveEmailFrom({ EMAIL_FROM: "onboarding@RESEND.dev" }, "production"), /test address/);
  assert.throws(() => resolveEmailFrom({ EMAIL_FROM: "OtaBill" }, "production"), /valid sender address/);
  assert.equal(resolveEmailFrom({ EMAIL_FROM: " OtaBill <no-reply@mail.otabill.com> " }, "production"), "OtaBill <no-reply@mail.otabill.com>");
  assert.equal(resolveEmailFrom({ EMAIL_FROM: "no-reply@mail.otabill.com" }, "production"), "no-reply@mail.otabill.com");
});

test("development keeps a default sender, even when Compose passes an empty value", () => {
  assert.equal(resolveEmailFrom({}, "development"), "OtaBill <no-reply@otabill.com>");
  assert.equal(resolveEmailFrom({ EMAIL_FROM: "" }, "test"), "OtaBill <no-reply@otabill.com>");
  assert.equal(resolveEmailFrom({ EMAIL_FROM: "OtaBill <onboarding@resend.dev>" }, "development"), "OtaBill <onboarding@resend.dev>");
});

test("the commercial sender follows the system sender's domain and is never a test address in production", () => {
  assert.equal(resolveCommercialEmailAddress("OtaBill <no-reply@mail.otabill.com>", {}, "production"), "documents@mail.otabill.com");
  assert.equal(resolveCommercialEmailAddress("OtaBill <no-reply@mail.otabill.com>", { COMMERCIAL_EMAIL_ADDRESS: "" }, "production"), "documents@mail.otabill.com");
  assert.equal(resolveCommercialEmailAddress("x@a.ch", { COMMERCIAL_EMAIL_ADDRESS: "devis@b.ch" }, "production"), "devis@b.ch");
  assert.throws(() => resolveCommercialEmailAddress("x@a.ch", { COMMERCIAL_EMAIL_ADDRESS: "onboarding@resend.dev" }, "production"), /COMMERCIAL_EMAIL_ADDRESS/);
});

test("SEC-09 the admin second factor is always required in production", () => {
  assert.equal(resolveAdminSecondFactor({}, "production"), true);
  assert.equal(resolveAdminSecondFactor({}, "development"), true);
  assert.equal(resolveAdminSecondFactor({ ADMIN_SECOND_FACTOR: "required" }, "production"), true);
  assert.equal(resolveAdminSecondFactor({ ADMIN_SECOND_FACTOR: " OFF " }, "development"), false);
  assert.throws(() => resolveAdminSecondFactor({ ADMIN_SECOND_FACTOR: "off" }, "production"), /cannot be turned off in production/);
  assert.throws(() => resolveAdminSecondFactor({ ADMIN_SECOND_FACTOR: "maybe" }, "development"));
});
