import "dotenv/config";
import { PrismaClient } from "@prisma/client";

// Promotion d'un compte existant au rôle ADMIN.
//
// Usage : npx tsx src/scripts/promoteAdmin.ts admin@email.com
//
// Ce script n'est volontairement pas exposé via une route HTTP : c'est le seul
// moyen de créer le premier administrateur. Aucun email ni mot de passe n'est
// codé en dur.
async function main() {
  const email = process.argv[2]?.toLowerCase().trim();

  if (!email) {
    console.error("Usage : npx tsx src/scripts/promoteAdmin.ts <email>");
    process.exit(1);
  }

  const prisma = new PrismaClient();
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      console.error(`Aucun utilisateur trouvé pour l'email « ${email} ».`);
      process.exit(1);
    }

    if (user.role === "ADMIN") {
      console.log(`« ${email} » est déjà administrateur. Aucune modification.`);
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { role: "ADMIN" },
    });

    console.log(`« ${email} » est désormais administrateur.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Échec de la promotion :", error instanceof Error ? error.message : error);
  process.exit(1);
});
