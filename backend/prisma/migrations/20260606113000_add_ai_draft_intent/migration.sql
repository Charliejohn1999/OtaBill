ALTER TABLE "AiDraft" ADD COLUMN "intent" TEXT NOT NULL DEFAULT 'draft_devis';

CREATE INDEX "AiDraft_userId_intent_createdAt_idx" ON "AiDraft"("userId", "intent", "createdAt");
