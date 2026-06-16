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

const jwtSecret = requireProductionEnv("JWT_SECRET") ?? devJwtSecret;

if (nodeEnv === "production" && jwtSecret === devJwtSecret) {
  throw new Error("JWT_SECRET must not use the development fallback in production");
}

requireProductionEnv("DATABASE_URL");

export const config = {
  nodeEnv,
  port: Number(process.env.PORT ?? 3001),
  host: process.env.HOST ?? "0.0.0.0",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  jwtSecret,
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? "http://localhost:11434",
  ollamaModel: process.env.OLLAMA_MODEL ?? "hermes3",
  pdfServiceUrl: process.env.PDF_SERVICE_URL ?? "http://localhost:8000",
  pdfServiceTimeoutMs: Number(process.env.PDF_SERVICE_TIMEOUT_MS ?? 15000),
  pdfRateLimitMax: Number(process.env.PDF_RATE_LIMIT_MAX ?? 30),
  pdfRateLimitWindowMs: Number(process.env.PDF_RATE_LIMIT_WINDOW_MS ?? 60000),
};
