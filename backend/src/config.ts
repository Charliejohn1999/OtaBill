import "dotenv/config";

export function pdfBackupUrl(value?: string) {
  if (!value?.trim()) return undefined;
  const url = new URL(value.trim());
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("PDF_BACKUP_URL must be an HTTP(S) base URL");
  }
  return url.href.replace(/\/+$/, "");
}

const nodeEnv = process.env.NODE_ENV ?? "development";

function requireProductionEnv(name: string) {
  const value = process.env[name];
  if (nodeEnv === "production" && !value) {
    throw new Error(`${name} environment variable is required in production`);
  }
  return value;
}

export function resolveCorsOrigin(env: NodeJS.ProcessEnv = process.env, environment = nodeEnv) {
  const value = env.CORS_ORIGIN?.trim();

  if (environment === "production") {
    if (!value) {
      throw new Error("CORS_ORIGIN environment variable is required in production");
    }
    if (value === "*") {
      throw new Error("CORS_ORIGIN must not be '*' in production");
    }
  }

  return value || "http://localhost:5173";
}

export type RegistrationMode = "open" | "closed";

export function resolveRegistrationMode(
  env: NodeJS.ProcessEnv = process.env,
  environment = nodeEnv,
): RegistrationMode {
  const value = env.REGISTRATION_MODE?.trim().toLowerCase();
  if (!value) return environment === "production" ? "closed" : "open";
  if (value !== "open" && value !== "closed") {
    throw new Error("REGISTRATION_MODE must be either 'open' or 'closed'");
  }
  return value;
}

requireProductionEnv("DATABASE_URL");

export function validateEmailConfiguration(env: NodeJS.ProcessEnv = process.env, environment = nodeEnv) {
  const providerConfigured = Boolean(env.RESEND_API_KEY?.trim() || env.POSTMARK_SERVER_TOKEN?.trim());
  if (environment === "production" && !providerConfigured) {
    throw new Error("RESEND_API_KEY or POSTMARK_SERVER_TOKEN is required in production");
  }
  const publicLinkSecret = env.PUBLIC_LINK_SECRET?.trim();
  if (environment === "production" && (
    !publicLinkSecret
    || publicLinkSecret.length < 32
    || /^CHANGE_ME/i.test(publicLinkSecret)
  )) {
    throw new Error("PUBLIC_LINK_SECRET must be a non-placeholder random secret of at least 32 characters in production");
  }
  return { providerConfigured, publicLinkSecret: publicLinkSecret || "development-only-public-link-secret" };
}

const emailConfiguration = validateEmailConfiguration();

const DEFAULT_EMAIL_FROM = "OtaBill <no-reply@otabill.com>";

function senderAddress(from: string) {
  const match = from.match(/<([^>]+)>/);
  return (match ? match[1] : from).trim();
}

// Adresses d'essai des fournisseurs : acceptées seulement vers l'adresse du
// compte, donc inutilisables pour de vrais destinataires.
const PROVIDER_TEST_SENDER = /@resend\.dev$/i;

// Expéditeur des e-mails système (audit de décembre 2026, MAIL-04). En
// production il doit être configuré, sur un domaine vérifié : avec l'adresse
// d'essai du fournisseur, une réinitialisation de mot de passe ne part vers
// personne d'autre que le titulaire du compte d'envoi. Le backend refuse donc
// de démarrer plutôt que de perdre ces e-mails en silence.
export function resolveEmailFrom(env: NodeJS.ProcessEnv = process.env, environment = nodeEnv) {
  const value = env.EMAIL_FROM?.trim();
  if (environment !== "production") return value || DEFAULT_EMAIL_FROM;
  if (!value) {
    throw new Error("EMAIL_FROM environment variable is required in production (sender of system e-mails, on your verified domain)");
  }
  const address = senderAddress(value);
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(address)) {
    throw new Error("EMAIL_FROM must contain a valid sender address in production, for example \"OtaBill <no-reply@your-domain>\"");
  }
  if (PROVIDER_TEST_SENDER.test(address)) {
    throw new Error("EMAIL_FROM must not be the e-mail provider's test address in production: use an address on your verified domain");
  }
  return value;
}

export function resolveCommercialEmailAddress(emailFrom: string, env: NodeJS.ProcessEnv = process.env, environment = nodeEnv) {
  const value = env.COMMERCIAL_EMAIL_ADDRESS?.trim() || `documents@${emailDomain(emailFrom)}`;
  if (environment === "production" && PROVIDER_TEST_SENDER.test(value)) {
    throw new Error("COMMERCIAL_EMAIL_ADDRESS must not be the e-mail provider's test address in production: use an address on your verified domain");
  }
  return value;
}

const emailFrom = resolveEmailFrom();

const sessionTtlDays = (() => {
  const value = Number(process.env.SESSION_TTL_DAYS);
  return Number.isFinite(value) && value > 0 ? value : 30;
})();

// Durée de vie maximale d'une session, comptée depuis la connexion et que
// l'activité ne prolonge pas (audit de décembre 2026, SEC-05). SESSION_TTL_DAYS
// reste le délai d'inactivité : la plus courte des deux échéances s'applique.
const sessionMaxAgeDays = (() => {
  const value = Number(process.env.SESSION_MAX_AGE_DAYS);
  return Number.isFinite(value) && value > 0 ? value : 30;
})();

function positiveEnvNumber(name: string, fallback: number) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function positiveIntegerEnvNumber(name: string, fallback: number) {
  const value = Number(process.env[name]);
  return Number.isSafeInteger(value) && value > 0 ? value : fallback;
}

export function resolveAiLimits(env: NodeJS.ProcessEnv = process.env) {
  const bounded = (name: string, fallback: number, minimum: number, maximum: number) => {
    const value = Number(env[name]);
    return Number.isSafeInteger(value) && value >= minimum && value <= maximum ? value : fallback;
  };
  return {
    aiTimeoutMs: bounded("AI_TIMEOUT_MS", 60_000, 1_000, 120_000),
    aiMaxOutputTokens: bounded("AI_MAX_OUTPUT_TOKENS", 1_400, 64, 4_096),
    aiRateLimitMax: bounded("AI_RATE_LIMIT_MAX", 20, 1, 100),
  };
}

// Otarie conversationnelle : fournisseur hébergé (Anthropic ou DeepSeek). Sans
// clé, le chat répond « non configuré » au lieu d'échouer au démarrage. Sans
// AI_CHAT_PROVIDER explicite, le fournisseur dont la clé est présente est pris.
//
// DeepSeek traite et stocke les données en Chine : il est réservé aux essais
// (audit de décembre 2026, SEC-04). En production il ne sert qu'avec un
// accord explicite, AI_CHAT_DEEPSEEK_PRODUCTION=1 ; sinon Otarie reste
// éteinte et le déploiement s'arrête avant (scripts/check-ai-provider.sh).
export function resolveAiChat(env: NodeJS.ProcessEnv = process.env, environment = nodeEnv) {
  const effort = env.AI_CHAT_EFFORT?.trim().toLowerCase();
  const anthropicApiKey = env.ANTHROPIC_API_KEY?.trim() || "";
  const deepseekApiKey = env.DEEPSEEK_API_KEY?.trim() || "";
  const requested = env.AI_CHAT_PROVIDER?.trim().toLowerCase();
  const aiChatProvider: "anthropic" | "deepseek" = requested === "anthropic" || requested === "deepseek"
    ? requested
    : (!anthropicApiKey && deepseekApiKey ? "deepseek" : "anthropic");
  return {
    aiChatProvider,
    anthropicApiKey,
    deepseekApiKey,
    deepseekBaseUrl: env.DEEPSEEK_BASE_URL?.trim().replace(/\/$/, "") || "https://api.deepseek.com",
    deepseekAllowed: environment !== "production" || env.AI_CHAT_DEEPSEEK_PRODUCTION?.trim() === "1",
    aiChatModel: env.AI_CHAT_MODEL?.trim() || (aiChatProvider === "deepseek" ? "deepseek-chat" : "claude-opus-5-5"),
    aiChatEffort: (["low", "medium", "high"].includes(effort ?? "") ? effort : "medium") as "low" | "medium" | "high",
  };
}

// Plafonds d'usage par compte (audit de décembre 2026, SEC-03, IA-02). Zéro
// retire un plafond ; le compteur continue de compter.
export function resolveUsageLimits(env: NodeJS.ProcessEnv = process.env) {
  const whole = (name: string, fallback: number) => {
    const raw = env[name]?.trim();
    const value = Number(raw);
    return raw && Number.isSafeInteger(value) && value >= 0 ? value : fallback;
  };
  const amount = (name: string) => {
    const raw = env[name]?.trim();
    const value = Number(raw);
    return raw && Number.isFinite(value) && value >= 0 ? value : undefined;
  };
  return {
    // E-mails de documents (envois, relances) par compte et par jour.
    emailDailyLimit: whole("EMAIL_DAILY_LIMIT", 100),
    // Messages envoyés à Otarie IA (fournisseur hébergé, facturé au jeton).
    aiChatDailyLimit: whole("AI_CHAT_DAILY_LIMIT", 150),
    aiChatMonthlyLimit: whole("AI_CHAT_MONTHLY_LIMIT", 2000),
    // Budget mensuel estimé par compte, en dollars.
    aiChatMonthlyBudgetUsd: amount("AI_CHAT_MONTHLY_BUDGET_USD") ?? 50,
    aiChatPriceInputUsdPerMTok: amount("AI_CHAT_PRICE_INPUT_USD_PER_MTOK"),
    aiChatPriceOutputUsdPerMTok: amount("AI_CHAT_PRICE_OUTPUT_USD_PER_MTOK"),
    // Recherches web payantes (Brave Search) pour retrouver le site d'un client.
    webSearchDailyLimit: whole("WEB_SEARCH_DAILY_LIMIT", 60),
    webSearchMonthlyLimit: whole("WEB_SEARCH_MONTHLY_LIMIT", 600),
    // Recherches de site ou de logo (pages chargées par le serveur).
    siteLookupDailyLimit: whole("SITE_LOOKUP_DAILY_LIMIT", 300),
    // Connexion MCP, par connexion et par jour : écritures (brouillons,
    // corrections), puis émissions et envois confirmés depuis l'aperçu.
    mcpWriteDailyLimit: whole("MCP_WRITE_DAILY_LIMIT", 300),
    mcpActDailyLimit: whole("MCP_ACT_DAILY_LIMIT", 50),
  };
}

export function resolveAttachmentStorageBackend(env: NodeJS.ProcessEnv = process.env) {
  const backend = env.ATTACHMENT_STORAGE_BACKEND?.trim().toLowerCase() || "postgres";
  if (backend !== "postgres") {
    throw new Error(
      "ATTACHMENT_STORAGE_BACKEND currently supports only 'postgres'; R2 must not be enabled before migration verification",
    );
  }
  return backend as "postgres";
}

// Connexion MCP : fermée par défaut en production (comme l'inscription), pour
// que l'ouverture d'un accès par jeton reste une décision explicite.
export function resolveMcpEnabled(env: NodeJS.ProcessEnv = process.env, environment = nodeEnv) {
  const value = env.MCP_ENABLED?.trim().toLowerCase();
  if (!value) return environment !== "production";
  if (!["1", "true", "0", "false"].includes(value)) {
    throw new Error("MCP_ENABLED must be 'true' or 'false'");
  }
  return value === "1" || value === "true";
}

// Second facteur de l'administration (audit de décembre 2026, SEC-09) :
// toujours exigé en production. Hors production, `ADMIN_SECOND_FACTOR=off`
// l'écarte pour le développement local.
export function resolveAdminSecondFactor(env: NodeJS.ProcessEnv = process.env, environment = nodeEnv) {
  const value = env.ADMIN_SECOND_FACTOR?.trim().toLowerCase();
  if (!value || value === "required") return true;
  if (value !== "off") throw new Error("ADMIN_SECOND_FACTOR must be 'required' or 'off'");
  if (environment === "production") throw new Error("ADMIN_SECOND_FACTOR cannot be turned off in production");
  return false;
}

// Surveillance des sauvegardes (audit de décembre 2026, INF-02). Les services
// de sauvegarde écrivent la date de leur dernier succès dans un volume d'état
// que Compose monte en lecture seule dans le backend. Sans ce dossier
// (développement, tests), rien n'est surveillé.
export function resolveBackupWatch(env: NodeJS.ProcessEnv = process.env) {
  return {
    statusDir: env.BACKUP_STATUS_DIR?.trim() ?? "",
    offsiteExpected: (env.BACKUP_OFFSITE_EXPECTED?.trim() || "1") !== "0",
    restoreExpected: (env.RESTORE_CHECK_ENABLED?.trim() || "1") !== "0",
  };
}

// Fichiers gardés dans PostgreSQL (MAIL-05) : au-delà de ce volume,
// l'administration signale que la migration vers un stockage objet
// (docs/storage.md) est à lancer. 0 retire le signal.
export function resolveFileStorageAlertBytes(env: NodeJS.ProcessEnv = process.env) {
  const raw = env.FILE_STORAGE_ALERT_MB?.trim();
  const megabytes = raw ? Number(raw) : 2048;
  if (!Number.isFinite(megabytes) || megabytes < 0) throw new Error("FILE_STORAGE_ALERT_MB must be a number of megabytes, 0 or more");
  return Math.round(megabytes * 1024 * 1024);
}

// Ollama ne sert qu'au brief de secours, proposé quand aucun fournisseur d'IA
// hébergé n'est configuré. `OLLAMA_ENABLED=0` dit qu'il n'est pas démarré sur
// ce serveur (INF-03) : les routes qui en dépendent répondent sans l'appeler.
export function resolveOllamaEnabled(env: NodeJS.ProcessEnv = process.env) {
  return (env.OLLAMA_ENABLED?.trim() || "1") !== "0";
}

function firstCorsOrigin(origin: string) {
  if (origin === "*") return "http://localhost:5173";
  return origin.split(",")[0]?.trim() || "http://localhost:5173";
}

// Extrait le domaine d'un en-tête From (« Nom <local@domaine> » ou « local@domaine »).
function emailDomain(from: string) {
  const match = from.match(/<([^>]+)>/);
  const address = (match ? match[1] : from).trim();
  return address.split("@")[1]?.trim() || "otabill.com";
}

export const config = {
  nodeEnv,
  appVersion: process.env.APP_VERSION?.trim() || "development",
  port: Number(process.env.PORT ?? 3001),
  host: process.env.HOST ?? "0.0.0.0",
  corsOrigin: resolveCorsOrigin(),
  registrationMode: resolveRegistrationMode(),
  sessionTtlDays,
  sessionTtlSeconds: sessionTtlDays * 24 * 60 * 60,
  sessionMaxAgeDays,
  sessionMaxAgeSeconds: sessionMaxAgeDays * 24 * 60 * 60,
  // Durée maximale d'une application connectée (audit de décembre 2026,
  // IA-04) : passé ce délai depuis l'autorisation, l'utilisateur la relie de
  // nouveau, même si elle a servi tous les jours.
  oauthGrantMaxAgeDays: positiveEnvNumber("OAUTH_GRANT_MAX_AGE_DAYS", 90),
  ollamaEnabled: resolveOllamaEnabled(),
  backupWatch: resolveBackupWatch(),
  fileStorageAlertBytes: resolveFileStorageAlertBytes(),
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? "http://localhost:11434",
  ollamaModel: process.env.OLLAMA_MODEL ?? "hermes3",
  ...resolveAiLimits(),
  ...resolveAiChat(),
  ...resolveUsageLimits(),
  pdfBackupUrl: pdfBackupUrl(process.env.PDF_BACKUP_URL),
  pdfServiceUrl: process.env.PDF_SERVICE_URL ?? "http://localhost:8000",
  pdfServiceTimeoutMs: positiveEnvNumber("PDF_SERVICE_TIMEOUT_MS", 15000),
  pdfRateLimitMax: positiveEnvNumber("PDF_RATE_LIMIT_MAX", 30),
  pdfRateLimitWindowMs: positiveEnvNumber("PDF_RATE_LIMIT_WINDOW_MS", 60000),
  pdfPreviewCacheMaxEntries: positiveIntegerEnvNumber("PDF_PREVIEW_CACHE_MAX_ENTRIES", 16),
  pdfPreviewCacheMaxBytes: positiveIntegerEnvNumber("PDF_PREVIEW_CACHE_MAX_BYTES", 32 * 1024 * 1024),
  pdfPreviewCacheTtlMs: positiveIntegerEnvNumber("PDF_PREVIEW_CACHE_TTL_MS", 30_000),
  companyRegistryTimeoutMs: positiveEnvNumber("COMPANY_REGISTRY_TIMEOUT_MS", 4000),
  companyRegistryCacheTtlMs: positiveEnvNumber("COMPANY_REGISTRY_CACHE_TTL_MS", 5 * 60 * 1000),
  companyRegistryRateLimitMax: positiveEnvNumber("COMPANY_REGISTRY_RATE_LIMIT_MAX", 30),
  companyRegistryRateLimitWindowMs: positiveEnvNumber("COMPANY_REGISTRY_RATE_LIMIT_WINDOW_MS", 60 * 1000),
  attachmentStorageBackend: resolveAttachmentStorageBackend(),
  attachmentMaxFileBytes: positiveIntegerEnvNumber("ATTACHMENT_MAX_FILE_BYTES", 10 * 1024 * 1024),
  attachmentMaxFilesPerDevis: positiveIntegerEnvNumber("ATTACHMENT_MAX_FILES_PER_DEVIS", 20),
  attachmentMaxFilesPerTenant: positiveIntegerEnvNumber("ATTACHMENT_MAX_FILES_PER_TENANT", 100),
  attachmentMaxBytesPerTenant: positiveIntegerEnvNumber("ATTACHMENT_MAX_BYTES_PER_TENANT", 250 * 1024 * 1024),
  // Swiss company lookup: federal UID register (BFS) PublicServices SOAP web
  // service. Public and anonymous — no credentials required.
  swissUidWsdlUrl: process.env.SWISS_UID_WSDL_URL ?? "https://www.uid-wse.admin.ch/V5.0/PublicServices.svc?wsdl",
  swissUidTimeoutMs: positiveEnvNumber("SWISS_UID_TIMEOUT_MS", 5000),
  frontendUrl: process.env.FRONTEND_URL ?? firstCorsOrigin(resolveCorsOrigin()),
  // Expéditeur des emails système (auth, réinitialisation…) : identité OtaBill.
  emailFrom,
  // Adresse technique d'envoi des emails commerciaux (devis/factures). Le nom
  // d'affichage vient de l'entreprise cliente ; seule l'adresse reste sur le
  // domaine vérifié. Par défaut : documents@<domaine de EMAIL_FROM>.
  commercialEmailAddress: resolveCommercialEmailAddress(emailFrom),
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  postmarkServerToken: process.env.POSTMARK_SERVER_TOKEN ?? "",
  emailProviderConfigured: emailConfiguration.providerConfigured,
  emailProviderTimeoutMs: positiveEnvNumber("EMAIL_PROVIDER_TIMEOUT_MS", 10000),
  emailProviderMaxAttempts: Math.min(3, positiveEnvNumber("EMAIL_PROVIDER_MAX_ATTEMPTS", 2)),
  publicLinkSecret: emailConfiguration.publicLinkSecret,
  // Secrets de vérification des webhooks email (événements delivered/opened/
  // bounced). Sans secret, l'endpoint correspondant refuse les requêtes.
  resendWebhookSecret: process.env.RESEND_WEBHOOK_SECRET ?? "",
  postmarkWebhookToken: process.env.POSTMARK_WEBHOOK_TOKEN ?? "",
  passwordResetTtlMinutes: positiveEnvNumber("PASSWORD_RESET_TTL_MINUTES", 60),
  // Relances automatiques (pg-boss). Worker désactivé par défaut : à activer
  // explicitement en prod (REMINDERS_WORKER_ENABLED=1). Balayage horaire.
  databaseUrl: process.env.DATABASE_URL ?? "",
  remindersWorkerEnabled: process.env.REMINDERS_WORKER_ENABLED === "1",
  remindersCron: process.env.REMINDERS_CRON ?? "0 * * * *",
  mcpEnabled: resolveMcpEnabled(),
  adminSecondFactorRequired: resolveAdminSecondFactor(),
  mcpRateLimitMax: positiveIntegerEnvNumber("MCP_RATE_LIMIT_MAX", 120),
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  googleRedirectUri: process.env.GOOGLE_REDIRECT_URI ?? "",
};
