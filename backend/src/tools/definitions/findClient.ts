import type { Tool } from "../types.js";

export const findClient: Tool = {
  definition: {
    name: "find_client",
    description:
      "Recherche un client par nom, email ou ville. Retourne les correspondances avec leurs statistiques (nombre de devis/factures, CA).",
    category: "clients",
    permissions: ["read"],
    params: [
      { name: "query", type: "string", description: "Texte de recherche (nom, email, ville)", required: true },
      { name: "limit", type: "number", description: "Nombre max de résultats", required: false, default: 5 },
    ],
    output: {
      type: "object",
      description: "Liste de clients correspondants avec statistiques",
      properties: {
        clients: { type: "array", description: "Clients trouvés [{id, name, email, city, stats}]" },
        total: { type: "number", description: "Nombre total de correspondances" },
      },
    },
    examples: [
      {
        title: "Recherche par nom",
        input: { query: "omega" },
        output: {
          clients: [
            {
              id: "cl123",
              name: "Studio Omega",
              email: "hello@studio-omega.fr",
              city: "Lyon",
              stats: { devisCount: 3, factureCount: 2, totalBilled: 8500 },
            },
          ],
          total: 1,
        },
      },
    ],
  },

  handler: async (input, context) => {
    const { userId, prisma } = context;
    const query = input.query as string;
    const limit = Math.min((input.limit as number) || 5, 20);

    const clients = await prisma.client.findMany({
      where: {
        userId,
        OR: [
          { name: { contains: query, mode: "insensitive" } },
          { email: { contains: query, mode: "insensitive" } },
          { city: { contains: query, mode: "insensitive" } },
          { contact: { contains: query, mode: "insensitive" } },
        ],
      },
      include: {
        _count: { select: { devis: true, factures: true } },
        factures: { select: { amount: true, status: true } },
      },
      take: limit,
      orderBy: { name: "asc" },
    });

    const results = clients.map((c: any) => ({
      id: c.id,
      name: c.name,
      email: c.email,
      phone: c.phone,
      city: c.city,
      type: c.type,
      contact: c.contact,
      stats: {
        devisCount: c._count.devis,
        factureCount: c._count.factures,
        totalBilled: c.factures
          .filter((f: any) => f.status === "payée" || f.status === "payé")
          .reduce((sum: number, f: any) => sum + Number(f.amount), 0),
      },
    }));

    return {
      success: true,
      requiresConfirmation: false,
      data: {
        clients: results,
        total: results.length,
      },
    };
  },
};
