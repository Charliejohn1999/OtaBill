import type { PrismaClient } from "@prisma/client";
import { config } from "../config.js";
import { documentEmail, reminderEmail, isMailerConfigured, sendMail } from "./mailer.js";
import { ensureShareToken, shareUrl } from "../utils/tokens.js";

const EUR_FMT = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

export function formatAmount(amount: unknown) {
  return EUR_FMT.format(Number(amount) || 0);
}

export function senderName(user: { company?: string | null; name?: string | null }) {
  return user.company || user.name || "Votre prestataire";
}

export function dueLabel(facture: { dueDate?: Date | null; due?: string | null }) {
  if (facture.dueDate) return facture.dueDate.toLocaleDateString("fr-FR");
  return facture.due || null;
}

type SendDocInput = {
  prisma: PrismaClient;
  kind: "devis" | "facture";
  doc: { id: string; number: string; amount: unknown; shareToken: string | null; status: string; due?: string | null; dueDate?: Date | null };
  client: { name: string; email: string | null };
  user: { id: string; company: string | null; name: string };
  message?: string | null;
  log?: any;
};

export type SendDocResult = { ok: true; link: string } | { ok: false; error: string; notConfigured?: boolean };

export async function sendDocumentByEmail({ prisma, kind, doc, client, user, message, log }: SendDocInput): Promise<SendDocResult> {
  if (!client.email) return { ok: false, error: "Ce client n'a pas d'adresse email." };
  if (!isMailerConfigured()) return { ok: false, error: "Envoi d'emails non configuré sur ce serveur.", notConfigured: true };

  const delegate = kind === "devis" ? prisma.devis : prisma.facture;
  const token = await ensureShareToken(delegate as any, doc);
  const link = shareUrl(config.appBaseUrl, token);

  const mail = documentEmail({
    kind,
    number: doc.number,
    amountLabel: formatAmount(doc.amount),
    senderName: senderName(user),
    clientName: client.name,
    link,
    message,
    dueLabel: kind === "facture" ? dueLabel(doc) : null,
  });
  const result = await sendMail({ to: client.email, ...mail }, log);

  await prisma.emailLog.create({
    data: {
      userId: user.id,
      kind: kind === "devis" ? "send_devis" : "send_facture",
      to: client.email,
      subject: mail.subject,
      devisId: kind === "devis" ? doc.id : null,
      factureId: kind === "facture" ? doc.id : null,
      status: result.ok ? "sent" : "failed",
      error: result.ok ? null : result.error,
    },
  }).catch(() => {});

  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true, link };
}

type ReminderInput = {
  prisma: PrismaClient;
  facture: { id: string; number: string; amount: unknown; shareToken: string | null; due?: string | null; dueDate?: Date | null };
  client: { name: string; email: string | null };
  user: { id: string; company: string | null; name: string };
  kind: "relance" | "relance_auto";
  log?: any;
};

export async function sendFactureReminder({ prisma, facture, client, user, kind, log }: ReminderInput): Promise<SendDocResult> {
  if (!client.email) return { ok: false, error: "Ce client n'a pas d'adresse email." };
  if (!isMailerConfigured()) return { ok: false, error: "Envoi d'emails non configuré sur ce serveur.", notConfigured: true };

  const token = await ensureShareToken(prisma.facture as any, facture);
  const link = shareUrl(config.appBaseUrl, token);

  const mail = reminderEmail({
    number: facture.number,
    amountLabel: formatAmount(facture.amount),
    senderName: senderName(user),
    clientName: client.name,
    link,
    dueLabel: dueLabel(facture),
  });
  const result = await sendMail({ to: client.email, ...mail }, log);

  await prisma.emailLog.create({
    data: {
      userId: user.id,
      kind,
      to: client.email,
      subject: mail.subject,
      factureId: facture.id,
      status: result.ok ? "sent" : "failed",
      error: result.ok ? null : result.error,
    },
  }).catch(() => {});

  if (!result.ok) return { ok: false, error: result.error };

  await prisma.facture.update({
    where: { id: facture.id },
    data: { lastReminderAt: new Date(), reminderCount: { increment: 1 } },
  });

  return { ok: true, link };
}
