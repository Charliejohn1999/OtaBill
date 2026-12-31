import type { PrismaClient } from "@prisma/client";

/**
 * Removes integration-test tenants without bypassing the production retention
 * guard. Protected financial documents must be deleted explicitly first.
 */
export async function deleteIntegrationTenants(prisma: PrismaClient, userIds: string[]) {
  if (userIds.length === 0) return;

  await prisma.$transaction(async (tx) => {
    await tx.facture.deleteMany({ where: { userId: { in: userIds } } });
    // La preuve d'acceptation ne part plus en cascade avec le devis.
    await tx.devisAcceptance.deleteMany({ where: { devis: { userId: { in: userIds } } } });
    await tx.devis.deleteMany({ where: { userId: { in: userIds } } });
    await tx.user.deleteMany({ where: { id: { in: userIds } } });
  });
}
