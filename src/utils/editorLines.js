// A zero-price service is a real line. Only unnamed placeholders are omitted.
export function validDocumentLines(lines = []) {
  return lines.filter((line) => String(line.label || "").trim()
    && Number.isFinite(Number(line.price)) && Number(line.price) >= 0);
}
