CREATE TABLE "DocumentSettings" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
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
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentSettings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DocumentSettings_userId_key" ON "DocumentSettings"("userId");

ALTER TABLE "DocumentSettings" ADD CONSTRAINT "DocumentSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
