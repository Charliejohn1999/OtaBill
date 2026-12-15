import { config } from "../config.js";

export type MailAttachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
};

export type Mail = {
  to: string;
  cc?: string[];
  subject: string;
  text: string;
  html?: string;
  attachments?: MailAttachment[];
  // En-tête From complet (« Nom <adresse> »). Absent → identité système par
  // défaut (config.emailFrom). Les emails commerciaux le fournissent.
  from?: string;
  // Adresse de réponse (Reply-To). Absente → pas d'en-tête Reply-To.
  replyTo?: string | null;
  idempotencyKey?: string;
};

export type MailResult = { id: string | null };

export interface Mailer {
  readonly provider?: string;
  send(mail: Mail): Promise<MailResult>;
}

// Motif d'un envoi en échec, tel qu'il est montré à l'utilisateur (audit de
// décembre 2026, MAIL-04). Le message brut du fournisseur (« Resend a répondu
// 403 : {"statusCode":403,…} ») reste dans `MailerError.message`, pour le
// support ; l'écran n'affiche que ces phrases, stables et en français.
export type MailFailureCode =
  | "recipient_rejected"
  | "configuration"
  | "rate_limited"
  | "provider_unavailable"
  | "provider_rejected"
  | "unconfirmed";

export const MAIL_FAILURE_MESSAGES: Record<MailFailureCode, string> = {
  recipient_rejected: "L'e-mail n'est pas parti : l'adresse du destinataire a été refusée. Vérifie-la, puis renvoie.",
  configuration: "L'e-mail n'est pas parti : le service d'envoi a refusé l'expéditeur d'OtaBill. Ce n'est pas une erreur de ta part : contacte le support.",
  rate_limited: "L'e-mail n'est pas parti : la limite d'envoi est atteinte pour le moment. Réessaie un peu plus tard.",
  provider_unavailable: "L'e-mail n'est pas parti : le service d'envoi est momentanément indisponible. Réessaie dans quelques minutes.",
  provider_rejected: "L'e-mail n'est pas parti : le service d'envoi a refusé le message. Réessaie ; si cela se reproduit, contacte le support.",
  unconfirmed: "L'envoi n'a pas pu être confirmé : le service d'envoi n'a pas répondu à temps. L'e-mail est peut-être parti : vérifie l'historique du document avant de renvoyer.",
};

export class MailerError extends Error {
  readonly code: MailFailureCode;
  // `message` : détail technique, jamais montré tel quel à l'utilisateur.
  constructor(message: string, public readonly outcome: "failed" | "unknown" = "failed", code?: MailFailureCode) {
    super(message);
    this.name = "MailerError";
    this.code = code ?? (outcome === "unknown" ? "unconfirmed" : "provider_rejected");
  }

  get userMessage(): string {
    return MAIL_FAILURE_MESSAGES[this.code];
  }
}

// Phrase à montrer pour une erreur d'envoi quelconque.
export function mailFailureMessage(error: unknown): string {
  return error instanceof MailerError ? error.userMessage : MAIL_FAILURE_MESSAGES.unconfirmed;
}

// Classe la réponse d'erreur d'un fournisseur. Le statut HTTP fait foi ; le
// corps ne sert qu'à distinguer un destinataire refusé d'un autre refus
// (Resend : docs/api-reference/errors ; Postmark : ErrorCode 300/406).
export function classifyProviderFailure(provider: "resend" | "postmark", status: number, body: string): MailFailureCode {
  if (status === 429) return "rate_limited";
  if (status >= 500) return "provider_unavailable";
  let parsed: any = null;
  try { parsed = JSON.parse(body); } catch { /* corps non JSON : statut seul */ }
  const text = String(parsed?.message ?? parsed?.Message ?? body ?? "").toLowerCase();
  if (provider === "postmark") {
    const code = Number(parsed?.ErrorCode);
    if (code === 406) return "recipient_rejected";
    if (status === 401 || code === 10 || code === 400 || code === 401 || code === 412 || code === 1480) return "configuration";
    if (code === 300 && /recipient|'to'|address/.test(text) && !/'from'|sender/.test(text)) return "recipient_rejected";
    return "provider_rejected";
  }
  // Resend : 401/403 = clé ou domaine d'expédition (non vérifié, mode essai).
  if (status === 401 || status === 403) return "configuration";
  if (/api key/.test(text)) return "configuration";
  if (/`to`|\bto\b field|recipient/.test(text) && !/`from`/.test(text)) return "recipient_rejected";
  return "provider_rejected";
}

async function providerFetch(url: string, init: RequestInit, allowHttpRetry = false): Promise<Response> {
  // Un retry HTTP n'est sûr que si le provider sait lui-même dédupliquer la
  // requête. Resend le garantit quand Idempotency-Key est présent. Postmark et
  // les emails système sans clé restent à une seule tentative.
  const maxAttempts = allowHttpRetry
    ? Math.max(1, Math.min(3, config.emailProviderMaxAttempts))
    : 1;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.emailProviderTimeoutMs);
    try {
      const response = await fetch(url, { ...init, signal: controller.signal });
      if ((response.status === 429 || response.status >= 500) && attempt < maxAttempts) {
        // Libère explicitement la connexion avant le retry. Sans cela, les
        // sockets du pool HTTP peuvent rester occupées sous charge.
        await response.body?.cancel().catch(() => undefined);
        continue;
      }
      return response;
    } catch (error) {
      // Après un timeout/incident réseau, le provider peut avoir accepté le
      // message : aucun retry automatique, état UNKNOWN côté outbox.
      throw new MailerError(
        (error as Error).name === "AbortError"
          ? `Délai provider dépassé (${config.emailProviderTimeoutMs} ms).`
          : "Réponse du provider email inconnue après une erreur réseau.",
        "unknown",
      );
    } finally {
      clearTimeout(timer);
    }
  }
  throw new MailerError("Le provider email n'a pas répondu.", "unknown");
}

// Provider Postmark (HTTP, sans dépendance). Choisi pour la délivrabilité :
// un email de relance qui atterrit en spam casse la promesse du produit.
export class PostmarkMailer implements Mailer {
  readonly provider = "postmark";
  constructor(private readonly serverToken: string, private readonly from: string) {}

  async send(mail: Mail): Promise<MailResult> {
    const response = await providerFetch("https://api.postmarkapp.com/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Postmark-Server-Token": this.serverToken,
      },
      body: JSON.stringify({
        From: mail.from || this.from,
        To: mail.to,
        Cc: mail.cc?.join(", ") || undefined,
        ReplyTo: mail.replyTo || undefined,
        Subject: mail.subject,
        TextBody: mail.text,
        HtmlBody: mail.html,
        MessageStream: "outbound",
        Attachments: mail.attachments?.map((a) => ({
          Name: a.filename,
          Content: a.content.toString("base64"),
          ContentType: a.contentType ?? "application/octet-stream",
        })),
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new MailerError(
        `Postmark a répondu ${response.status}${detail ? ` : ${detail}` : ""}`,
        "failed",
        classifyProviderFailure("postmark", response.status, detail),
      );
    }
    const data = (await response.json().catch(() => ({}))) as { MessageID?: string };
    return { id: data.MessageID ?? null };
  }
}

// Provider Resend (HTTP, sans dépendance). Tant que le domaine n'est pas
// vérifié dans le dashboard Resend, seul l'expéditeur onboarding@resend.dev
// est accepté et uniquement vers l'adresse du compte — passer EMAIL_FROM sur
// le domaine vérifié avant la production.
export class ResendMailer implements Mailer {
  readonly provider = "resend";
  constructor(private readonly apiKey: string, private readonly from: string) {}

  async send(mail: Mail): Promise<MailResult> {
    const response = await providerFetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
        ...(mail.idempotencyKey ? { "Idempotency-Key": mail.idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from: mail.from || this.from,
        to: [mail.to],
        cc: mail.cc,
        reply_to: mail.replyTo || undefined,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        attachments: mail.attachments?.map((a) => ({
          filename: a.filename,
          content: a.content.toString("base64"),
        })),
      }),
    }, Boolean(mail.idempotencyKey));

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new MailerError(
        `Resend a répondu ${response.status}${detail ? ` : ${detail}` : ""}`,
        "failed",
        classifyProviderFailure("resend", response.status, detail),
      );
    }
    const data = (await response.json().catch(() => ({}))) as { id?: string };
    return { id: data.id ?? null };
  }
}

// Provider de développement : journalise l'email au lieu de l'envoyer.
class ConsoleMailer implements Mailer {
  readonly provider = "console";
  async send(mail: Mail): Promise<MailResult> {
    // Jamais de destinataire, sujet, corps, token ou contenu de pièce jointe
    // dans les logs, même en développement.
    console.info("[mailer] Email de développement intercepté", {
      attachmentCount: mail.attachments?.length ?? 0,
      hasHtml: Boolean(mail.html),
    });
    return { id: null };
  }
}

export function createMailer(): Mailer {
  if (config.resendApiKey) {
    return new ResendMailer(config.resendApiKey, config.emailFrom);
  }
  if (config.postmarkServerToken) {
    return new PostmarkMailer(config.postmarkServerToken, config.emailFrom);
  }
  if (config.nodeEnv === "production") {
    throw new Error("Aucun provider email configuré en production.");
  }
  return new ConsoleMailer();
}
