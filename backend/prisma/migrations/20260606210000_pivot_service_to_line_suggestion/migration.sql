-- DropTable
DROP TABLE IF EXISTS "Service";

-- CreateTable
CREATE TABLE "LineSuggestion" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "unit" TEXT,
    "usageCount" INTEGER NOT NULL DEFAULT 1,
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastPrice" DECIMAL(12,2) NOT NULL,
    "minPrice" DECIMAL(12,2) NOT NULL,
    "maxPrice" DECIMAL(12,2) NOT NULL,
    "averagePrice" DECIMAL(12,2) NOT NULL,
    "priceHistory" JSONB NOT NULL DEFAULT '[]',
    "favorite" BOOLEAN NOT NULL DEFAULT false,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LineSuggestion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LineSuggestion_userId_label_key" ON "LineSuggestion"("userId", "label");

-- CreateIndex
CREATE INDEX "LineSuggestion_userId_hidden_idx" ON "LineSuggestion"("userId", "hidden");

-- CreateIndex
CREATE INDEX "LineSuggestion_userId_favorite_idx" ON "LineSuggestion"("userId", "favorite");

-- CreateIndex
CREATE INDEX "LineSuggestion_userId_usageCount_idx" ON "LineSuggestion"("userId", "usageCount");

-- CreateIndex
CREATE INDEX "LineSuggestion_userId_lastUsedAt_idx" ON "LineSuggestion"("userId", "lastUsedAt");

-- AddForeignKey
ALTER TABLE "LineSuggestion" ADD CONSTRAINT "LineSuggestion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
