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
};

export type MailResult = { id: string | null };

export interface Mailer {
  send(mail: Mail): Promise<MailResult>;
}

export class MailerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MailerError";
  }
}

// Provider Postmark (HTTP, sans dépendance). Choisi pour la délivrabilité :
// un email de relance qui atterrit en spam casse la promesse du produit.
class PostmarkMailer implements Mailer {
  constructor(private readonly serverToken: string, private readonly from: string) {}

  async send(mail: Mail): Promise<MailResult> {
    const response = await fetch("https://api.postmarkapp.com/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Postmark-Server-Token": this.serverToken,
      },
      body: JSON.stringify({
        From: this.from,
        To: mail.to,
        Cc: mail.cc?.join(", ") || undefined,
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
      throw new MailerError(`Postmark a répondu ${response.status}${detail ? ` : ${detail}` : ""}`);
    }
    const data = (await response.json().catch(() => ({}))) as { MessageID?: string };
    return { id: data.MessageID ?? null };
  }
}

// Provider Resend (HTTP, sans dépendance). Tant que le domaine n'est pas
// vérifié dans le dashboard Resend, seul l'expéditeur onboarding@resend.dev
// est accepté et uniquement vers l'adresse du compte — passer EMAIL_FROM sur
// le domaine vérifié avant la production.
class ResendMailer implements Mailer {
  constructor(private readonly apiKey: string, private readonly from: string) {}

  async send(mail: Mail): Promise<MailResult> {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        from: this.from,
        to: [mail.to],
        cc: mail.cc,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        attachments: mail.attachments?.map((a) => ({
          filename: a.filename,
          content: a.content.toString("base64"),
        })),
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new MailerError(`Resend a répondu ${response.status}${detail ? ` : ${detail}` : ""}`);
    }
    const data = (await response.json().catch(() => ({}))) as { id?: string };
    return { id: data.id ?? null };
  }
}

// Provider de développement : journalise l'email au lieu de l'envoyer.
class ConsoleMailer implements Mailer {
  async send(mail: Mail): Promise<MailResult> {
    const attach = mail.attachments?.length
      ? `\n[mailer] Pièces jointes : ${mail.attachments.map((a) => `${a.filename} (${a.content.length} o)`).join(", ")}`
      : "";
    console.log(`[mailer] To: ${mail.to}${mail.cc?.length ? ` Cc: ${mail.cc.join(", ")}` : ""}\n[mailer] Subject: ${mail.subject}\n[mailer] ${mail.text}${attach}`);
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
    console.warn("[mailer] RESEND_API_KEY/POSTMARK_SERVER_TOKEN absents : les emails sont journalisés au lieu d'être envoyés.");
  }
  return new ConsoleMailer();
}
