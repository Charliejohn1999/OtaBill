import rateLimit from "@fastify/rate-limit";
import bcrypt from "bcryptjs";
import type { User } from "@prisma/client";
import type { FastifyPluginAsync } from "fastify";
import { clearSessionCookie, createSessionCookie } from "../utils/sessionCookie.js";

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
    password: { type: "string", minLength: 6 },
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
    defaultCurrency: { type: ["string", "null"], enum: ["EUR", "CHF", "USD", "GBP", null] },
  },
};

const REQUIRED_PROFILE_FIELDS = [
  ["company", "Renseignez le nom de l'entreprise."],
  ["address", "Renseignez l'adresse de l'entreprise."],
  ["postalCode", "Renseignez le code postal."],
  ["city", "Renseignez la ville."],
  ["country", "Renseignez le pays."],
  ["email", "Renseignez une adresse e-mail professionnelle."],
  ["siret", "Renseignez le numéro d'identification de l'entreprise."],
  ["defaultCurrency", "Choisissez la devise utilisée."],
] as const;

type ProfileFieldName = typeof REQUIRED_PROFILE_FIELDS[number][0];
type ProfileFieldErrors = Partial<Record<ProfileFieldName, string>>;

function textField(source: Record<string, unknown>, key: ProfileFieldName) {
  const value = source[key];
  return typeof value === "string" ? value.trim() : "";
}

function validateProfessionalProfile(source: Record<string, unknown>) {
  const fieldErrors: ProfileFieldErrors = {};

  REQUIRED_PROFILE_FIELDS.forEach(([key, message]) => {
    if (!textField(source, key)) fieldErrors[key] = message;
  });

  const email = textField(source, "email");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fieldErrors.email = "Adresse e-mail invalide.";
  }

  const identifier = textField(source, "siret");
  if (identifier && identifier.length < 3) {
    fieldErrors.siret = "Le numéro d'identification est trop court.";
  }

  return fieldErrors;
}

function userPayload(user: User) {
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
    role: user.role || "USER",
    status: user.status || "ACTIVE",
  };
}

export const authRoutes: FastifyPluginAsync = async (app) => {
  await app.register(rateLimit, {
    max: 10,
    timeWindow: "1 minute",
    keyGenerator: (request) => request.ip,
  });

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

    if (user.status === "SUSPENDED") {
      return reply.code(403).send({ error: "Ce compte a été suspendu. Contacte le support pour le réactiver." });
    }

    // L'horodatage de connexion est tenu à jour pour l'espace d'administration ;
    // un échec ne doit jamais bloquer la connexion elle-même.
    let updated = user;
    try {
      updated = await app.prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });
    } catch {
      // On conserve l'utilisateur tel quel si la mise à jour échoue.
    }

    const token = app.jwt.sign({ userId: user.id });
    return reply.header("Set-Cookie", createSessionCookie(token)).send({ user: userPayload(updated) });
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

    const token = app.jwt.sign({ userId: user.id });
    return reply.code(201).header("Set-Cookie", createSessionCookie(token)).send({ user: userPayload(user) });
  });

  app.post("/logout", async (_request, reply) => {
    return reply.header("Set-Cookie", clearSessionCookie()).code(204).send();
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

  app.put<{ Body: ProfileBody }>("/me", { preHandler: [app.authenticate], schema: { body: profileSchema } }, async (request, reply) => {
    const body = request.body as ProfileBody;
    const existing = await app.prisma.user.findUnique({
      where: { id: request.user.userId },
    });

    if (!existing) {
      throw { statusCode: 401, message: "User not found" };
    }

    const merged = { ...existing, ...body } as Record<string, unknown>;
    const fieldErrors = validateProfessionalProfile(merged);
    if (Object.keys(fieldErrors).length > 0) {
      return reply.code(422).send({
        error: "Complétez les informations obligatoires de l'entreprise.",
        fieldErrors,
      });
    }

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
      },
    });

    return userPayload(user);
  });
};
