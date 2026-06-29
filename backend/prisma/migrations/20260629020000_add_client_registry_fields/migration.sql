-- AlterTable
ALTER TABLE "Client" ADD COLUMN "companyName" TEXT,
ADD COLUMN "addressLine1" TEXT,
ADD COLUMN "addressLine2" TEXT,
ADD COLUMN "registryNumber" TEXT,
ADD COLUMN "establishmentNumber" TEXT,
ADD COLUMN "legalForm" TEXT,
ADD COLUMN "registrySource" TEXT,
ADD COLUMN "registryExternalId" TEXT,
ADD COLUMN "registryFetchedAt" TIMESTAMP(3);

-- Keep lookup scoped to the current tenant/user without enforcing uniqueness
-- on optional registry identifiers.
CREATE INDEX "Client_userId_country_registryNumber_idx" ON "Client"("userId", "country", "registryNumber");
