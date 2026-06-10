-- User: email verification + automated reminder settings
ALTER TABLE "User" ADD COLUMN "emailVerifiedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "autoRemind" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN "remindAfterDays" INTEGER NOT NULL DEFAULT 7;

-- Devis: public share link with view tracking
ALTER TABLE "Devis" ADD COLUMN "shareToken" TEXT;
ALTER TABLE "Devis" ADD COLUMN "shareViewCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Devis" ADD COLUMN "shareFirstViewedAt" TIMESTAMP(3);
ALTER TABLE "Devis" ADD COLUMN "shareLastViewedAt" TIMESTAMP(3);
ALTER TABLE "Devis" ADD COLUMN "sentAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "Devis_shareToken_key" ON "Devis"("shareToken");

-- Facture: public share link + reminder tracking
ALTER TABLE "Facture" ADD COLUMN "shareToken" TEXT;
ALTER TABLE "Facture" ADD COLUMN "shareViewCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Facture" ADD COLUMN "shareFirstViewedAt" TIMESTAMP(3);
ALTER TABLE "Facture" ADD COLUMN "shareLastViewedAt" TIMESTAMP(3);
ALTER TABLE "Facture" ADD COLUMN "sentAt" TIMESTAMP(3);
ALTER TABLE "Facture" ADD COLUMN "lastReminderAt" TIMESTAMP(3);
ALTER TABLE "Facture" ADD COLUMN "reminderCount" INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX "Facture_shareToken_key" ON "Facture"("shareToken");

-- AuthToken: email verification / password reset tokens (hashed)
CREATE TABLE "AuthToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthToken_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AuthToken_tokenHash_key" ON "AuthToken"("tokenHash");
CREATE INDEX "AuthToken_userId_type_idx" ON "AuthToken"("userId", "type");
ALTER TABLE "AuthToken" ADD CONSTRAINT "AuthToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- EmailLog: trace of every email sent or failed
CREATE TABLE "EmailLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "devisId" TEXT,
    "factureId" TEXT,
    "status" TEXT NOT NULL,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EmailLog_userId_createdAt_idx" ON "EmailLog"("userId", "createdAt");
CREATE INDEX "EmailLog_factureId_idx" ON "EmailLog"("factureId");
ALTER TABLE "EmailLog" ADD CONSTRAINT "EmailLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
