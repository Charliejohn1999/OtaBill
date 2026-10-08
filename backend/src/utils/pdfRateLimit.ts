// Limite de débit des rendus PDF, par utilisateur (ou IP à défaut).
//
// Deux compteurs distincts : les PDF de documents gardent la limite
// configurée, les aperçus de l'éditeur (POST …/preview-pdf) ont une limite
// 4 fois plus large. Ils suivent la saisie (anti-rebond de 1,2 s) et sont
// souvent servis par le cache ; un compteur commun rendait l'aperçu
// « indisponible » après une minute d'édition soutenue.
export const PREVIEW_RATE_FACTOR = 4;

type Bucket = { count: number; resetAt: number };
type Options = { max: number; windowMs: number; now?: () => number };

export function createPdfRateLimiter({ max, windowMs, now = Date.now }: Options) {
  const buckets = new Map<string, Bucket>();

  return function rateLimitPdfRequest(request: any, reply: any): boolean {
    const isPreview = request.method === "POST";
    const limit = max * (isPreview ? PREVIEW_RATE_FACTOR : 1);
    const t = now();
    // Évite qu'un identifiant/IP vu une seule fois reste à vie dans le process.
    if (buckets.size > 0) {
      for (const [bucketKey, bucket] of buckets) {
        if (bucket.resetAt <= t) buckets.delete(bucketKey);
      }
    }
    const key = `${request.user?.userId || request.ip}:${isPreview ? "preview" : "pdf"}`;
    const current = buckets.get(key);

    if (!current || current.resetAt <= t) {
      buckets.set(key, { count: 1, resetAt: t + windowMs });
      return false;
    }

    if (current.count >= limit) {
      const retryAfter = Math.max(1, Math.ceil((current.resetAt - t) / 1000));
      request.log.warn({ keySource: request.user?.userId ? "user" : "ip", max: limit, windowMs, retryAfter, preview: isPreview }, "PDF rate limit exceeded");
      reply.header("Retry-After", String(retryAfter));
      reply.code(429).send({ error: "Trop de demandes PDF. Réessaie dans un instant." });
      return true;
    }

    current.count += 1;
    return false;
  };
}
