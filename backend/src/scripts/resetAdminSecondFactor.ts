import "dotenv/config";
import { PrismaClient } from "@prisma/client";

// Retire le second facteur d'un administrateur qui a perdu son téléphone ET
// ses codes de secours.
//
// Usage : npx tsx src/scripts/resetAdminSecondFactor.ts admin@email.com
//
// Volontairement absent des routes HTTP : seul quelqu'un qui a la main sur le
// serveur peut rouvrir la configuration. L'administrateur configure ensuite
// une nouvelle application d'authentification avec son mot de passe.
async function main() {
  const email = process.argv[2]?.toLowerCase().trim();
  if (!email) {
    console.error("Usage : npx tsx src/scripts/resetAdminSecondFactor.ts <email>");
    process.exit(1);
  }

  const prisma = new PrismaClient();
  try {
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, role: true } });
    if (!user) {
      console.error(`Aucun utilisateur trouvé pour l'email « ${email} ».`);
      process.exit(1);
    }

    // Le retrait et sa ligne de journal sont écrits ensemble ; rien à
    // retirer, rien au journal.
    const removed = await prisma.$transaction(async (tx) => {
      const result = await tx.adminSecondFactor.deleteMany({ where: { userId: user.id } });
      if (!result.count) return result;
      await tx.session.updateMany({ where: { userId: user.id, adminVerifiedAt: { not: null } }, data: { adminVerifiedAt: null } });
      await tx.adminAuditLog.create({
        data: { adminId: user.id, action: "second_factor.reset", targetType: "AdminSecondFactor", targetId: user.id, metadata: { via: "script" } },
      });
      return result;
    });

    console.log(removed.count
      ? `Double authentification retirée pour « ${email} ». Elle sera à configurer de nouveau à la prochaine ouverture de l'administration.`
      : `« ${email} » n'avait pas de double authentification configurée. Aucune modification.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Échec :", error instanceof Error ? error.message : error);
  process.exit(1);
});
