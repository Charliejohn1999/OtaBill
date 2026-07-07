import { config } from "../config.js";

export type Mail = {
  to: string;
  subject: string;
  text: string;
};

export interface Mailer {
  send(mail: Mail): Promise<void>;
}

export class MailerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MailerError";
  }
}

// Provider Postmark (HTTP, sans dépendance). Choisi pour la délivrabilité :
// un email de réinitialisation ou de relance qui atterrit en spam casse la
// promesse du produit.
class PostmarkMailer implements Mailer {
  constructor(private readonly serverToken: string, private readonly from: string) {}

  async send(mail: Mail) {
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
        Subject: mail.subject,
        TextBody: mail.text,
        MessageStream: "outbound",
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new MailerError(`Postmark a répondu ${response.status}${detail ? ` : ${detail}` : ""}`);
    }
  }
}

// Provider de développement : journalise l'email au lieu de l'envoyer. Permet
// de tester le flux complet (le lien de réinitialisation apparaît dans les
// logs) sans compte Postmark.
class ConsoleMailer implements Mailer {
  async send(mail: Mail) {
    console.log(`[mailer] To: ${mail.to}\n[mailer] Subject: ${mail.subject}\n[mailer] ${mail.text}`);
  }
}

export function createMailer(): Mailer {
  if (config.postmarkServerToken) {
    return new PostmarkMailer(config.postmarkServerToken, config.emailFrom);
  }
  if (config.nodeEnv === "production") {
    console.warn("[mailer] POSTMARK_SERVER_TOKEN absent : les emails sont journalisés au lieu d'être envoyés.");
  }
  return new ConsoleMailer();
}
