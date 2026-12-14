// Teintes des logos génériques de clients : un fond doux et une encre de la
// même famille, choisies pour s'accorder au vert sapin. Le nom du client
// décide de la teinte, donc elle reste la même partout dans l'app.
export const CLIENT_TONES = ["pine", "ink", "ochre", "clay", "slate", "rose", "olive", "sand"];

export function clientTone(name = "") {
  let hash = 0;
  for (const char of String(name).trim().toLowerCase()) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  return CLIENT_TONES[hash % CLIENT_TONES.length];
}

export function clientInitial(name = "") {
  const match = String(name).trim().match(/[\p{L}\p{N}]/u);
  return match ? match[0].toUpperCase() : "?";
}
