-- Logos de clients : état sur la fiche, image dans une table à part.
ALTER TABLE "Client" ADD COLUMN "logoSource" TEXT;
ALTER TABLE "Client" ADD COLUMN "logoUpdatedAt" TIMESTAMP(3);

CREATE TABLE "ClientLogo" (
    "clientId" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientLogo_pkey" PRIMARY KEY ("clientId")
);

ALTER TABLE "ClientLogo" ADD CONSTRAINT "ClientLogo_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
