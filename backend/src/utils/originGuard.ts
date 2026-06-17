const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

type OriginContext = {
  host?: string | string[];
  forwardedHost?: string | string[];
  forwardedProto?: string | string[];
  protocol?: string;
};

function firstHeaderValue(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0];
  return value;
}

function firstForwardedValue(value: string | string[] | undefined) {
  return firstHeaderValue(value)?.split(",")[0]?.trim();
}

function normalizeOrigin(value: unknown) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

function configuredOrigins(corsOrigin: string) {
  const configured = corsOrigin.trim();
  if (configured === "*") return "*" as const;

  return configured
    .split(",")
    .map((origin) => normalizeOrigin(origin))
    .filter((origin): origin is string => Boolean(origin));
}

function requestOrigins(context: OriginContext) {
  const host = firstForwardedValue(context.forwardedHost) || firstHeaderValue(context.host);
  if (!host) return [];

  const proto = firstForwardedValue(context.forwardedProto) || context.protocol;
  const candidates = proto ? [`${proto}://${host}`] : [`https://${host}`, `http://${host}`];

  return candidates
    .map((origin) => normalizeOrigin(origin))
    .filter((origin): origin is string => Boolean(origin));
}

export function isStateChangingMethod(method: string) {
  return STATE_CHANGING_METHODS.has(method.toUpperCase());
}

export function isAllowedRequestOrigin(originHeader: unknown, corsOrigin: string, context: OriginContext = {}) {
  const origin = normalizeOrigin(originHeader);
  if (!origin) return originHeader === undefined;

  const configured = configuredOrigins(corsOrigin);
  if (configured === "*") return true;
  if (configured.includes(origin)) return true;

  return requestOrigins(context).includes(origin);
}
