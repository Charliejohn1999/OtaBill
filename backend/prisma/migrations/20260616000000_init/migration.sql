-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "initials" TEXT NOT NULL,
    "company" TEXT,
    "address" TEXT,
    "phone" TEXT,
    "bankName" TEXT,
    "iban" TEXT,
    "bic" TEXT,
    "postalCode" TEXT,
    "city" TEXT,
    "country" TEXT,
    "vatNumber" TEXT,
    "siret" TEXT,
    "paymentTerms" TEXT,
    "legalMentions" TEXT,
    "defaultCurrency" TEXT DEFAULT 'EUR',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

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

-- CreateTable
CREATE TABLE "DocumentSettings" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "pdfTheme" TEXT NOT NULL DEFAULT 'default',
    "primaryColor" TEXT NOT NULL DEFAULT '#5B57E0',
    "pdfTypography" TEXT NOT NULL DEFAULT 'sans',
    "pdfMargin" TEXT NOT NULL DEFAULT 'comfortable',
    "tableStyle" TEXT NOT NULL DEFAULT 'striped',
    "footerStyle" TEXT NOT NULL DEFAULT 'discreet',
    "showLogo" BOOLEAN NOT NULL DEFAULT true,
    "showDocumentTitle" BOOLEAN NOT NULL DEFAULT true,
    "termsAndConditions" TEXT,
    "headerNotes" TEXT,
    "footerNotes" TEXT,
    "mediatorMention" TEXT,
    "showVatMention" BOOLEAN NOT NULL DEFAULT true,
    "vatMention" TEXT DEFAULT 'TVA non applicable, art. 293 B du CGI',
    "showAgaMention" BOOLEAN NOT NULL DEFAULT false,
    "agaMention" TEXT,
    "showApprovalMention" BOOLEAN NOT NULL DEFAULT true,
    "approvalMention" TEXT DEFAULT 'Bon pour accord',
    "showSourceQuoteRef" BOOLEAN NOT NULL DEFAULT true,
    "showEmail" BOOLEAN NOT NULL DEFAULT true,
    "showPhone" BOOLEAN NOT NULL DEFAULT true,
    "showAddress" BOOLEAN NOT NULL DEFAULT true,
    "showIban" BOOLEAN NOT NULL DEFAULT true,
    "showBic" BOOLEAN NOT NULL DEFAULT true,
    "showSiret" BOOLEAN NOT NULL DEFAULT true,
    "showVatNumber" BOOLEAN NOT NULL DEFAULT true,
    "showIbanOnQuotes" BOOLEAN NOT NULL DEFAULT false,
    "showIbanOnInvoices" BOOLEAN NOT NULL DEFAULT true,
    "showBicOnQuotes" BOOLEAN NOT NULL DEFAULT false,
    "showBicOnInvoices" BOOLEAN NOT NULL DEFAULT true,
    "showFooter" BOOLEAN NOT NULL DEFAULT true,
    "footerText" TEXT DEFAULT 'Document généré avec OtaBill',
    "secondaryColor" TEXT NOT NULL DEFAULT '#6E6A63',
    "decorationStyle" TEXT NOT NULL DEFAULT 'none',
    "showDecorations" BOOLEAN NOT NULL DEFAULT true,
    "showCompanyInfo" BOOLEAN NOT NULL DEFAULT true,
    "showClientInfo" BOOLEAN NOT NULL DEFAULT true,
    "showNotes" BOOLEAN NOT NULL DEFAULT true,
    "showPaymentTerms" BOOLEAN NOT NULL DEFAULT true,
    "showLegalMentions" BOOLEAN NOT NULL DEFAULT true,
    "showSignature" BOOLEAN NOT NULL DEFAULT true,
    "logoImage" TEXT,
    "footerLogos" TEXT,
    "showColumnNumber" BOOLEAN NOT NULL DEFAULT true,
    "showColumnDesignation" BOOLEAN NOT NULL DEFAULT true,
    "showColumnUnit" BOOLEAN NOT NULL DEFAULT false,
    "showColumnQuantity" BOOLEAN NOT NULL DEFAULT true,
    "showColumnUnitPrice" BOOLEAN NOT NULL DEFAULT true,
    "showColumnAmountHT" BOOLEAN NOT NULL DEFAULT true,
    "showColumnAmountTTC" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiDraft" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "intent" TEXT NOT NULL DEFAULT 'draft_devis',
    "prompt" TEXT NOT NULL,
    "result" JSONB NOT NULL,
    "title" TEXT NOT NULL,
    "totalAmount" DECIMAL(12,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "usedAt" TIMESTAMP(3),
    "devisId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiDraft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Client" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT,
    "contact" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "city" TEXT,
    "color" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Devis" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "date" TEXT,
    "payment" TEXT,
    "legal" TEXT,
    "clientId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "subtitle" TEXT,
    "showSubtitle" BOOLEAN NOT NULL DEFAULT false,
    "pdfSettings" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Devis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DevisLine" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "quantity" DECIMAL(10,2) NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "devisId" TEXT NOT NULL,

    CONSTRAINT "DevisLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Facture" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "date" TEXT,
    "due" TEXT,
    "dueDate" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "paymentMethod" TEXT,
    "payment" TEXT,
    "legal" TEXT,
    "clientId" TEXT NOT NULL,
    "devisId" TEXT,
    "userId" TEXT NOT NULL,
    "subtitle" TEXT,
    "showSubtitle" BOOLEAN NOT NULL DEFAULT false,
    "pdfSettings" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Facture_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FactureLine" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "quantity" DECIMAL(10,2) NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "factureId" TEXT NOT NULL,

    CONSTRAINT "FactureLine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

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

-- CreateIndex
CREATE UNIQUE INDEX "DocumentSettings_userId_key" ON "DocumentSettings"("userId");

-- CreateIndex
CREATE INDEX "AiDraft_userId_status_createdAt_idx" ON "AiDraft"("userId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "AiDraft_userId_intent_createdAt_idx" ON "AiDraft"("userId", "intent", "createdAt");

-- CreateIndex
CREATE INDEX "AiDraft_devisId_idx" ON "AiDraft"("devisId");

-- CreateIndex
CREATE INDEX "Client_userId_idx" ON "Client"("userId");

-- CreateIndex
CREATE INDEX "Devis_clientId_idx" ON "Devis"("clientId");

-- CreateIndex
CREATE INDEX "Devis_userId_idx" ON "Devis"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Devis_userId_number_key" ON "Devis"("userId", "number");

-- CreateIndex
CREATE INDEX "DevisLine_devisId_idx" ON "DevisLine"("devisId");

-- CreateIndex
CREATE UNIQUE INDEX "Facture_devisId_key" ON "Facture"("devisId");

-- CreateIndex
CREATE INDEX "Facture_clientId_idx" ON "Facture"("clientId");

-- CreateIndex
CREATE INDEX "Facture_userId_idx" ON "Facture"("userId");

-- CreateIndex
CREATE INDEX "Facture_dueDate_idx" ON "Facture"("dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "Facture_userId_number_key" ON "Facture"("userId", "number");

-- CreateIndex
CREATE INDEX "FactureLine_factureId_idx" ON "FactureLine"("factureId");

-- AddForeignKey
ALTER TABLE "LineSuggestion" ADD CONSTRAINT "LineSuggestion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentSettings" ADD CONSTRAINT "DocumentSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiDraft" ADD CONSTRAINT "AiDraft_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiDraft" ADD CONSTRAINT "AiDraft_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES "Devis"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Client" ADD CONSTRAINT "Client_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Devis" ADD CONSTRAINT "Devis_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Devis" ADD CONSTRAINT "Devis_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DevisLine" ADD CONSTRAINT "DevisLine_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES "Devis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Facture" ADD CONSTRAINT "Facture_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Facture" ADD CONSTRAINT "Facture_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES "Devis"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Facture" ADD CONSTRAINT "Facture_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FactureLine" ADD CONSTRAINT "FactureLine_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "Facture"("id") ON DELETE CASCADE ON UPDATE CASCADE;
