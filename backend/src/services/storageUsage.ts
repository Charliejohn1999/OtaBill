import { Prisma } from "@prisma/client";

// Place prise par les fichiers gardés dans PostgreSQL (audit de décembre
// 2026, MAIL-05). Pièces jointes, PDF émis ou partagés et logos vivent dans la
// base : chaque sauvegarde les recopie en entier. Le plan de migration vers
// un stockage objet (docs/storage.md) se déclenche sur un volume mesuré, pas
// sur une impression : ce module donne la mesure.

// Tables qui portent une colonne binaire.
export const FILE_TABLES = ["DevisAttachment", "FactureArtifact", "DevisArtifact", "PublicDocumentAccess", "ClientLogo"] as const;

export type StorageUsage = {
  databaseBytes: number;
  // Taille sur disque des tables de fichiers, index et valeurs longues compris.
  fileBytes: number;
  thresholdBytes: number;
  overThreshold: boolean;
};

export async function readStorageUsage(prisma: any, thresholdBytes: number): Promise<StorageUsage> {
  const [database] = await prisma.$queryRaw<Array<{ bytes: bigint }>>`SELECT pg_database_size(current_database())::bigint AS bytes`;
  const tables = await prisma.$queryRaw<Array<{ bytes: bigint | null }>>`
    SELECT COALESCE(SUM(pg_total_relation_size(c.oid)), 0)::bigint AS bytes
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = current_schema() AND c.relkind = 'r' AND c.relname IN (${Prisma.join([...FILE_TABLES])})`;
  const fileBytes = Number(tables[0]?.bytes ?? 0);
  return {
    databaseBytes: Number(database?.bytes ?? 0),
    fileBytes,
    thresholdBytes,
    overThreshold: thresholdBytes > 0 && fileBytes >= thresholdBytes,
  };
}
