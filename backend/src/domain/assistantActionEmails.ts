import { accountCurrency } from "../countries/index.js";
import type { Mailer } from "../services/mailer.js";
import { BUSINESS_TIME_ZONE, businessDay, formatDay } from "./calendar.js";
import { textToHtml } from "./documentEmail.js";
import { isValidEmail } from "./emailIdentity.js";
import { fromCents } from "./money.js";

// Avis au titulaire du compte quand un document est émis ou envoyé depuis une
// application connectée (audit de décembre 2026, IA-01).
//
// Émettre et envoyer depuis l'aperçu MCP reposent sur l'hôte : c'est lui qui
// réserve le bouton à l'utilisateur et qui garde le ticket hors de portée de
// l'assistant. Si un hôte ne tient pas cette promesse, l'utilisateur doit
// l'apprendre tout de suite, ailleurs que dans cet hôte : dans sa boîte.
//
// L'avis ne conditionne jamais le geste : il part une fois le document émis
// ou envoyé, et un échec du fournisseur d'e-mails est seulement journalisé.

export type AssistantAction = "issue" | "send";

export type AssistantActionFacts = {
  action: AssistantAction;
  docType: "quote" | "invoice";
  number: string | null;
  amountCts: number;
  currency: string;
  clientName: string;
  // Adresse du client, déjà masquée (« c•••@domaine »).
  recipient: string | null;
  appName: string;
  at: Date;
};

// Une seule ligne, sans retour chariot : le nom de l'application est déclaré
// par elle-même et finit dans un objet d'e-mail.
function oneLine(value: string | null | undefined, max = 80): string {
  return String(value ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function momentOf(at: Date): string {
  const time = new Intl.DateTimeFormat("fr-CH", { timeZone: BUSINESS_TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false }).format(at);
  return `${formatDay(businessDay(at))} à ${time}`;
}

export function assistantActionEmail(facts: AssistantActionFacts, urls: { document: string; settings: string }) {
  const invoice = facts.docType === "invoice";
  const ref = facts.number ? ` ${facts.number}` : "";
  const what = `${invoice ? "La facture" : "Le devis"}${ref}`;
  const amount = new Intl.NumberFormat("fr-CH", { style: "currency", currency: facts.currency }).format(fromCents(facts.amountCts));
  const app = oneLine(facts.appName) || "une application connectée";
  const client = oneLine(facts.clientName, 120) || "votre client";
  const done = facts.action === "issue"
    ? `${what} (${amount}, client ${client}) vient d'être émise`
    : `${what} (${amount}) vient d'être ${invoice ? "envoyée" : "envoyé"} à ${client}${facts.recipient ? ` (${facts.recipient})` : ""}`;
  const text = [
    `${done} depuis l'application connectée « ${app} », le ${momentOf(facts.at)}.`,
    "",
    "C'est bien vous : vous n'avez rien à faire.",
    "",
    "Ce n'est pas vous : retirez tout de suite l'accès de cette application dans Réglages, section « Applications connectées », puis vérifiez le document.",
    urls.settings,
    urls.document,
  ].join("\n");
  const verb = facts.action === "issue" ? "émise" : invoice ? "envoyée" : "envoyé";
  return { subject: `${invoice ? "Facture" : "Devis"}${ref} ${verb} depuis ${app}`, text };
}

const maskEmail = (email: string | null | undefined) => {
  const [local, domain] = (email ?? "").trim().split("@");
  return local && domain ? `${local.slice(0, 1)}•••@${domain}` : null;
};

type Log = { warn: (details: Record<string, unknown>, message: string) => void };

export async function notifyAssistantAction(
  deps: { prisma: any; mailer: Mailer; frontendUrl: string; log?: Log },
  input: { userId: string; action: AssistantAction; docType: "quote" | "invoice"; docId: string; version: number; appName: string; at: Date },
): Promise<"sent" | "failed" | "skipped"> {
  const { prisma, mailer } = deps;
  try {
    const select = { id: true, number: true, amountCts: true, currency: true, client: { select: { name: true, email: true } } };
    const where = { id: input.docId, userId: input.userId };
    const doc = input.docType === "quote"
      ? await prisma.devis.findFirst({ where, select })
      : await prisma.facture.findFirst({ where, select });
    const owner = await prisma.user.findUnique({ where: { id: input.userId }, select: { email: true, defaultCurrency: true, countryCode: true } });
    if (!doc || !owner || !isValidEmail(owner.email)) return "skipped";
    const base = deps.frontendUrl.replace(/\/+$/, "");
    const mail = assistantActionEmail({
      action: input.action,
      docType: input.docType,
      number: doc.number,
      amountCts: doc.amountCts,
      currency: doc.currency || accountCurrency(owner),
      clientName: doc.client?.name ?? "",
      recipient: input.action === "send" ? maskEmail(doc.client?.email) : null,
      appName: input.appName,
      at: input.at,
    }, {
      document: `${base}/${input.docType === "quote" ? "devis" : "factures"}/${encodeURIComponent(doc.id)}`,
      settings: `${base}/reglages`,
    });
    await mailer.send({
      to: owner.email.trim(),
      subject: mail.subject,
      text: mail.text,
      html: textToHtml(mail.text),
      idempotencyKey: `assistant-${input.action}-${doc.id}-${input.version}`,
    });
    return "sent";
  } catch (error) {
    deps.log?.warn({ userId: input.userId, docId: input.docId, action: input.action, err: error instanceof Error ? error.message : "unknown" }, "Assistant action notice not sent");
    return "failed";
  }
}
