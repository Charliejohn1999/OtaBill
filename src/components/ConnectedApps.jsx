import React, { useEffect, useState } from "react";
import { Check, Copy, Plug, Unplug } from "lucide-react";
import { api } from "../utils/api";
import { Card } from "./primitives";

// Réglages : adresse de connexion MCP et applications autorisées (docs/mcp.md).
// La section n'apparaît que si la connexion d'applications est activée sur
// le serveur (sinon l'API répond 404).

const dateFormat = new Intl.DateTimeFormat("fr-CH", { day: "numeric", month: "short", year: "numeric" });
const day = (value) => (value ? dateFormat.format(new Date(value)) : null);

export function ConnectedApps({ toast }) {
  const [grants, setGrants] = useState(null);
  const [copied, setCopied] = useState(false);
  const [revoking, setRevoking] = useState("");
  const serverUrl = `${window.location.origin}/mcp`;

  useEffect(() => {
    let cancelled = false;
    api.oauth.listGrants().then((items) => { if (!cancelled) setGrants(items); }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  if (!grants) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(serverUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast?.("Erreur : copie impossible, sélectionnez l'adresse à la main.");
    }
  };

  const revoke = async (grant) => {
    setRevoking(grant.id);
    try {
      await api.oauth.revokeGrant(grant.id);
      setGrants((current) => current.filter((item) => item.id !== grant.id));
      toast?.(`${grant.clientName} déconnecté`);
    } catch (err) {
      toast?.(`Erreur : ${err.message || "déconnexion impossible"}`);
    } finally {
      setRevoking("");
    }
  };

  return (
    <Card>
      <div className="flex items-start gap-3">
        <div className="grid place-items-center w-10 h-10 rounded-xl shrink-0" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
          <Plug size={18} />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold" style={{ color: "var(--text-strong)" }}>Applications connectées</h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-subtle)" }}>
            Connectez OtaBill à Claude, ChatGPT, Codex ou tout assistant compatible MCP. Il lit vos chiffres, fait le bilan du compte et prépare des brouillons ; rien n'est émis ni envoyé sans vous.
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl px-3 py-2.5" style={{ background: "var(--surface2)" }}>
        <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Adresse du serveur</span>
        <code className="flex-1 min-w-0 truncate text-sm font-mono" style={{ color: "var(--text-strong)" }}>{serverUrl}</code>
        <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium"
          style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
          {copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copiée" : "Copier"}
        </button>
      </div>
      <p className="text-[11px] mt-2" style={{ color: "var(--text-subtle)" }}>
        Dans votre assistant, ajoutez un connecteur (ou serveur MCP) personnalisé avec cette adresse, puis autorisez l'accès sur l'écran OtaBill qui s'ouvre.
      </p>

      <div className="mt-4 flex flex-col gap-2">
        {grants.length === 0 && (
          <div className="rounded-xl px-3 py-3 text-sm" style={{ border: "1px dashed var(--border)", color: "var(--text-muted)" }}>
            Aucune application connectée pour l'instant. Copiez l'adresse ci-dessus pour brancher votre premier assistant.
          </div>
        )}
        {grants.map((grant) => (
          <div key={grant.id} className="flex flex-wrap items-center gap-3 rounded-xl px-3 py-2.5" style={{ border: "1px solid var(--border)" }}>
            <div className="flex-1 min-w-[180px]">
              <div className="text-sm font-medium" style={{ color: "var(--text-strong)" }}>{grant.clientName}</div>
              <div className="text-[11px]" style={{ color: "var(--text-subtle)" }}>
                {grant.scopes.includes("otabill:write")
                  ? "Lecture et création de brouillons"
                  : grant.scopes.includes("otabill:propose") ? "Lecture et propositions" : "Lecture seule"}
                {grant.scopes.includes("otabill:act") ? ", émission et envoi depuis l'aperçu" : ""}
                {" · "}connectée le {day(grant.createdAt)}
                {" · "}{grant.lastUsedAt ? `utilisée le ${day(grant.lastUsedAt)}` : "jamais utilisée"}
              </div>
            </div>
            <button type="button" onClick={() => revoke(grant)} disabled={revoking === grant.id}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium"
              style={{ background: "var(--danger-subtle)", color: "var(--danger)", opacity: revoking === grant.id ? 0.5 : 1 }}>
              <Unplug size={14} />Déconnecter
            </button>
          </div>
        ))}
      </div>
    </Card>
  );
}
