import "dotenv/config";

const nodeEnv = process.env.NODE_ENV ?? "development";
const devJwtSecret = "otabill-dev-secret-change-in-production";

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

const jwtSecret = requireProductionEnv("JWT_SECRET") ?? devJwtSecret;

if (nodeEnv === "production" && jwtSecret === devJwtSecret) {
  throw new Error("JWT_SECRET must not use the development fallback in production");
}

requireProductionEnv("DATABASE_URL");

const sessionTtlDays = (() => {
  const value = Number(process.env.SESSION_TTL_DAYS);
  return Number.isFinite(value) && value > 0 ? value : 30;
})();

function positiveEnvNumber(name: string, fallback: number) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function firstCorsOrigin(origin: string) {
  if (origin === "*") return "http://localhost:5173";
  return origin.split(",")[0]?.trim() || "http://localhost:5173";
}

export const config = {
  nodeEnv,
  port: Number(process.env.PORT ?? 3001),
  host: process.env.HOST ?? "0.0.0.0",
  corsOrigin: resolveCorsOrigin(),
  jwtSecret,
  sessionTtlDays,
  sessionTtlSeconds: sessionTtlDays * 24 * 60 * 60,
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? "http://localhost:11434",
  ollamaModel: process.env.OLLAMA_MODEL ?? "hermes3",
  pdfServiceUrl: process.env.PDF_SERVICE_URL ?? "http://localhost:8000",
  pdfServiceTimeoutMs: positiveEnvNumber("PDF_SERVICE_TIMEOUT_MS", 15000),
  pdfRateLimitMax: positiveEnvNumber("PDF_RATE_LIMIT_MAX", 30),
  pdfRateLimitWindowMs: positiveEnvNumber("PDF_RATE_LIMIT_WINDOW_MS", 60000),
  companyRegistryTimeoutMs: positiveEnvNumber("COMPANY_REGISTRY_TIMEOUT_MS", 4000),
  companyRegistryCacheTtlMs: positiveEnvNumber("COMPANY_REGISTRY_CACHE_TTL_MS", 5 * 60 * 1000),
  companyRegistryRateLimitMax: positiveEnvNumber("COMPANY_REGISTRY_RATE_LIMIT_MAX", 30),
  companyRegistryRateLimitWindowMs: positiveEnvNumber("COMPANY_REGISTRY_RATE_LIMIT_WINDOW_MS", 60 * 1000),
  // Swiss company lookup: federal UID register (BFS) PublicServices SOAP web
  // service. Public and anonymous — no credentials required.
  swissUidWsdlUrl: process.env.SWISS_UID_WSDL_URL ?? "https://www.uid-wse.admin.ch/V5.0/PublicServices.svc?wsdl",
  swissUidTimeoutMs: positiveEnvNumber("SWISS_UID_TIMEOUT_MS", 5000),
  frontendUrl: process.env.FRONTEND_URL ?? firstCorsOrigin(resolveCorsOrigin()),
  emailFrom: process.env.EMAIL_FROM ?? "OtaBill <no-reply@otabill.com>",
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  postmarkServerToken: process.env.POSTMARK_SERVER_TOKEN ?? "",
  passwordResetTtlMinutes: positiveEnvNumber("PASSWORD_RESET_TTL_MINUTES", 60),
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  googleRedirectUri: process.env.GOOGLE_REDIRECT_URI ?? "",
};
