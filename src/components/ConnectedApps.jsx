import React, { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { api } from "../utils/api";
import { grantIdentity } from "../utils/oauthIdentity";
import "../styles/connect.css";

// Réglages : adresse de connexion MCP et applications autorisées (docs/mcp.md).
// La section n'apparaît que si la connexion d'applications est activée sur
// le serveur (sinon l'API répond 404).

const dateFormat = new Intl.DateTimeFormat("fr-CH", { day: "numeric", month: "short", year: "numeric" });
const day = (value) => (value ? dateFormat.format(new Date(value)) : null);

const accessLabel = (scopes) => (
  (scopes.includes("otabill:write")
    ? "Lecture et création de brouillons"
    : scopes.includes("otabill:propose") ? "Lecture et propositions" : "Lecture seule")
  + (scopes.includes("otabill:act") ? ", émission et envoi depuis l'aperçu" : "")
);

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
    <section className="otb-capps">
      <h3>Applications connectées</h3>
      <p className="otb-capps__intro">
        Branchez Claude, ChatGPT, Codex ou tout assistant compatible MCP. Il lit vos chiffres et prépare des brouillons ; rien n'est émis ni envoyé sans vous.
      </p>
      <div className="otb-capps__address">
        <span className="otb-capps__label">Adresse du serveur</span>
        <div className="otb-capps__field">
          <code>{serverUrl}</code>
          <button type="button" onClick={copy}>
          {copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copiée" : "Copier"}
          </button>
        </div>
        <p className="otb-capps__help">
          Ajoutez-la comme connecteur personnalisé dans votre assistant, puis autorisez l'accès sur l'écran OtaBill qui s'ouvre.
        </p>
      </div>

      {grants.length === 0 ? (
        <p className="otb-capps__empty">Aucune application connectée pour l'instant.</p>
      ) : (
        <ul className="otb-capps__list">
          {grants.map((grant) => (
            <li key={grant.id} className="otb-capps__row">
              <b className="otb-capps__name">
                {grantIdentity(grant).title}
                {grantIdentity(grant).detail && <span className="otb-capps__target">{grantIdentity(grant).detail}</span>}
              </b>
              <span className="otb-capps__meta">
                <span>{accessLabel(grant.scopes)}</span>
                <span>connectée le {day(grant.createdAt)}</span>
                <span>{grant.lastUsedAt ? `utilisée le ${day(grant.lastUsedAt)}` : "jamais utilisée"}</span>
                {grant.expiresAt && <span>à relier le {day(grant.expiresAt)}</span>}
              </span>
              <button type="button" className="otb-capps__revoke" onClick={() => revoke(grant)} disabled={revoking === grant.id}>
                Déconnecter
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
