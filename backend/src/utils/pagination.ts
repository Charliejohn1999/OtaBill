export type PageDirection = "asc" | "desc";

export type PageQuery = {
  clientId?: string;
  limit?: number;
  cursor?: string;
  search?: string;
  status?: string;
  sort?: string;
};

type CursorPayload = { createdAt: string; id: string; direction: PageDirection };

export const pageQuerySchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    clientId: { type: "string", minLength: 1, maxLength: 100 },
    limit: { type: "integer", minimum: 1, maximum: 100 },
    cursor: { type: "string", minLength: 8, maxLength: 500 },
    search: { type: "string", maxLength: 200 },
    status: { type: "string", maxLength: 40 },
    sort: { type: "string", enum: ["created_desc", "created_asc"] },
  },
} as const;

export class InvalidCursorError extends Error {
  constructor() {
    super("Curseur de pagination invalide.");
    this.name = "InvalidCursorError";
  }
}

export function pageDirection(sort?: string): PageDirection {
  return sort === "created_asc" ? "asc" : "desc";
}

export function encodeCursor(row: { createdAt: Date; id: string }, direction: PageDirection) {
  return Buffer.from(JSON.stringify({ createdAt: row.createdAt.toISOString(), id: row.id, direction }), "utf8").toString("base64url");
}

export function decodeCursor(cursor: string | undefined, direction: PageDirection): CursorPayload | null {
  if (!cursor) return null;
  try {
    const payload = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as CursorPayload;
    const date = new Date(payload.createdAt);
    if (!payload.id || payload.direction !== direction || Number.isNaN(date.getTime())) throw new Error("invalid");
    return { createdAt: date.toISOString(), id: payload.id, direction };
  } catch {
    throw new InvalidCursorError();
  }
}

export function cursorWhere(cursor: CursorPayload | null, direction: PageDirection) {
  if (!cursor) return {};
  const date = new Date(cursor.createdAt);
  const comparator = direction === "desc" ? "lt" : "gt";
  return {
    OR: [
      { createdAt: { [comparator]: date } },
      { createdAt: date, id: { [comparator]: cursor.id } },
    ],
  };
}

export function pageResult<T extends { id: string; createdAt: Date }, R>(
  rows: T[],
  limit: number,
  direction: PageDirection,
  map: (row: T) => R,
) {
  const hasMore = rows.length > limit;
  const visible = hasMore ? rows.slice(0, limit) : rows;
  return {
    items: visible.map(map),
    nextCursor: hasMore ? encodeCursor(visible.at(-1)!, direction) : null,
  };
}

