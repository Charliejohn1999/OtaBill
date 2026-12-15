-- Second facteur de l'administration (audit de décembre 2026, SEC-09).
ALTER TABLE "Session" ADD COLUMN "adminVerifiedAt" TIMESTAMP(3);

CREATE TABLE "AdminSecondFactor" (
    "userId" TEXT NOT NULL,
    "secretCipher" TEXT NOT NULL,
    "enabledAt" TIMESTAMP(3),
    "lastStep" INTEGER,
    "recoveryHashes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminSecondFactor_pkey" PRIMARY KEY ("userId")
);

ALTER TABLE "AdminSecondFactor" ADD CONSTRAINT "AdminSecondFactor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
