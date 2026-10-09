// Lecture du flux de réponse d'Otarie IA (Server-Sent Events sur un POST).
// Chaque événement est une ligne « data: {json} » suivie d'une ligne vide.

export function parseSseBuffer(buffer) {
  const events = [];
  const parts = buffer.split("\n\n");
  const rest = parts.pop() ?? "";
  for (const part of parts) {
    const data = part.split("\n").filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trimStart()).join("\n");
    if (!data) continue;
    try {
      events.push(JSON.parse(data));
    } catch {
      // Fragment illisible : ignoré plutôt que de casser toute la réponse.
    }
  }
  return { events, rest };
}

export async function streamChat(url, body, { onEvent, signal } = {}) {
  const res = await fetch(url, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) {
    let message = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch { /* corps non JSON */ }
    const error = new Error(message);
    error.status = res.status;
    throw error;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parsed = parseSseBuffer(buffer);
    buffer = parsed.rest;
    for (const event of parsed.events) onEvent?.(event);
  }
  const tail = parseSseBuffer(buffer + "\n\n");
  for (const event of tail.events) onEvent?.(event);
}
