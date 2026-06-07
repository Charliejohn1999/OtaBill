import type { FastifyPluginAsync } from "fastify";

type DocumentSettingsBody = {
  pdfTheme?: string;
  primaryColor?: string;
  pdfTypography?: string;
  pdfMargin?: string;
  tableStyle?: string;
  footerStyle?: string;
  showLogo?: boolean;
  showDocumentTitle?: boolean;
  termsAndConditions?: string | null;
  headerNotes?: string | null;
  footerNotes?: string | null;
  mediatorMention?: string | null;
  showVatMention?: boolean;
  vatMention?: string | null;
  showAgaMention?: boolean;
  agaMention?: string | null;
  showApprovalMention?: boolean;
  approvalMention?: string | null;
  showSourceQuoteRef?: boolean;
  showEmail?: boolean;
  showPhone?: boolean;
  showAddress?: boolean;
  showIban?: boolean;
  showBic?: boolean;
  showSiret?: boolean;
  showVatNumber?: boolean;
  showIbanOnQuotes?: boolean;
  showIbanOnInvoices?: boolean;
  showBicOnQuotes?: boolean;
  showBicOnInvoices?: boolean;
  showFooter?: boolean;
  footerText?: string | null;
  secondaryColor?: string;
  decorationStyle?: string;
  showDecorations?: boolean;
  showCompanyInfo?: boolean;
  showClientInfo?: boolean;
  showNotes?: boolean;
  showPaymentTerms?: boolean;
  showLegalMentions?: boolean;
  showSignature?: boolean;
  logoImage?: string | null;
  footerLogos?: string | null;
  showColumnNumber?: boolean;
  showColumnDesignation?: boolean;
  showColumnUnit?: boolean;
  showColumnQuantity?: boolean;
  showColumnUnitPrice?: boolean;
  showColumnAmountHT?: boolean;
  showColumnAmountTTC?: boolean;
};

const documentSettingsSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    pdfTheme: { type: "string", enum: ["minimal", "modern", "professional", "premium", "elegant"] },
    primaryColor: { type: "string", pattern: "^#[0-9A-Fa-f]{6}$" },
    pdfTypography: { type: "string", enum: ["sans", "serif", "mono"] },
    pdfMargin: { type: "string", enum: ["compact", "comfortable", "spacious"] },
    tableStyle: { type: "string", enum: ["simple", "striped", "bordered"] },
    footerStyle: { type: "string", enum: ["discreet", "band", "signature"] },
    showLogo: { type: "boolean" },
    showDocumentTitle: { type: "boolean" },
    termsAndConditions: { type: ["string", "null"] },
    headerNotes: { type: ["string", "null"] },
    footerNotes: { type: ["string", "null"] },
    mediatorMention: { type: ["string", "null"] },
    showVatMention: { type: "boolean" },
    vatMention: { type: ["string", "null"] },
    showAgaMention: { type: "boolean" },
    agaMention: { type: ["string", "null"] },
    showApprovalMention: { type: "boolean" },
    approvalMention: { type: ["string", "null"] },
    showSourceQuoteRef: { type: "boolean" },
    showEmail: { type: "boolean" },
    showPhone: { type: "boolean" },
    showAddress: { type: "boolean" },
    showIban: { type: "boolean" },
    showBic: { type: "boolean" },
    showSiret: { type: "boolean" },
    showVatNumber: { type: "boolean" },
    showIbanOnQuotes: { type: "boolean" },
    showIbanOnInvoices: { type: "boolean" },
    showBicOnQuotes: { type: "boolean" },
    showBicOnInvoices: { type: "boolean" },
    showFooter: { type: "boolean" },
    footerText: { type: ["string", "null"] },
    secondaryColor: { type: "string", pattern: "^#[0-9A-Fa-f]{6}$" },
    decorationStyle: { type: "string", enum: ["none", "geometric", "sidebar", "abstract", "header-deco", "footer-deco"] },
    showDecorations: { type: "boolean" },
    showCompanyInfo: { type: "boolean" },
    showClientInfo: { type: "boolean" },
    showNotes: { type: "boolean" },
    showPaymentTerms: { type: "boolean" },
    showLegalMentions: { type: "boolean" },
    showSignature: { type: "boolean" },
    logoImage: { type: ["string", "null"] },
    footerLogos: { type: ["string", "null"] },
    showColumnNumber: { type: "boolean" },
    showColumnDesignation: { type: "boolean" },
    showColumnUnit: { type: "boolean" },
    showColumnQuantity: { type: "boolean" },
    showColumnUnitPrice: { type: "boolean" },
    showColumnAmountHT: { type: "boolean" },
    showColumnAmountTTC: { type: "boolean" },
  },
};

function sanitize(body: DocumentSettingsBody) {
  return {
    ...(body.pdfTheme !== undefined && { pdfTheme: body.pdfTheme }),
    ...(body.primaryColor !== undefined && { primaryColor: body.primaryColor }),
    ...(body.pdfTypography !== undefined && { pdfTypography: body.pdfTypography }),
    ...(body.pdfMargin !== undefined && { pdfMargin: body.pdfMargin }),
    ...(body.tableStyle !== undefined && { tableStyle: body.tableStyle }),
    ...(body.footerStyle !== undefined && { footerStyle: body.footerStyle }),
    ...(body.showLogo !== undefined && { showLogo: body.showLogo }),
    ...(body.showDocumentTitle !== undefined && { showDocumentTitle: body.showDocumentTitle }),
    ...(body.termsAndConditions !== undefined && { termsAndConditions: body.termsAndConditions }),
    ...(body.headerNotes !== undefined && { headerNotes: body.headerNotes }),
    ...(body.footerNotes !== undefined && { footerNotes: body.footerNotes }),
    ...(body.mediatorMention !== undefined && { mediatorMention: body.mediatorMention }),
    ...(body.showVatMention !== undefined && { showVatMention: body.showVatMention }),
    ...(body.vatMention !== undefined && { vatMention: body.vatMention }),
    ...(body.showAgaMention !== undefined && { showAgaMention: body.showAgaMention }),
    ...(body.agaMention !== undefined && { agaMention: body.agaMention }),
    ...(body.showApprovalMention !== undefined && { showApprovalMention: body.showApprovalMention }),
    ...(body.approvalMention !== undefined && { approvalMention: body.approvalMention }),
    ...(body.showSourceQuoteRef !== undefined && { showSourceQuoteRef: body.showSourceQuoteRef }),
    ...(body.showEmail !== undefined && { showEmail: body.showEmail }),
    ...(body.showPhone !== undefined && { showPhone: body.showPhone }),
    ...(body.showAddress !== undefined && { showAddress: body.showAddress }),
    ...(body.showIban !== undefined && { showIban: body.showIban }),
    ...(body.showBic !== undefined && { showBic: body.showBic }),
    ...(body.showSiret !== undefined && { showSiret: body.showSiret }),
    ...(body.showVatNumber !== undefined && { showVatNumber: body.showVatNumber }),
    ...(body.showIbanOnQuotes !== undefined && { showIbanOnQuotes: body.showIbanOnQuotes }),
    ...(body.showIbanOnInvoices !== undefined && { showIbanOnInvoices: body.showIbanOnInvoices }),
    ...(body.showBicOnQuotes !== undefined && { showBicOnQuotes: body.showBicOnQuotes }),
    ...(body.showBicOnInvoices !== undefined && { showBicOnInvoices: body.showBicOnInvoices }),
    ...(body.showFooter !== undefined && { showFooter: body.showFooter }),
    ...(body.footerText !== undefined && { footerText: body.footerText }),
    ...(body.secondaryColor !== undefined && { secondaryColor: body.secondaryColor }),
    ...(body.decorationStyle !== undefined && { decorationStyle: body.decorationStyle }),
    ...(body.showDecorations !== undefined && { showDecorations: body.showDecorations }),
    ...(body.showCompanyInfo !== undefined && { showCompanyInfo: body.showCompanyInfo }),
    ...(body.showClientInfo !== undefined && { showClientInfo: body.showClientInfo }),
    ...(body.showNotes !== undefined && { showNotes: body.showNotes }),
    ...(body.showPaymentTerms !== undefined && { showPaymentTerms: body.showPaymentTerms }),
    ...(body.showLegalMentions !== undefined && { showLegalMentions: body.showLegalMentions }),
    ...(body.showSignature !== undefined && { showSignature: body.showSignature }),
    ...(body.logoImage !== undefined && { logoImage: body.logoImage }),
    ...(body.footerLogos !== undefined && { footerLogos: body.footerLogos }),
    ...(body.showColumnNumber !== undefined && { showColumnNumber: body.showColumnNumber }),
    ...(body.showColumnDesignation !== undefined && { showColumnDesignation: body.showColumnDesignation }),
    ...(body.showColumnUnit !== undefined && { showColumnUnit: body.showColumnUnit }),
    ...(body.showColumnQuantity !== undefined && { showColumnQuantity: body.showColumnQuantity }),
    ...(body.showColumnUnitPrice !== undefined && { showColumnUnitPrice: body.showColumnUnitPrice }),
    ...(body.showColumnAmountHT !== undefined && { showColumnAmountHT: body.showColumnAmountHT }),
    ...(body.showColumnAmountTTC !== undefined && { showColumnAmountTTC: body.showColumnAmountTTC }),
  };
}

export const documentSettingsRoutes: FastifyPluginAsync = async (app) => {
  app.get("/documents", async (request) => {
    const { userId } = request.user;
    return app.prisma.documentSettings.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });
  });

  app.put<{ Body: DocumentSettingsBody }>("/documents", { schema: { body: documentSettingsSchema } }, async (request) => {
    const { userId } = request.user;
    const data = sanitize(request.body);

    return app.prisma.documentSettings.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
  });
};
