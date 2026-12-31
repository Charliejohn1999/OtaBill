import rateLimit from "@fastify/rate-limit";
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import type { User } from "@prisma/client";
import type { FastifyPluginAsync } from "fastify";
import { config, type RegistrationMode } from "../config.js";
import { GoogleOAuthConfigError, GoogleOAuthError, GoogleOAuthService, type GoogleProfile } from "../services/googleOAuth.js";
import { createMailer, type Mailer } from "../services/mailer.js";
import { revokeAllUserGrantsOp } from "../services/oauth.js";
import { createSession, revokeAllUserSessionsOp, revokeSessionByToken } from "../services/sessions.js";
import { TEXT_LIMITS } from "../domain/limits.js";
import { accountCurrency, countryCurrency } from "../countries/index.js";
import { DOCUMENT_CURRENCIES } from "../domain/currency.js";
import { clearLoginFailures, loginLockRemainingMs, recordLoginFailure } from "../services/loginThrottle.js";
import { clearSessionCookie, createSessionCookie, readSessionCookie } from "../utils/sessionCookie.js";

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
  qrIban?: string;
  bic?: string;
  postalCode?: string;
  city?: string;
  country?: string;
  vatNumber?: string;
  siret?: string;
  paymentTerms?: string;
  legalMentions?: string;
  emailSenderName?: string | null;
  emailReplyTo?: string | null;
  remindersEnabled?: boolean;
  defaultCurrency?: string;
  // Posé par la question « Ta devise de facturation » : l'utilisateur a vu
  // et validé sa devise, même s'il garde celle qu'il avait.
  confirmCurrency?: boolean;
  countryCode?: string;
  vatRegime?: string;
};
type GoogleCallbackQuery = {
  code?: string;
  state?: string;
  error?: string;
};

type GoogleOAuthLookup = Pick<GoogleOAuthService, "authorizationUrl" | "profileFromCode">;

type ForgotPasswordBody = { email: string };
type ResetPasswordBody = { token: string; password: string };

const forgotPasswordSchema = {
  type: "object",
  required: ["email"],
  additionalProperties: false,
  properties: {
    email: { type: "string", format: "email" },
  },
};

const resetPasswordSchema = {
  type: "object",
  required: ["token", "password"],
  additionalProperties: false,
  properties: {
    token: { type: "string", minLength: 20, maxLength: 200 },
    password: { type: "string", minLength: 8, maxLength: 200 },
  },
};

function hashResetToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

type VerifyEmailBody = { token: string };

const verifyEmailSchema = {
  type: "object",
  required: ["token"],
  additionalProperties: false,
  properties: {
    token: { type: "string", minLength: 20, maxLength: 200 },
  },
};

// Crée un seul jeton de vérification actif et envoie l'email. Ne lève jamais :
// l'API ne doit pas permettre d'énumérer les comptes via une panne provider.
async function sendEmailVerification(app: any, mailer: Mailer, user: { id: string; email: string; name: string }, log: any) {
  try {
    const token = randomBytes(32).toString("base64url");
    await app.prisma.$transaction([
      app.prisma.emailVerificationToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
      app.prisma.emailVerificationToken.create({
        data: {
          tokenHash: hashResetToken(token),
          userId: user.id,
          expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
        },
      }),
    ]);

    const verifyUrl = new URL(frontendRedirect("/"));
    verifyUrl.searchParams.set("verify_token", token);

    await mailer.send({
      to: user.email,
      subject: "Confirmez votre adresse email OtaBill",
      text: [
        `Bonjour ${user.name},`,
        "",
        "Bienvenue sur OtaBill ! Confirmez votre adresse email en cliquant sur ce lien (valable 48 h) :",
        "",
        verifyUrl.toString(),
        "",
        "Si vous n'avez pas créé de compte OtaBill, ignorez cet email.",
      ].join("\n"),
    });
  } catch (error) {
    log.error({ err: error }, "Failed to send verification email");
  }
}

// Longueurs maximales : une adresse e-mail fait au plus 320 caractères, et un
// mot de passe de plusieurs mégaoctets ne doit jamais atteindre bcrypt.
const loginSchema = {
  type: "object",
  required: ["email", "password"],
  additionalProperties: false,
  properties: {
    email: { type: "string", minLength: 1, maxLength: 320 },
    password: { type: "string", minLength: 1, maxLength: 200 },
  },
};

const registerSchema = {
  type: "object",
  required: ["email", "password", "name", "initials"],
  additionalProperties: false,
  properties: {
    email: { type: "string", format: "email", maxLength: 320 },
    password: { type: "string", minLength: 8, maxLength: 200 },
    name: { type: "string", minLength: 1, maxLength: 200 },
    initials: { type: "string", minLength: 1, maxLength: 4 },
    company: { type: "string", maxLength: 200 },
    address: { type: "string", maxLength: 500 },
    phone: { type: "string", maxLength: 50 },
    bankName: { type: "string", maxLength: 200 },
    iban: { type: "string", maxLength: 50 },
    bic: { type: "string", maxLength: 20 },
  },
};

const INVALID_CREDENTIALS = "Email ou mot de passe incorrect.";

// Empreinte factice, calculée une fois : quand le compte n'existe pas, le mot
// de passe est comparé contre elle pour que la réponse prenne le même temps
// que pour un compte réel (sinon le délai révèle quelles adresses existent).
let dummyPasswordHash: Promise<string> | null = null;
function dummyHash() {
  dummyPasswordHash ??= bcrypt.hash(randomBytes(32).toString("base64url"), 12);
  return dummyPasswordHash;
}

const profileSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    name: { type: "string", minLength: 1, maxLength: TEXT_LIMITS.name },
    initials: { type: "string", minLength: 1, maxLength: 4 },
    company: { type: ["string", "null"], maxLength: TEXT_LIMITS.name },
    address: { type: ["string", "null"], maxLength: TEXT_LIMITS.addressLine },
    phone: { type: ["string", "null"], maxLength: TEXT_LIMITS.phone },
    bankName: { type: ["string", "null"], maxLength: TEXT_LIMITS.bankName },
    iban: { type: ["string", "null"], maxLength: TEXT_LIMITS.iban },
    qrIban: { type: ["string", "null"], maxLength: TEXT_LIMITS.iban },
    bic: { type: ["string", "null"], maxLength: TEXT_LIMITS.bic },
    postalCode: { type: ["string", "null"], maxLength: TEXT_LIMITS.postalCode },
    city: { type: ["string", "null"], maxLength: TEXT_LIMITS.city },
    country: { type: ["string", "null"], maxLength: TEXT_LIMITS.country },
    vatNumber: { type: ["string", "null"], maxLength: TEXT_LIMITS.identifier },
    siret: { type: ["string", "null"], maxLength: TEXT_LIMITS.identifier },
    paymentTerms: { type: ["string", "null"], maxLength: TEXT_LIMITS.paymentTerms },
    legalMentions: { type: ["string", "null"], maxLength: TEXT_LIMITS.legalMentions },
    emailSenderName: { type: ["string", "null"], maxLength: 200 },
    emailReplyTo: { type: ["string", "null"], maxLength: 320 },
    remindersEnabled: { type: "boolean" },
    defaultCurrency: { type: ["string", "null"], enum: [...DOCUMENT_CURRENCIES, null] },
    confirmCurrency: { type: "boolean" },
    countryCode: { type: "string", enum: ["CH", "FR"] },
    vatRegime: { type: "string", enum: ["FRANCHISE", "ASSUJETTI"] },
  },
};

// Les champs d'entreprise requis pour émettre un document ne bloquent pas
// l'enregistrement des réglages : l'émission les contrôle
// (countries/shared.ts) et l'écran Réglages liste ceux qui manquent.
type ProfileFieldName = "email" | "siret";
type ProfileFieldErrors = Partial<Record<ProfileFieldName, string>>;
const GOOGLE_STATE_COOKIE = "otabill_google_state";
const GOOGLE_STATE_TTL_SECONDS = 10 * 60;

function textField(source: Record<string, unknown>, key: ProfileFieldName) {
  const value = source[key];
  return typeof value === "string" ? value.trim() : "";
}

// Valeurs renseignées mais mal formées : seules erreurs qui empêchent
// d'enregistrer. Un champ vide reste enregistrable (profil en cours).
function validateProfileFormat(source: Record<string, unknown>) {
  const fieldErrors: ProfileFieldErrors = {};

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
    avatarUrl: user.avatarUrl || null,
    emailVerified: user.emailVerified || false,
    company: user.company || null,
    address: user.address || null,
    phone: user.phone || null,
    bankName: user.bankName || null,
    iban: user.iban || null,
    qrIban: user.qrIban || null,
    bic: user.bic || null,
    postalCode: user.postalCode || null,
    city: user.city || null,
    country: user.country || null,
    vatNumber: user.vatNumber || null,
    siret: user.siret || null,
    paymentTerms: user.paymentTerms || null,
    legalMentions: user.legalMentions || null,
    emailSenderName: user.emailSenderName || null,
    emailReplyTo: user.emailReplyTo || null,
    remindersEnabled: user.remindersEnabled ?? false,
    // Adresse technique d'envoi (lecture seule) : sert à la preview côté client.
    commercialEmailAddress: config.commercialEmailAddress,
    // Devise du compte, sinon celle de son pays : jamais l'euro par défaut
    // pour un compte suisse (MET-04). `countryCurrency` sert à la proposer.
    defaultCurrency: accountCurrency(user),
    countryCurrency: countryCurrency(user.countryCode),
    currencyConfirmed: Boolean(user.currencyConfirmedAt),
    countryCode: user.countryCode || "CH",
    vatRegime: user.vatRegime || "FRANCHISE",
    role: user.role || "USER",
    status: user.status || "ACTIVE",
  };
}

function secureCookiePart() {
  return config.nodeEnv === "production" ? "; Secure" : "";
}

function createGoogleStateCookie(state: string) {
  return [
    `${GOOGLE_STATE_COOKIE}=${encodeURIComponent(state)}`,
    "Path=/api/auth/google",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${GOOGLE_STATE_TTL_SECONDS}`,
  ].join("; ") + secureCookiePart();
}

function clearGoogleStateCookie() {
  return [
    `${GOOGLE_STATE_COOKIE}=`,
    "Path=/api/auth/google",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
  ].join("; ") + secureCookiePart();
}

function readCookie(cookieHeader: string | undefined, name: string) {
  if (!cookieHeader) return null;
  for (const item of cookieHeader.split(";")) {
    const [rawName, ...rawValue] = item.trim().split("=");
    if (rawName !== name) continue;
    try {
      return decodeURIComponent(rawValue.join("="));
    } catch {
      return null;
    }
  }
  return null;
}

function frontendRedirect(path = "") {
  const base = config.frontendUrl || "http://localhost:5173";
  return new URL(path || "/", base).toString();
}

function frontendAuthError(code: string) {
  const url = new URL(frontendRedirect("/"));
  url.searchParams.set("auth_error", code);
  return url.toString();
}

function initialsFromProfile(profile: GoogleProfile) {
  const words = profile.name.split(/\s+/).filter(Boolean);
  const initials = (words.length >= 2 ? `${words[0][0]}${words[1][0]}` : profile.email.slice(0, 2)).toUpperCase();
  return initials.replace(/[^A-Z0-9]/g, "").slice(0, 4) || "GO";
}

async function unusablePasswordHash() {
  return bcrypt.hash(randomBytes(32).toString("base64url"), 12);
}

class RegistrationClosedError extends Error {
  constructor() {
    super("Registration is closed");
    this.name = "RegistrationClosedError";
  }
}

// Rattache une identité Google à un compte qui porte la même adresse.
//
// Compte jamais vérifié (audit de décembre 2026, SEC-06) : rien ne prouve que
// la personne qui l'a créé possède cette adresse. Elle a pu l'ouvrir avec
// l'adresse d'un tiers et attendre que ce tiers se connecte par Google : sans
// précaution, elle garderait un mot de passe valable sur le compte désormais
// vérifié. La liaison lui retire donc tout : mot de passe, sessions,
// applications connectées, liens de vérification et de réinitialisation. Et
// tant que le compte n'a servi à rien (aucun client, devis ni facture), les
// coordonnées saisies à l'inscription sont effacées elles aussi : un IBAN
// laissé là finirait sur les factures du vrai titulaire.
async function linkGoogleIdentity(app: any, existing: User, profile: GoogleProfile) {
  const createIdentity = () => app.prisma.userIdentity.create({
    data: { provider: "google", providerUserId: profile.providerUserId, email: profile.email, userId: existing.id },
  });
  const signedIn = {
    lastLoginAt: new Date(),
    emailVerified: true,
    ...(profile.picture && { avatarUrl: profile.picture }),
  };
  if (existing.emailVerified) {
    await createIdentity();
    return app.prisma.user.update({ where: { id: existing.id }, data: signedIn });
  }

  const where = { userId: existing.id };
  const [clients, quotes, invoices] = await Promise.all([
    app.prisma.client.count({ where }), app.prisma.devis.count({ where }), app.prisma.facture.count({ where }),
  ]);
  const neverUsed = clients + quotes + invoices === 0;
  const passwordHash = await unusablePasswordHash();
  const [, user] = await app.prisma.$transaction([
    createIdentity(),
    app.prisma.user.update({
      where: { id: existing.id },
      data: {
        ...signedIn,
        passwordHash,
        ...(neverUsed ? {
          name: profile.name, initials: initialsFromProfile(profile),
          company: null, address: null, phone: null, bankName: null, iban: null, bic: null,
        } : {}),
      },
    }),
    revokeAllUserSessionsOp(app.prisma, existing.id),
    revokeAllUserGrantsOp(app.prisma, existing.id),
    app.prisma.emailVerificationToken.deleteMany({ where }),
    app.prisma.passwordResetToken.deleteMany({ where }),
  ]);
  return user;
}

async function findOrCreateGoogleUser(app: any, profile: GoogleProfile, registrationMode: RegistrationMode) {
  const linked = await app.prisma.userIdentity.findUnique({
    where: { provider_providerUserId: { provider: "google", providerUserId: profile.providerUserId } },
    include: { user: true },
  });

  if (linked?.user) {
    return app.prisma.user.update({
      where: { id: linked.user.id },
      data: {
        lastLoginAt: new Date(),
        emailVerified: linked.user.email === profile.email ? linked.user.emailVerified || profile.emailVerified : linked.user.emailVerified,
        ...(profile.picture && { avatarUrl: profile.picture }),
      },
    });
  }

  const existing = await app.prisma.user.findUnique({ where: { email: profile.email } });
  if (existing) {
    if (!profile.emailVerified) throw new GoogleOAuthError("Google email is not verified");
    return linkGoogleIdentity(app, existing, profile);
  }

  if (!profile.emailVerified) throw new GoogleOAuthError("Google email is not verified");
  if (registrationMode === "closed") throw new RegistrationClosedError();
  return app.prisma.user.create({
    data: {
      email: profile.email,
      passwordHash: await unusablePasswordHash(),
      name: profile.name,
      initials: initialsFromProfile(profile),
      avatarUrl: profile.picture || null,
      emailVerified: true,
      lastLoginAt: new Date(),
      // Devise du pays du compte (la Suisse à l'inscription), à confirmer à
      // la première connexion.
      defaultCurrency: countryCurrency(),
      identities: {
        create: {
          provider: "google",
          providerUserId: profile.providerUserId,
          email: profile.email,
        },
      },
    },
  });
}

export function makeAuthRoutes(
  googleOAuth: GoogleOAuthLookup = new GoogleOAuthService(),
  mailer: Mailer = createMailer(),
  registrationMode: RegistrationMode = config.registrationMode,
): FastifyPluginAsync {
  return async (app) => {
  await app.register(rateLimit, {
    max: 10,
    timeWindow: "1 minute",
    keyGenerator: (request) => request.ip,
    // La limite vise les routes anonymes sensibles (connexion, inscription,
    // mots de passe, e-mails). /me et /logout exigent déjà une session :
    // les compter déconnectait un utilisateur qui rechargeait quelques pages
    // ou enregistrait ses réglages plusieurs fois dans la minute.
    allowList: (request) => /\/auth\/(me|logout)$/.test(request.url.split("?")[0]),
  });

  app.post<{ Body: LoginBody }>("/login", { schema: { body: loginSchema } }, async (request, reply) => {
    const { email: rawEmail, password } = request.body;
    const email = rawEmail.toLowerCase().trim();

    // Verrou par adresse e-mail, identique que le compte existe ou non.
    const lockedMs = await loginLockRemainingMs(app.prisma, email);
    if (lockedMs > 0) {
      const seconds = Math.ceil(lockedMs / 1000);
      return reply.header("Retry-After", String(seconds)).code(429).send({
        error: `Trop de tentatives sur cette adresse. Réessaie dans ${seconds >= 60 ? `${Math.ceil(seconds / 60)} min` : `${seconds} s`}, ou réinitialise ton mot de passe.`,
        code: "LOGIN_LOCKED",
      });
    }

    const user = await app.prisma.user.findUnique({ where: { email } });
    // La comparaison a toujours lieu, contre une empreinte factice si le
    // compte n'existe pas : même durée de réponse dans les deux cas.
    const valid = await bcrypt.compare(password, user?.passwordHash ?? await dummyHash());
    if (!user || !valid) {
      await recordLoginFailure(app.prisma, email);
      return reply.code(401).send({ error: INVALID_CREDENTIALS });
    }
    await clearLoginFailures(app.prisma, email);

    if (user.status === "SUSPENDED") {
      return reply.code(403).send({ error: "Ce compte a été suspendu. Contacte le support pour le réactiver." });
    }

    if (!user.emailVerified) {
      return reply.code(403).send({
        error: "Confirme ton adresse email avant de te connecter.",
        code: "EMAIL_NOT_VERIFIED",
      });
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

    const token = await createSession(app.prisma, user.id, request);
    return reply.header("Set-Cookie", createSessionCookie(token)).send({ user: userPayload(updated) });
  });

  app.get("/google", async (_request, reply) => {
    const state = randomBytes(32).toString("base64url");
    try {
      return reply
        .header("Set-Cookie", createGoogleStateCookie(state))
        .redirect(googleOAuth.authorizationUrl(state));
    } catch (error) {
      if (error instanceof GoogleOAuthConfigError) {
        return reply.code(503).send({ error: "La connexion Google n’est pas configurée." });
      }
      throw error;
    }
  });

  app.get<{ Querystring: GoogleCallbackQuery }>("/google/callback", async (request, reply) => {
    const { code, state, error } = request.query;
    const expectedState = readCookie(request.headers.cookie, GOOGLE_STATE_COOKIE);
    const clearState = clearGoogleStateCookie();

    if (error) {
      return reply.header("Set-Cookie", clearState).redirect(frontendAuthError("google_cancelled"));
    }
    if (!code || !state || !expectedState || state !== expectedState) {
      return reply.header("Set-Cookie", clearState).redirect(frontendAuthError("google_state"));
    }

    try {
      const profile = await googleOAuth.profileFromCode(code);
      const user = await findOrCreateGoogleUser(app, profile, registrationMode);
      if (user.status === "SUSPENDED") {
        return reply.header("Set-Cookie", clearState).redirect(frontendAuthError("suspended"));
      }
      const token = await createSession(app.prisma, user.id, request);
      return reply
        .header("Set-Cookie", [clearState, createSessionCookie(token)])
        .redirect(frontendRedirect("/"));
    } catch (authError) {
      request.log.warn({
        errorName: authError instanceof Error ? authError.name : "UnknownGoogleAuthError",
      }, "Google authentication failed");
      return reply
        .header("Set-Cookie", clearState)
        .redirect(frontendAuthError(authError instanceof RegistrationClosedError ? "registration_closed" : "google_failed"));
    }
  });

  app.post<{ Body: RegisterBody }>("/register", { schema: { body: registerSchema } }, async (request, reply) => {
    if (registrationMode !== "open") {
      return reply.code(403).send({
        error: "Les inscriptions sont actuellement fermées.",
        code: "REGISTRATION_CLOSED",
      });
    }
    const { email: rawEmail, password, name, initials, company, address, phone, bankName, iban, bic } = request.body;
    const email = rawEmail.toLowerCase().trim();

    // Même réponse que l'adresse soit libre ou déjà prise : l'inscription ne
    // sert pas à tester l'existence d'un compte. Le titulaire est prévenu par
    // e-mail, et l'empreinte est calculée dans les deux cas (même durée).
    const passwordHash = await bcrypt.hash(password, 12);
    const existing = await app.prisma.user.findUnique({ where: { email } });
    if (existing) {
      try {
        await mailer.send({
          to: existing.email,
          subject: "Vous avez déjà un compte OtaBill",
          text: [
            `Bonjour ${existing.name},`,
            "",
            "Quelqu'un (vous, normalement) a tenté de créer un compte OtaBill avec cette adresse, qui en possède déjà un.",
            "Pour y accéder, connectez-vous ou réinitialisez votre mot de passe :",
            "",
            frontendRedirect("/"),
            "",
            "Si vous n'êtes pas à l'origine de cette demande, ignorez cet email : votre compte reste inchangé.",
          ].join("\n"),
        });
      } catch (error) {
        request.log.error({ err: error }, "Failed to send existing-account notice");
      }
      return reply.code(201).send({ verificationRequired: true });
    }

    const user = await app.prisma.user.create({
      // Devise du pays du compte (la Suisse à l'inscription), à confirmer à
      // la première connexion.
      data: { email, passwordHash, name, initials, company, address, phone, bankName, iban, bic, defaultCurrency: countryCurrency() },
    });

    await sendEmailVerification(app, mailer, user, request.log);

    return reply.code(201).send({ verificationRequired: true });
  });

  // Réponse uniforme pour ne pas révéler si l'adresse existe. Cette route est
  // utile aux comptes legacy non vérifiés et aux emails initialement perdus.
  app.post<{ Body: ForgotPasswordBody }>("/resend-verification", { schema: { body: forgotPasswordSchema } }, async (request, reply) => {
    const email = request.body.email.toLowerCase().trim();
    const user = await app.prisma.user.findUnique({ where: { email } });
    if (user && !user.emailVerified && user.status !== "SUSPENDED") {
      await sendEmailVerification(app, mailer, user, request.log);
    }
    return reply.code(204).send();
  });

  app.post("/logout", async (request, reply) => {
    const token = readSessionCookie(request.headers.cookie);
    if (token) {
      await revokeSessionByToken(app.prisma, token);
    }
    return reply.header("Set-Cookie", clearSessionCookie()).code(204).send();
  });

  app.post<{ Body: VerifyEmailBody }>("/verify-email", { schema: { body: verifyEmailSchema } }, async (request, reply) => {
    const tokenHash = hashResetToken(request.body.token);
    const record = await app.prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.usedAt !== null || record.expiresAt.getTime() < Date.now()) {
      return reply.code(400).send({ error: "Lien de vérification invalide ou expiré." });
    }

    await app.prisma.$transaction([
      app.prisma.user.update({ where: { id: record.userId }, data: { emailVerified: true } }),
      app.prisma.emailVerificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    ]);

    return reply.code(204).send();
  });

  // Réinitialisation de mot de passe. La réponse est toujours 204, que
  // l'email existe ou non : pas d'énumération de comptes possible.
  app.post<{ Body: ForgotPasswordBody }>("/forgot-password", { schema: { body: forgotPasswordSchema } }, async (request, reply) => {
    const email = request.body.email.toLowerCase().trim();
    const user = await app.prisma.user.findUnique({ where: { email } });

    if (user && user.status !== "SUSPENDED") {
      const token = randomBytes(32).toString("base64url");
      const expiresAt = new Date(Date.now() + config.passwordResetTtlMinutes * 60 * 1000);

      // Un seul lien valide à la fois : les jetons non utilisés précédents
      // sont invalidés à chaque nouvelle demande.
      await app.prisma.$transaction([
        app.prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
        app.prisma.passwordResetToken.create({
          data: { tokenHash: hashResetToken(token), userId: user.id, expiresAt },
        }),
      ]);

      const resetUrl = new URL(frontendRedirect("/"));
      resetUrl.searchParams.set("reset_token", token);

      try {
        await mailer.send({
          to: user.email,
          subject: "Réinitialisation de votre mot de passe OtaBill",
          text: [
            `Bonjour ${user.name},`,
            "",
            "Quelqu'un (vous, normalement) a demandé à réinitialiser le mot de passe de votre compte OtaBill.",
            `Ce lien est valable ${config.passwordResetTtlMinutes} minutes :`,
            "",
            resetUrl.toString(),
            "",
            "Si vous n'êtes pas à l'origine de cette demande, ignorez cet email : votre mot de passe reste inchangé.",
          ].join("\n"),
        });
      } catch (error) {
        // L'échec d'envoi est journalisé mais la réponse reste 204 : le code
        // de retour ne doit rien révéler de l'existence du compte.
        request.log.error({ err: error }, "Failed to send password reset email");
      }
    }

    return reply.code(204).send();
  });

  app.post<{ Body: ResetPasswordBody }>("/reset-password", { schema: { body: resetPasswordSchema } }, async (request, reply) => {
    const tokenHash = hashResetToken(request.body.token);
    const resetToken = await app.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, status: true } } },
    });

    const invalid =
      !resetToken ||
      resetToken.usedAt !== null ||
      resetToken.expiresAt.getTime() < Date.now() ||
      resetToken.user.status === "SUSPENDED";

    if (invalid) {
      return reply.code(400).send({ error: "Lien invalide ou expiré. Redemande un lien de réinitialisation." });
    }

    const passwordHash = await bcrypt.hash(request.body.password, 12);
    // Toutes les sessions actives sont révoquées : si le mot de passe a été
    // réinitialisé parce qu'il était compromis, l'attaquant est déconnecté.
    await app.prisma.$transaction([
      app.prisma.user.update({ where: { id: resetToken.user.id }, data: { passwordHash } }),
      app.prisma.passwordResetToken.update({ where: { id: resetToken.id }, data: { usedAt: new Date() } }),
      revokeAllUserSessionsOp(app.prisma, resetToken.user.id),
      revokeAllUserGrantsOp(app.prisma, resetToken.user.id),
    ]);

    return reply.code(204).send();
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
    const fieldErrors: Record<string, string> = validateProfileFormat(merged);
    // L'adresse de réponse est optionnelle mais, si fournie, doit être valide.
    const replyTo = typeof body.emailReplyTo === "string" ? body.emailReplyTo.trim() : "";
    if (replyTo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyTo)) {
      fieldErrors.emailReplyTo = "Adresse de réponse invalide.";
    }
    if (Object.keys(fieldErrors).length > 0) {
      return reply.code(422).send({
        error: "Certaines informations sont mal renseignées.",
        fieldErrors,
      });
    }

    const currencyChosen = body.confirmCurrency === true
      || (typeof body.defaultCurrency === "string" && body.defaultCurrency !== existing.defaultCurrency);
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
        ...(body.qrIban !== undefined && { qrIban: body.qrIban }),
        ...(body.bic !== undefined && { bic: body.bic }),
        ...(body.postalCode !== undefined && { postalCode: body.postalCode }),
        ...(body.city !== undefined && { city: body.city }),
        ...(body.country !== undefined && { country: body.country }),
        ...(body.vatNumber !== undefined && { vatNumber: body.vatNumber }),
        ...(body.siret !== undefined && { siret: body.siret }),
        ...(body.paymentTerms !== undefined && { paymentTerms: body.paymentTerms }),
        ...(body.legalMentions !== undefined && { legalMentions: body.legalMentions }),
        // Chaîne vide -> null : réactive le fallback (nom d'entreprise / email du compte).
        ...(body.emailSenderName !== undefined && { emailSenderName: body.emailSenderName?.trim() || null }),
        ...(body.emailReplyTo !== undefined && { emailReplyTo: body.emailReplyTo?.trim() || null }),
        ...(body.remindersEnabled !== undefined && { remindersEnabled: body.remindersEnabled }),
        ...(body.defaultCurrency !== undefined && { defaultCurrency: body.defaultCurrency }),
        // La devise est confirmée quand l'utilisateur répond à la question,
        // ou quand il en choisit lui-même une autre dans les réglages.
        ...(currencyChosen && { currencyConfirmedAt: new Date() }),
        ...(body.countryCode !== undefined && { countryCode: body.countryCode as any }),
        ...(body.vatRegime !== undefined && { vatRegime: body.vatRegime }),
      },
    });

    return userPayload(user);
  });
  };
}

export const authRoutes = makeAuthRoutes();
