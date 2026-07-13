export const DOCUMENT_CURRENCIES = ["CHF", "EUR", "USD", "GBP"] as const;
export type DocumentCurrency = typeof DOCUMENT_CURRENCIES[number];

export function normalizeDocumentCurrency(
  value: string | null | undefined,
  fallback: string = "CHF",
): DocumentCurrency {
  const normalized = (value ?? "").trim().toUpperCase();
  if ((DOCUMENT_CURRENCIES as readonly string[]).includes(normalized)) {
    return normalized as DocumentCurrency;
  }
  const normalizedFallback = fallback.trim().toUpperCase();
  return (DOCUMENT_CURRENCIES as readonly string[]).includes(normalizedFallback)
    ? normalizedFallback as DocumentCurrency
    : "CHF";
}
