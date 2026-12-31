// Faux `prisma.usageCounter` pour les tests unitaires qui simulent la base
// (services/usage.ts). Il applique les mêmes conditions que les requêtes
// réelles : plafond (`count: { lt }`), plancher (`count: { gt }`) et alerte
// unique (`alertedAt: null`). Le comportement réel, transaction comprise, est
// couvert par les tests d'intégration.

type Row = {
  userId: string; kind: string; scope: string; period: string; count: number;
  inputTokens: bigint; outputTokens: bigint; costMicros: bigint; alertedAt: Date | null;
};

const keyOf = (where: { userId: string; kind: string; scope?: string; period: string }) =>
  [where.userId, where.kind, where.scope ?? "", where.period].join("|");

export function usageCounterFake() {
  const rows = new Map<string, Row>();
  return {
    rows,
    total: (kind: string) => [...rows.values()].filter((row) => row.kind === kind).reduce((sum, row) => sum + row.count, 0),
    async createMany({ data }: { data: Array<Partial<Row> & { userId: string; kind: string; period: string }> }) {
      let count = 0;
      for (const item of data) {
        if (rows.has(keyOf(item))) continue;
        rows.set(keyOf(item), { scope: "", count: 0, inputTokens: 0n, outputTokens: 0n, costMicros: 0n, alertedAt: null, ...item });
        count += 1;
      }
      return { count };
    },
    async updateMany({ where, data }: { where: any; data: any }) {
      const row = rows.get(keyOf(where));
      if (!row) return { count: 0 };
      if (where.count?.lt !== undefined && !(row.count < where.count.lt)) return { count: 0 };
      if (where.count?.gt !== undefined && !(row.count > where.count.gt)) return { count: 0 };
      if ("alertedAt" in where && where.alertedAt === null && row.alertedAt) return { count: 0 };
      for (const [field, change] of Object.entries<any>(data)) {
        const current = (row as any)[field];
        if (change && typeof change === "object" && "increment" in change) {
          (row as any)[field] = typeof current === "bigint" ? current + BigInt(change.increment) : current + change.increment;
        } else if (change && typeof change === "object" && "decrement" in change) {
          (row as any)[field] = current - change.decrement;
        } else {
          (row as any)[field] = change;
        }
      }
      return { count: 1 };
    },
    async findUnique({ where }: { where: { userId_kind_scope_period: { userId: string; kind: string; scope: string; period: string } } }) {
      return rows.get(keyOf(where.userId_kind_scope_period)) ?? null;
    },
    async findMany({ where }: { where?: { userId?: string | { in: string[] }; period?: { in: string[] } } } = {}) {
      const users = typeof where?.userId === "string" ? [where.userId] : where?.userId?.in;
      return [...rows.values()].filter((row) => (!users || users.includes(row.userId)) && (!where?.period || where.period.in.includes(row.period)));
    },
  };
}
