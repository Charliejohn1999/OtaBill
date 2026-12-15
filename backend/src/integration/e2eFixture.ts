import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

function assertSafeEnvironment() {
  if (process.env.NODE_ENV !== "test" || process.env.E2E_FIXTURE !== "1") {
    throw new Error("La fixture E2E exige NODE_ENV=test et E2E_FIXTURE=1.");
  }
  const databaseUrl = new URL(process.env.DATABASE_URL || "");
  const databaseName = databaseUrl.pathname.replace(/^\//, "");
  if (!["localhost", "127.0.0.1"].includes(databaseUrl.hostname) || !databaseName.endsWith("_e2e")) {
    throw new Error("La fixture E2E refuse toute base non locale ou sans suffixe _e2e.");
  }
  const password = process.env.E2E_FIXTURE_PASSWORD || "";
  const runId = process.env.E2E_FIXTURE_RUN_ID || "";
  if (password.length < 24 || !/^[a-f0-9]{16}$/.test(runId)) {
    throw new Error("Les secrets éphémères de la fixture E2E sont absents ou invalides.");
  }
  return { password, runId };
}

const { password, runId } = assertSafeEnvironment();
const prisma = new PrismaClient();

try {
  const passwordHash = await bcrypt.hash(password, 12);
  const common = {
    passwordHash,
    emailVerified: true,
    address: "Rue du Lac 1",
    postalCode: "1000",
    city: "Lausanne",
    country: "CH",
    countryCode: "CH" as const,
    vatRegime: "FRANCHISE",
    defaultCurrency: "CHF",
    // Devise déjà confirmée : la fenêtre de première connexion ne s'ouvre pas.
    currencyConfirmedAt: new Date(),
    emailReplyTo: `reply-${runId}@example.test`,
  };
  const owner = await prisma.user.create({
    data: {
      ...common,
      email: `owner-${runId}@e2e.test`,
      name: "Propriétaire E2E",
      initials: "PE",
      company: "OtaBill E2E Suisse",
      iban: "CH9300762011623852957",
    },
  });
  const outsider = await prisma.user.create({
    data: {
      ...common,
      email: `outsider-${runId}@e2e.test`,
      name: "Autre compte E2E",
      initials: "AE",
      company: "Tenant isolé E2E",
      iban: "CH0000000000000000000",
    },
  });
  // Compte suisse resté en euros par l'ancien défaut, jamais interrogé sur sa
  // devise : c'est lui qui voit la fenêtre de confirmation.
  const newcomer = await prisma.user.create({
    data: {
      ...common,
      email: `newcomer-${runId}@e2e.test`,
      name: "Nouveau compte E2E",
      initials: "NE",
      company: "Compte en euros E2E",
      iban: "CH9300762011623852957",
      defaultCurrency: "EUR",
      currencyConfirmedAt: null,
    },
  });

  // Administrateur sans second facteur : il le configure à l'écran.
  const admin = await prisma.user.create({
    data: {
      ...common,
      email: `admin-${runId}@e2e.test`,
      name: "Administrateur E2E",
      initials: "AD",
      company: "OtaBill E2E Administration",
      role: "ADMIN",
    },
  });

  console.log(JSON.stringify({
    owner: { id: owner.id, email: owner.email },
    outsider: { id: outsider.id, email: outsider.email },
    newcomer: { id: newcomer.id, email: newcomer.email },
    admin: { id: admin.id, email: admin.email },
  }));
} finally {
  await prisma.$disconnect();
}
