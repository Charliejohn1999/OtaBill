import { randomUUID } from "node:crypto";
import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { captureException } from "./sentry.js";

const REQUEST_ID_HEADER = "x-request-id";
const PUBLIC_REQUEST_ID_HEADER = "X-Request-Id";

export function buildLoggerOptions(nodeEnv: string) {
  if (nodeEnv === "test") return false;

  return {
    // Le logger Fastify reçoit l'URL avant le matching de route. Ne jamais la
    // sérialiser : elle peut contenir IDs, recherches ou tokens publics.
    serializers: {
      req(request: { method?: unknown }) {
        return { method: typeof request.method === "string" ? request.method : "UNKNOWN" };
      },
    },
    redact: {
      censor: "[redacted]",
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "request.headers.authorization",
        "request.headers.cookie",
        "headers.authorization",
        "headers.cookie",
        "body.password",
        "password",
      ],
    },
  };
}

export function requestIdFromHeader(value: unknown) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") return null;

  const requestId = raw.trim();
  if (!requestId || requestId.length > 128) return null;
  if (!/^[A-Za-z0-9._:-]+$/.test(requestId)) return null;

  return requestId;
}

export function requestIdFromRequest(request: { headers: Record<string, string | string[] | undefined> }) {
  return requestIdFromHeader(request.headers[REQUEST_ID_HEADER]) ?? randomUUID();
}

export async function setRequestIdHeader(request: FastifyRequest, reply: FastifyReply) {
  reply.header(PUBLIC_REQUEST_ID_HEADER, request.id);
}

function errorStatusCode(error: FastifyError) {
  const statusCode = Number(error.statusCode ?? 500);
  return Number.isInteger(statusCode) && statusCode >= 400 && statusCode <= 599 ? statusCode : 500;
}

// Libellés des champs tels que l'utilisateur les lit à l'écran. Un champ
// absent de la liste garde le message technique d'origine.
const FIELD_LABELS: Record<string, string> = {
  name: "Nom",
  companyName: "Nom de l'entreprise",
  company: "Nom de l'entreprise",
  contact: "Contact",
  email: "E-mail",
  phone: "Téléphone",
  website: "Site web",
  address: "Adresse",
  addressLine1: "Adresse",
  addressLine2: "Complément d'adresse",
  postalCode: "Code postal",
  city: "Ville",
  country: "Pays",
  type: "Type",
  siret: "Numéro d'identification",
  registryNumber: "SIREN / IDE",
  establishmentNumber: "SIRET",
  vatNumber: "N° TVA",
  legalForm: "Forme juridique",
  bankName: "Banque",
  iban: "IBAN",
  qrIban: "QR-IBAN",
  bic: "BIC",
  paymentTerms: "Conditions de paiement",
  legalMentions: "Mentions légales",
  payment: "Conditions de paiement",
  legal: "Mentions légales",
  subtitle: "Objet",
  clientReference: "Référence client",
  due: "Échéance",
  paymentMethod: "Moyen de paiement",
  label: "Désignation",
  description: "Description",
  quantity: "Quantité",
  unitPrice: "Prix unitaire",
  termsAndConditions: "Conditions générales",
  mediatorMention: "Mention médiateur",
  vatMention: "Mention TVA",
  approvalMention: "Mention d'accord",
  footerText: "Pied de page",
  password: "Mot de passe",
  subject: "Objet de l'e-mail",
  message: "Message",
  reason: "Motif",
};

type ValidationIssue = { keyword?: string; instancePath?: string; params?: Record<string, unknown> };

// Même format que les montants affichés dans l'application (espaces).
const limitFormat = new Intl.NumberFormat("fr-FR");

// Une borne dépassée se lit en français et nomme le champ (« Ligne 2,
// quantité : 1 000 000 au maximum. »). Les autres erreurs de schéma sont des
// erreurs d'intégration : le message technique reste.
export function inputLimitMessage(validation: unknown): string | null {
  const issue = Array.isArray(validation) ? (validation[0] as ValidationIssue | undefined) : undefined;
  if (!issue?.keyword) return null;
  const segments = String(issue.instancePath ?? "").split("/").filter(Boolean);
  const label = FIELD_LABELS[segments[segments.length - 1] ?? ""];
  const limit = Number(issue.params?.limit);
  if (!label || !Number.isFinite(limit)) return null;
  const lineIndex = segments[0] === "lines" && /^\d+$/.test(segments[1] ?? "") ? Number(segments[1]) + 1 : null;
  const field = lineIndex ? `Ligne ${lineIndex}, ${label.toLowerCase()}` : label;
  const shown = limitFormat.format(limit);
  switch (issue.keyword) {
    case "maxLength": return `${field} : ${shown} caractères au maximum.`;
    case "maximum": return `${field} : ${shown} au maximum.`;
    case "maxItems": return `${field} : ${shown} éléments au maximum.`;
    default: return null;
  }
}

function publicErrorMessage(error: FastifyError, statusCode: number) {
  if (statusCode >= 500) return "Erreur interne.";
  return inputLimitMessage(error.validation) || error.message || "Requete invalide.";
}

export function handleRequestError(error: FastifyError, request: FastifyRequest, reply: FastifyReply) {
  const statusCode = errorStatusCode(error);
  const logPayload = { err: error, requestId: request.id, statusCode };

  if (statusCode >= 500) {
    request.log.error(logPayload, "Unhandled request error");
    captureException(error, {
      requestId: request.id,
      method: request.method,
      route: request.routeOptions?.url || "unmatched",
    });
  } else {
    request.log.warn(logPayload, "Request failed");
  }

  return reply.code(statusCode).send({
    error: publicErrorMessage(error, statusCode),
    requestId: request.id,
  });
}
