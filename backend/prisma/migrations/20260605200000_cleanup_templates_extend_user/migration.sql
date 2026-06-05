-- Remove templateId FK and index from Devis
ALTER TABLE "Devis" DROP CONSTRAINT IF EXISTS "Devis_templateId_fkey";
DROP INDEX IF EXISTS "Devis_templateId_idx";
ALTER TABLE "Devis" DROP COLUMN IF EXISTS "templateId";
ALTER TABLE "Devis" DROP COLUMN IF EXISTS "selectedOptions";

-- Drop TemplateLine (depends on Template)
DROP TABLE IF EXISTS "TemplateLine";

-- Drop Template (depends on User)
DROP TABLE IF EXISTS "Template";

-- Extend User model with business profile fields
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "address" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "bankName" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "iban" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "bic" TEXT;
