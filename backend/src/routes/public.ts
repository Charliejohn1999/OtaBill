import rateLimit from "@fastify/rate-limit";
import type { FastifyPluginAsync } from "fastify";
import { serializeDevis, serializeFacture } from "../utils/serialization.js";

type TokenParams = { token: string };

function emitterPayload(user: any) {
  return {
    name: user.name || "",
    company: user.company || "",
    email: user.email || "",
    phone: user.phone || "",
    address: user.address || "",
    postalCode: user.postalCode || "",
    city: user.city || "",
    country: user.country || "",
    siret: user.siret || "",
    vatNumber: user.vatNumber || "",
    bankName: user.bankName || "",
    iban: user.iban || "",
    bic: user.bic || "",
  };
}

function clientPayload(client: any) {
  return {
    name: client.name || "",
    contact: client.contact || "",
    email: client.email || "",
    phone: client.phone || "",
    address: client.address || "",
    postalCode: client.postalCode || "",
    city: client.city || "",
    country: client.country || "",
    siret: client.siret || "",
    vatNumber: client.vatNumber || "",
  };
}

// Routes publiques (sans authentification) : consultation d'un document partagé.
// Le token (24 octets aléatoires) fait office de capacité ; rate limit anti force brute.
export const publicRoutes: FastifyPluginAsync = async (app) => {
  await app.register(rateLimit, {
    max: 30,
    timeWindow: "1 minute",
    keyGenerator: (request) => request.ip,
  });

  app.get<{ Params: TokenParams }>("/documents/:token", async (request, reply) => {
    const { token } = request.params;
    if (!token || token.length < 16) return reply.code(404).send({ error: "Document introuvable." });

    const trackView = { shareViewCount: { increment: 1 }, shareLastViewedAt: new Date() };

    const devis = await app.prisma.devis.findUnique({
      where: { shareToken: token },
      include: { client: true, user: true, lines: { orderBy: { id: "asc" } } },
    });
    if (devis) {
      app.prisma.devis.update({
        where: { id: devis.id },
        data: { ...trackView, shareFirstViewedAt: devis.shareFirstViewedAt || new Date() },
      }).catch(() => {});
      const d = serializeDevis(devis);
      return {
        kind: "devis",
        number: d.number,
        date: d.date,
        status: d.status,
        amount: d.amount,
        payment: d.payment,
        legal: d.legal,
        subtitle: d.subtitle,
        showSubtitle: d.showSubtitle,
        pdfSettings: d.pdfSettings,
        lines: (d.lines || []).map((l: any) => ({ label: l.label, description: l.description, quantity: l.quantity, unitPrice: l.unitPrice })),
        client: clientPayload(devis.client),
        emitter: emitterPayload(devis.user),
      };
    }

    const facture = await app.prisma.facture.findUnique({
      where: { shareToken: token },
      include: { client: true, user: true, devis: { select: { number: true } }, lines: { orderBy: { id: "asc" } } },
    });
    if (facture) {
      app.prisma.facture.update({
        where: { id: facture.id },
        data: { ...trackView, shareFirstViewedAt: facture.shareFirstViewedAt || new Date() },
      }).catch(() => {});
      const f = serializeFacture(facture);
      return {
        kind: "facture",
        number: f.number,
        date: f.date,
        status: f.status,
        amount: f.amount,
        due: f.due,
        dueDate: f.dueDate,
        payment: f.payment,
        legal: f.legal,
        subtitle: f.subtitle,
        showSubtitle: f.showSubtitle,
        pdfSettings: f.pdfSettings,
        fromDevisNumber: facture.devis?.number || "",
        lines: (f.lines || []).map((l: any) => ({ label: l.label, description: l.description, quantity: l.quantity, unitPrice: l.unitPrice })),
        client: clientPayload(facture.client),
        emitter: emitterPayload(facture.user),
      };
    }

    return reply.code(404).send({ error: "Document introuvable." });
  });
};
