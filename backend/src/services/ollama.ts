import { config } from "../config.js";

type OllamaMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type OllamaChatResponse = {
  message?: { content?: string };
  response?: string;
  error?: string;
};

export class OllamaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OllamaError";
  }
}

export async function chatWithOllama(messages: OllamaMessage[]) {
  const baseUrl = config.ollamaBaseUrl.replace(/\/$/, "");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.aiTimeoutMs);

  try {
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.ollamaModel,
        stream: false,
        format: "json",
        messages,
        options: {
          temperature: 0.2,
          num_predict: config.aiMaxOutputTokens,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new OllamaError(`Ollama a répondu ${response.status}${detail ? ` : ${detail}` : ""}`);
    }

    const payload = (await response.json()) as OllamaChatResponse;
    if (payload.error) throw new OllamaError(payload.error);

    const content = payload.message?.content || payload.response || "";
    if (!content.trim()) throw new OllamaError("Ollama a renvoyé une réponse vide.");
    if (Buffer.byteLength(content, "utf8") > 128_000) {
      throw new OllamaError("Ollama a renvoyé une réponse trop volumineuse.");
    }

    return content;
  } catch (error) {
    if (error instanceof OllamaError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new OllamaError("Ollama met trop longtemps à répondre. Réessayez avec une demande plus courte.");
    }
    const message = error instanceof Error ? error.message : "Erreur inconnue";
    throw new OllamaError(`Impossible de joindre Ollama : ${message}`);
  } finally {
    clearTimeout(timeout);
  }
}
