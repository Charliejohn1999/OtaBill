import nodemailer, { type Transporter } from "nodemailer";
import { config } from "../config.js";

export type MailInput = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export type MailResult = { ok: true } | { ok: false; error: string; notConfigured?: boolean };

let _transporter: Transporter | null = null;

export function isMailerConfigured() {
  return Boolean(config.smtp.host);
}

function getTransporter(): Transporter {
  if (!_transporter) {
    _transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    });
  }
  return _transporter;
}

export async function sendMail(input: MailInput, log?: { info: Function; error: Function }): Promise<MailResult> {
  if (!isMailerConfigured()) {
    // Mode dev : pas de SMTP — on trace le contenu pour pouvoir tester les flux
    log?.info({ to: input.to, subject: input.subject, text: input.text }, "SMTP non configuré — email non envoyé (dev)");
    return { ok: false, error: "Envoi d'emails non configuré (SMTP_HOST manquant).", notConfigured: true };
  }
  try {
    await getTransporter().sendMail({
      from: config.smtp.from,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
    return { ok: true };
  } catch (error: any) {
    log?.error({ err: error, to: input.to, subject: input.subject }, "Échec d'envoi d'email");
    return { ok: false, error: error?.message || "Échec d'envoi de l'email." };
  }
}

/* ═══════════════════════════════════════════════════
   Templates — français, sentence case, pas d'emoji
   ═══════════════════════════════════════════════════ */

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function layout(title: string, bodyHtml: string) {
  return `<!doctype html>
<html lang="fr"><body style="margin:0;padding:0;background:#f5f7fa;font-family:Helvetica,Arial,sans-serif;color:#1f2937;">
  <div style="max-width:560px;margin:0 auto;padding:32px 20px;">
    <div style="font-size:18px;font-weight:700;letter-spacing:-.02em;color:#15233f;margin-bottom:18px;">OtaBill</div>
    <div style="background:#ffffff;border:1px solid #e5e9f0;border-radius:12px;padding:28px;">
      <h1 style="margin:0 0 14px;font-size:17px;color:#15233f;">${escapeHtml(title)}</h1>
      ${bodyHtml}
    </div>
    <div style="font-size:11px;color:#9aa3b2;margin-top:16px;">Email envoyé par OtaBill — devis et factures pour indépendants.</div>
  </div>
</body></html>`;
}

function button(label: string, url: string) {
  return `<p style="margin:22px 0;"><a href="${url}" style="display:inline-block;background:#15233f;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:11px 22px;border-radius:10px;">${escapeHtml(label)}</a></p>
  <p style="font-size:12px;color:#6b7280;">Si le bouton ne fonctionne pas, copiez ce lien : <br><a href="${url}" style="color:#2563eb;word-break:break-all;">${url}</a></p>`;
}

export function verificationEmail(link: string): Omit<MailInput, "to"> {
  return {
    subject: "Vérifiez votre adresse email",
    text: `Bienvenue sur OtaBill.\n\nPour vérifier votre adresse email, ouvrez ce lien :\n${link}\n\nCe lien expire dans 48 heures.`,
    html: layout("Vérifiez votre adresse email", `
      <p style="font-size:14px;line-height:1.6;">Bienvenue sur OtaBill. Confirmez votre adresse email pour sécuriser votre compte.</p>
      ${button("Vérifier mon email", link)}
      <p style="font-size:12px;color:#6b7280;">Ce lien expire dans 48 heures. Si vous n'êtes pas à l'origine de cette inscription, ignorez cet email.</p>`),
  };
}

export function resetPasswordEmail(link: string): Omit<MailInput, "to"> {
  return {
    subject: "Réinitialisez votre mot de passe",
    text: `Vous avez demandé la réinitialisation de votre mot de passe OtaBill.\n\nOuvrez ce lien pour choisir un nouveau mot de passe :\n${link}\n\nCe lien expire dans 1 heure. Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.`,
    html: layout("Réinitialisez votre mot de passe", `
      <p style="font-size:14px;line-height:1.6;">Vous avez demandé la réinitialisation de votre mot de passe OtaBill.</p>
      ${button("Choisir un nouveau mot de passe", link)}
      <p style="font-size:12px;color:#6b7280;">Ce lien expire dans 1 heure. Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.</p>`),
  };
}

type DocumentEmailInput = {
  kind: "devis" | "facture";
  number: string;
  amountLabel: string;
  senderName: string;
  clientName: string;
  link: string;
  message?: string | null;
  dueLabel?: string | null;
};

export function documentEmail(input: DocumentEmailInput): Omit<MailInput, "to"> {
  const docLabel = input.kind === "devis" ? "le devis" : "la facture";
  const subject = input.kind === "devis"
    ? `Devis ${input.number} — ${input.senderName}`
    : `Facture ${input.number} — ${input.senderName}`;
  const custom = (input.message || "").trim();
  const dueText = input.dueLabel ? `\nÉchéance : ${input.dueLabel}` : "";
  return {
    subject,
    text: `Bonjour ${input.clientName},\n\n${custom ? custom + "\n\n" : ""}Vous trouverez ${docLabel} ${input.number} d'un montant de ${input.amountLabel} à cette adresse :\n${input.link}${dueText}\n\nCordialement,\n${input.senderName}`,
    html: layout(subject, `
      <p style="font-size:14px;line-height:1.6;">Bonjour ${escapeHtml(input.clientName)},</p>
      ${custom ? `<p style="font-size:14px;line-height:1.6;">${escapeHtml(custom)}</p>` : ""}
      <p style="font-size:14px;line-height:1.6;">Vous trouverez ${docLabel} <strong>${escapeHtml(input.number)}</strong> d'un montant de <strong>${escapeHtml(input.amountLabel)}</strong> en suivant ce lien.</p>
      ${input.dueLabel ? `<p style="font-size:13px;color:#6b7280;">Échéance : ${escapeHtml(input.dueLabel)}</p>` : ""}
      ${button(input.kind === "devis" ? "Consulter le devis" : "Consulter la facture", input.link)}
      <p style="font-size:14px;line-height:1.6;">Cordialement,<br>${escapeHtml(input.senderName)}</p>`),
  };
}

type ReminderEmailInput = {
  number: string;
  amountLabel: string;
  senderName: string;
  clientName: string;
  link: string;
  dueLabel?: string | null;
};

export function reminderEmail(input: ReminderEmailInput): Omit<MailInput, "to"> {
  const subject = `Relance facture ${input.number} — ${input.senderName}`;
  const dueText = input.dueLabel ? `\nDate d'échéance : ${input.dueLabel}` : "";
  return {
    subject,
    text: `Bonjour ${input.clientName},\n\nSauf erreur de ma part, la facture ${input.number} d'un montant de ${input.amountLabel} reste en attente de règlement.${dueText}\n\nVous pouvez la consulter ici :\n${input.link}\n\nPouvez-vous me confirmer que le paiement est en cours ?\n\nMerci beaucoup,\n${input.senderName}`,
    html: layout(subject, `
      <p style="font-size:14px;line-height:1.6;">Bonjour ${escapeHtml(input.clientName)},</p>
      <p style="font-size:14px;line-height:1.6;">Sauf erreur de ma part, la facture <strong>${escapeHtml(input.number)}</strong> d'un montant de <strong>${escapeHtml(input.amountLabel)}</strong> reste en attente de règlement.</p>
      ${input.dueLabel ? `<p style="font-size:13px;color:#6b7280;">Date d'échéance : ${escapeHtml(input.dueLabel)}</p>` : ""}
      ${button("Consulter la facture", input.link)}
      <p style="font-size:14px;line-height:1.6;">Pouvez-vous me confirmer que le paiement est en cours ?</p>
      <p style="font-size:14px;line-height:1.6;">Merci beaucoup,<br>${escapeHtml(input.senderName)}</p>`),
  };
}
