import type { Tool } from "../types.js";

export const createClient: Tool = {
  definition: {
    name: "create_client",
    description:
      "Prépare la création d'un client à partir d'informations partielles. Vérifie l'absence de doublon par nom ou email. Retourne un aperçu pour validation.",
    category: "clients",
    permissions: ["write"],
    params: [
      { name: "name", type: "string", description: "Nom du client ou de l'entreprise", required: true },
      { name: "email", type: "string", description: "Adresse email", required: false },
      { name: "phone", type: "string", description: "Téléphone", required: false },
      { name: "contact", type: "string", description: "Nom du contact principal", required: false },
      { name: "city", type: "string", description: "Ville", required: false },
      { name: "type", type: "string", description: "Type de client", required: false, enum: ["particulier", "entreprise", "association"] },
    ],
    output: {
      type: "object",
      description: "Aperçu du client à créer, avec alerte doublon si applicable",
      properties: {
        client: { type: "object", description: "Données du client à créer" },
        possibleDuplicates: { type: "array", description: "Clients existants similaires [{id, name, email}]" },
      },
    },
    examples: [
      {
        title: "Créer un client entreprise",
        input: { name: "Studio Omega", email: "hello@studio-omega.fr", city: "Lyon", type: "entreprise" },
        output: {
          client: { name: "Studio Omega", email: "hello@studio-omega.fr", city: "Lyon", type: "entreprise" },
          possibleDuplicates: [],
        },
      },
      {
        title: "Doublon détecté",
        input: { name: "Omega Studio" },
        output: {
          client: { name: "Omega Studio" },
          possibleDuplicates: [{ id: "cl123", name: "Studio Omega", email: "hello@studio-omega.fr" }],
        },
      },
    ],
  },

  handler: async (input, context) => {
    const { userId, prisma } = context;
    const name = input.name as string;

    const existing = await prisma.client.findMany({
      where: {
        userId,
        OR: [
          { name: { contains: name, mode: "insensitive" } },
          ...(input.email ? [{ email: { equals: input.email as string, mode: "insensitive" as const } }] : []),
        ],
      },
      select: { id: true, name: true, email: true, phone: true, city: true },
      take: 5,
    });

    const clientData = {
      name,
      email: (input.email as string) || null,
      phone: (input.phone as string) || null,
      contact: (input.contact as string) || null,
      city: (input.city as string) || null,
      type: (input.type as string) || null,
    };

    const hasDuplicates = existing.length > 0;

    return {
      success: true,
      requiresConfirmation: true,
      confirmationMessage: hasDuplicates
        ? `Créer "${name}" ? Attention : ${existing.length} client(s) similaire(s) trouvé(s).`
        : `Créer le client "${name}" ?`,
      data: {
        client: clientData,
        possibleDuplicates: existing,
      },
      pendingAction: {
        tool: "create_client",
        payload: clientData,
      },
    };
  },
};
