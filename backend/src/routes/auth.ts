import rateLimit from "@fastify/rate-limit";
import bcrypt from "bcryptjs";
import type { FastifyPluginAsync } from "fastify";
import { config } from "../config.js";
import { isMailerConfigured, sendMail, verificationEmail, resetPasswordEmail } from "../services/mailer.js";
import { createAuthToken, consumeAuthToken } from "../utils/tokens.js";

const VERIFY_TTL_MS = 48 * 60 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;

type LoginBody = { email: string; password: string };
type RegisterBody = {
  email: string;
  password: string;
  name: string;
  initials: string;
  company?: string;
  address?: string;
  phone?: string;
  bankName?: string;
  iban?: string;
  bic?: string;
};
type ProfileBody = {
  name?: string;
  initials?: string;
  company?: string;
  address?: string;
  phone?: string;
  bankName?: string;
  iban?: string;
  bic?: string;
  postalCode?: string;
  city?: string;
  country?: string;
  vatNumber?: string;
  siret?: string;
  paymentTerms?: string;
  legalMentions?: string;
  defaultCurrency?: string;
  autoRemind?: boolean;
  remindAfterDays?: number;
};

const loginSchema = {
  type: "object",
  required: ["email", "password"],
  additionalProperties: false,
  properties: {
    email: { type: "string", minLength: 1 },
    password: { type: "string", minLength: 1 },
  },
};

const registerSchema = {
  type: "object",
  required: ["email", "password", "name", "initials"],
  additionalProperties: false,
  properties: {
    email: { type: "string", format: "email" },
    password: { type: "string", minLength: 8 },
    name: { type: "string", minLength: 1 },
    initials: { type: "string", minLength: 1, maxLength: 4 },
    company: { type: "string" },
    address: { type: "string" },
    phone: { type: "string" },
    bankName: { type: "string" },
    iban: { type: "string" },
    bic: { type: "string" },
  },
};

const profileSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    name: { type: "string", minLength: 1 },
    initials: { type: "string", minLength: 1, maxLength: 4 },
    company: { type: ["string", "null"] },
    address: { type: ["string", "null"] },
    phone: { type: ["string", "null"] },
    bankName: { type: ["string", "null"] },
    iban: { type: ["string", "null"] },
    bic: { type: ["string", "null"] },
    postalCode: { type: ["string", "null"] },
    city: { type: ["string", "null"] },
    country: { type: ["string", "null"] },
    vatNumber: { type: ["string", "null"] },
    siret: { type: ["string", "null"] },
    paymentTerms: { type: ["string", "null"] },
    legalMentions: { type: ["string", "null"] },
    defaultCurrency: { type: ["string", "null"] },
    autoRemind: { type: "boolean" },
    remindAfterDays: { type: "integer", minimum: 1, maximum: 90 },
  },
};

function userPayload(user: any) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    initials: user.initials,
    company: user.company || null,
    address: user.address || null,
    phone: user.phone || null,
    bankName: user.bankName || null,
    iban: user.iban || null,
    bic: user.bic || null,
    postalCode: user.postalCode || null,
    city: user.city || null,
    country: user.country || null,
    vatNumber: user.vatNumber || null,
    siret: user.siret || null,
    paymentTerms: user.paymentTerms || null,
    legalMentions: user.legalMentions || null,
    defaultCurrency: user.defaultCurrency || "EUR",
    emailVerifiedAt: user.emailVerifiedAt || null,
    autoRemind: Boolean(user.autoRemind),
    remindAfterDays: user.remindAfterDays || 7,
    emailFeaturesEnabled: isMailerConfigured(),
  };
}

export const authRoutes: FastifyPluginAsync = async (app) => {
  await app.register(rateLimit, {
    max: 10,
    timeWindow: "1 minute",
    keyGenerator: (request) => request.ip,
  });

  async function sendVerification(user: { id: string; email: string }, log: any) {
    const raw = await createAuthToken(app.prisma, user.id, "verify_email", VERIFY_TTL_MS);
    const link = `${config.appBaseUrl}/?verify=${raw}`;
    const result = await sendMail({ to: user.email, ...verificationEmail(link) }, log);
    await app.prisma.emailLog.create({
      data: { userId: user.id, kind: "verify", to: user.email, subject: "Vérifiez votre adresse email", status: result.ok ? "sent" : "failed", error: result.ok ? null : result.error },
    }).catch(() => {});
    return result;
  }

  app.post<{ Body: LoginBody }>("/login", { schema: { body: loginSchema } }, async (request, reply) => {
    const { email: rawEmail, password } = request.body;
    const email = rawEmail.toLowerCase().trim();

    const user = await app.prisma.user.findUnique({ where: { email } });
    if (!user) {
      return reply.code(401).send({ error: "Email ou mot de passe incorrect." });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return reply.code(401).send({ error: "Email ou mot de passe incorrect." });
    }

    const token = app.jwt.sign({ userId: user.id });
    return { token, user: userPayload(user) };
  });

  app.post<{ Body: RegisterBody }>("/register", { schema: { body: registerSchema } }, async (request, reply) => {
    const { email: rawEmail, password, name, initials, company, address, phone, bankName, iban, bic } = request.body;
    const email = rawEmail.toLowerCase().trim();

    const existing = await app.prisma.user.findUnique({ where: { email } });
    if (existing) {
      return reply.code(409).send({ error: "Cet email est déjà utilisé." });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await app.prisma.user.create({
      data: { email, passwordHash, name, initials, company, address, phone, bankName, iban, bic },
    });

    // L'inscription n'echoue pas si l'email de verification ne part pas
    if (isMailerConfigured()) {
      sendVerification(user, request.log).catch((err) => request.log.error({ err }, "Échec d'envoi de l'email de vérification"));
    }

    const token = app.jwt.sign({ userId: user.id });
    return reply.code(201).send({ token, user: userPayload(user) });
  });

  app.post<{ Body: { token: string } }>("/verify-email", {
    schema: {
      body: {
        type: "object",
        required: ["token"],
        additionalProperties: false,
        properties: { token: { type: "string", minLength: 10 } },
      },
    },
  }, async (request, reply) => {
    const consumed = await consumeAuthToken(app.prisma, "verify_email", request.body.token);
    if (!consumed) {
      return reply.code(400).send({ error: "Lien de vérification invalide ou expiré." });
    }
    const user = await app.prisma.user.update({
      where: { id: consumed.userId },
      data: { emailVerifiedAt: new Date() },
    });
    return { ok: true, user: userPayload(user) };
  });

  app.post("/resend-verification", { preHandler: [app.authenticate] }, async (request, reply) => {
    const user = await app.prisma.user.findUnique({ where: { id: request.user.userId } });
    if (!user) return reply.code(401).send({ error: "Non authentifié." });
    if (user.emailVerifiedAt) return { ok: true, alreadyVerified: true };
    if (!isMailerConfigured()) {
      return reply.code(503).send({ error: "Envoi d'emails non configuré sur ce serveur." });
    }
    const result = await sendVerification(user, request.log);
    if (!result.ok) return reply.code(502).send({ error: result.error });
    return { ok: true };
  });

  app.post<{ Body: { email: string } }>("/forgot-password", {
    schema: {
      body: {
        type: "object",
        required: ["email"],
        additionalProperties: false,
        properties: { email: { type: "string", format: "email" } },
      },
    },
  }, async (request) => {
    const email = request.body.email.toLowerCase().trim();
    const user = await app.prisma.user.findUnique({ where: { email } });
    // Reponse identique que le compte existe ou non (pas d'enumeration)
    if (user && isMailerConfigured()) {
      const raw = await createAuthToken(app.prisma, user.id, "reset_password", RESET_TTL_MS);
      const link = `${config.appBaseUrl}/?reset=${raw}`;
      const result = await sendMail({ to: user.email, ...resetPasswordEmail(link) }, request.log);
      await app.prisma.emailLog.create({
        data: { userId: user.id, kind: "reset", to: user.email, subject: "Réinitialisez votre mot de passe", status: result.ok ? "sent" : "failed", error: result.ok ? null : result.error },
      }).catch(() => {});
    }
    return { ok: true };
  });

  app.post<{ Body: { token: string; password: string } }>("/reset-password", {
    schema: {
      body: {
        type: "object",
        required: ["token", "password"],
        additionalProperties: false,
        properties: {
          token: { type: "string", minLength: 10 },
          password: { type: "string", minLength: 8 },
        },
      },
    },
  }, async (request, reply) => {
    const consumed = await consumeAuthToken(app.prisma, "reset_password", request.body.token);
    if (!consumed) {
      return reply.code(400).send({ error: "Lien de réinitialisation invalide ou expiré." });
    }
    const passwordHash = await bcrypt.hash(request.body.password, 12);
    await app.prisma.user.update({
      where: { id: consumed.userId },
      data: { passwordHash },
    });
    return { ok: true };
  });

  app.get("/me", { preHandler: [app.authenticate] }, async (request) => {
    const user = await app.prisma.user.findUnique({
      where: { id: request.user.userId },
    });

    if (!user) {
      throw { statusCode: 401, message: "User not found" };
    }

    return userPayload(user);
  });

  app.put<{ Body: ProfileBody }>("/me", { preHandler: [app.authenticate], schema: { body: profileSchema } }, async (request) => {
    const body = request.body as ProfileBody;
    const user = await app.prisma.user.update({
      where: { id: request.user.userId },
      data: {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.initials !== undefined && { initials: body.initials }),
        ...(body.company !== undefined && { company: body.company }),
        ...(body.address !== undefined && { address: body.address }),
        ...(body.phone !== undefined && { phone: body.phone }),
        ...(body.bankName !== undefined && { bankName: body.bankName }),
        ...(body.iban !== undefined && { iban: body.iban }),
        ...(body.bic !== undefined && { bic: body.bic }),
        ...(body.postalCode !== undefined && { postalCode: body.postalCode }),
        ...(body.city !== undefined && { city: body.city }),
        ...(body.country !== undefined && { country: body.country }),
        ...(body.vatNumber !== undefined && { vatNumber: body.vatNumber }),
        ...(body.siret !== undefined && { siret: body.siret }),
        ...(body.paymentTerms !== undefined && { paymentTerms: body.paymentTerms }),
        ...(body.legalMentions !== undefined && { legalMentions: body.legalMentions }),
        ...(body.defaultCurrency !== undefined && { defaultCurrency: body.defaultCurrency }),
        ...(body.autoRemind !== undefined && { autoRemind: body.autoRemind }),
        ...(body.remindAfterDays !== undefined && { remindAfterDays: body.remindAfterDays }),
      },
    });

    return userPayload(user);
  });
};
