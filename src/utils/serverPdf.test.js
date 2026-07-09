import { describe, it, expect } from "vitest";
import { buildPreviewBody } from "./serverPdf.js";

describe("buildPreviewBody", () => {
  it("transmet la date d'émission et la validité d'un devis au preview serveur", () => {
    const body = buildPreviewBody("devis", {
      docId: "D-2026-0042",
      date: "2026-07-10",
      validityMode: "ONE_MONTH",
      validityDate: null,
      total: 1200,
      client: { name: "Client SA" },
      lines: [{ label: "Audit", qty: 2, price: 600, unit: "hour", vatRateCode: "STANDARD" }],
      pdfSettings: { primaryColor: "#C2410C", showDocumentTitle: false },
    });

    expect(body.date).toBe("2026-07-10");
    expect(body.validityMode).toBe("ONE_MONTH");
    expect(body.validityDate).toBeNull();
    expect(body.lines[0]).toMatchObject({
      quantity: 2,
      unitPrice: 600,
      unit: "hour",
      vatRateCode: "STANDARD",
    });
    expect(body.settings).toMatchObject({
      primaryColor: "#C2410C",
      showDocumentTitle: false,
    });
  });

  it("transmet les champs facture utiles au QR et aux options PDF", () => {
    const body = buildPreviewBody("facture", {
      docId: "F-2026-0042",
      date: "2026-07-10",
      amount: 1200,
      dueDate: "2026-08-10",
      fromDevis: "D-2026-0042",
      client: {
        name: "Client SA",
        address: "Grand-Rue 10",
        postalCode: "1201",
        city: "Genève",
        country: "Suisse",
      },
      lines: [{ label: "Audit", quantity: 1, unitPrice: 1200, unit: "day" }],
      pdfSettings: {
        showLogo: true,
        showIbanOnInvoices: true,
        footerText: "Merci",
        termsAndConditions: "CGV",
      },
    });

    expect(body.sourceQuote).toBe("D-2026-0042");
    expect(body.dueDate).toBe("2026-08-10");
    expect(body.client).toMatchObject({ postalCode: "1201", city: "Genève", country: "Suisse" });
    expect(body.lines[0].unit).toBe("day");
    expect(body.settings).toMatchObject({
      showLogo: true,
      showIbanOnInvoices: true,
      footerText: "Merci",
      termsAndConditions: "CGV",
    });
  });
});
