import type { FastifyPluginAsync } from "fastify";
import { PdfAssetValidationError, validateLogoDataUri } from "../domain/pdfAssets.js";

type DocumentSettingsBody = {
  pdfTheme?: string;
  primaryColor?: string;
  showLogo?: boolean;
  showDocumentTitle?: boolean;
  termsAndConditions?: string | null;
  mediatorMention?: string | null;
  showVatMention?: boolean;
  vatMention?: string | null;
  showApprovalMention?: boolean;
  approvalMention?: string | null;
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
  showDecorations?: boolean;
  showCompanyInfo?: boolean;
  showClientInfo?: boolean;
  showPaymentTerms?: boolean;
  logoImage?: string | null;
  showColumnNumber?: boolean;
};

const documentSettingsSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    pdfTheme: { type: "string", enum: ["default"] },
    primaryColor: { type: "string", pattern: "^#[0-9A-Fa-f]{6}$" },
    showLogo: { type: "boolean" },
    showDocumentTitle: { type: "boolean" },
    termsAndConditions: { type: ["string", "null"] },
    mediatorMention: { type: ["string", "null"] },
    showVatMention: { type: "boolean" },
    vatMention: { type: ["string", "null"] },
    showApprovalMention: { type: "boolean" },
    approvalMention: { type: ["string", "null"] },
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
    showDecorations: { type: "boolean" },
    showCompanyInfo: { type: "boolean" },
    showClientInfo: { type: "boolean" },
    showPaymentTerms: { type: "boolean" },
    logoImage: { type: ["string", "null"], maxLength: 700000 },
    showColumnNumber: { type: "boolean" },
  },
};

function sanitize(body: DocumentSettingsBody) {
  return {
    ...(body.pdfTheme !== undefined && { pdfTheme: body.pdfTheme }),
    ...(body.primaryColor !== undefined && { primaryColor: body.primaryColor }),
    ...(body.showLogo !== undefined && { showLogo: body.showLogo }),
    ...(body.showDocumentTitle !== undefined && { showDocumentTitle: body.showDocumentTitle }),
    ...(body.termsAndConditions !== undefined && { termsAndConditions: body.termsAndConditions }),
    ...(body.mediatorMention !== undefined && { mediatorMention: body.mediatorMention }),
    ...(body.showVatMention !== undefined && { showVatMention: body.showVatMention }),
    ...(body.vatMention !== undefined && { vatMention: body.vatMention }),
    ...(body.showApprovalMention !== undefined && { showApprovalMention: body.showApprovalMention }),
    ...(body.approvalMention !== undefined && { approvalMention: body.approvalMention }),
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
    ...(body.showDecorations !== undefined && { showDecorations: body.showDecorations }),
    ...(body.showCompanyInfo !== undefined && { showCompanyInfo: body.showCompanyInfo }),
    ...(body.showClientInfo !== undefined && { showClientInfo: body.showClientInfo }),
    ...(body.showPaymentTerms !== undefined && { showPaymentTerms: body.showPaymentTerms }),
    ...(body.logoImage !== undefined && { logoImage: validateLogoDataUri(body.logoImage) }),
    ...(body.showColumnNumber !== undefined && { showColumnNumber: body.showColumnNumber }),
  };
}

export const documentSettingsRoutes: FastifyPluginAsync = async (app) => {
  app.get("/documents", async (request) => {
    const { userId } = request.user;
    return app.prisma.documentSettings.upsert({
      where: { userId },
      create: { userId, pdfTheme: "default" },
      update: {},
    });
  });

  app.put<{ Body: DocumentSettingsBody }>("/documents", { schema: { body: documentSettingsSchema } }, async (request, reply) => {
    const { userId } = request.user;
    let data;
    try {
      data = sanitize({ ...request.body, pdfTheme: "default" });
    } catch (error) {
      if (error instanceof PdfAssetValidationError) return reply.code(422).send({ error: error.message });
      throw error;
    }

    return app.prisma.documentSettings.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
  });
};
