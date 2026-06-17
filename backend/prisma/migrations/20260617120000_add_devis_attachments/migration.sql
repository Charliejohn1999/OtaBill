-- CreateTable
CREATE TABLE "DevisAttachment" (
    "id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "devisId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DevisAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DevisAttachment_devisId_idx" ON "DevisAttachment"("devisId");

-- AddForeignKey
ALTER TABLE "DevisAttachment" ADD CONSTRAINT "DevisAttachment_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES "Devis"("id") ON DELETE CASCADE ON UPDATE CASCADE;
