-- Add legal/address fields to Client (required for compliant French B2B invoices)
ALTER TABLE "Client" ADD COLUMN "address" TEXT;
ALTER TABLE "Client" ADD COLUMN "postalCode" TEXT;
ALTER TABLE "Client" ADD COLUMN "country" TEXT;
ALTER TABLE "Client" ADD COLUMN "siret" TEXT;
ALTER TABLE "Client" ADD COLUMN "vatNumber" TEXT;
