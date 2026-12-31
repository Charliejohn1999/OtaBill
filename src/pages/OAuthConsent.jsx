import React, { useEffect, useState } from "react";
import { Ban } from "lucide-react";
import { api } from "../utils/api";
import { AppLoader } from "../components/AppLoader";
import { BrandInlineLockup } from "../components/BrandMark";
import { consentIdentity } from "../utils/oauthIdentity";
import "../styles/connect.css";

// Écran de consentement d'une connexion d'application (MCP, docs/mcp.md).
// L'application tierce envoie l'utilisateur ici ; rien n'est accordé tant
// qu'il n'a pas cliqué sur « Autoriser ». Le serveur revalide toute la
// demande à la décision : cet écran n'est qu'un affichage.

function Toggle({ id, checked, onChange, label }) {
  return (
    <button type="button" role="switch" id={id} aria-checked={checked} aria-label={label}
      className="otb-toggle" onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

function Permission({ state, title, detail, children }) {
  return (
    <li className="otb-connect__perm" data-state={state}>
      <div className="otb-connect__perm-text">
        <b>{title}</b>
        <span>{detail}</span>
      </div>
      <span className="otb-connect__state">{children}</span>
    </li>
  );
}

function Shell({ dark, children }) {
  return (
    <div className="otb-connect" data-theme={dark ? "dark" : "light"}>
      <main className="otb-connect__sheet">
        <div className="otb-connect__logo"><BrandInlineLockup symbol={30} text={18} /></div>
        {children}
      </main>
    </div>
  );
}

export function OAuthConsent({ user, dark, search, onLeave }) {
  const [request, setRequest] = useState(null);
  const [error, setError] = useState("");
  const [allowProposals, setAllowProposals] = useState(true);
  // La création est un choix explicite : jamais cochée d'avance.
  const [allowCreation, setAllowCreation] = useState(false);
  const [allowActions, setAllowActions] = useState(false);
  const [pending, setPending] = useState("");
  const [leaving, setLeaving] = useState("");

  useEffect(() => {
    let cancelled = false;
    api.oauth.authorizeInfo(search).then((data) => {
      if (cancelled) return;
      // Demande refusée par le serveur mais client fiable : on lui rend la main.
      if (data.outcome === "redirect") { setLeaving("refused"); window.location.assign(data.redirectTo); return; }
      setRequest(data);
    }).catch((err) => {
      if (!cancelled) setError(err.message || "Impossible de lire cette demande de connexion.");
    });
    return () => { cancelled = true; };
  }, [search]);

  const decide = async (approve) => {
    setPending(approve ? "approve" : "deny");
    try {
      const scopes = request.scopes.filter((scope) => (
        scope === "otabill:propose" ? allowProposals
          : scope === "otabill:write" ? allowCreation
            : scope === "otabill:act" ? allowActions : true
      ));
      const result = await api.oauth.decide(Object.fromEntries(new URLSearchParams(search)), approve, scopes);
      if (result.outcome !== "redirect") { setRequest(result); return; }
      setLeaving(approve ? "approved" : "denied");
      window.location.assign(result.redirectTo);
    } catch (err) {
      setError(err.message || "La décision n'a pas pu être enregistrée.");
    } finally {
      setPending("");
    }
  };

  if (!request && !error && !leaving) {
    return <Shell dark={dark}><AppLoader /></Shell>;
  }

  if (leaving) {
    return (
      <Shell dark={dark}>
        <div className="otb-connect__notice">
          <h1>{leaving === "approved" ? (request ? consentIdentity(request).connected : "L'application est connectée à OtaBill") : "Connexion refusée"}</h1>
          <p>
            {leaving === "approved"
              ? "Retour vers l'application. Vous pouvez fermer cette page si rien ne se passe."
              : "Aucun accès n'a été accordé. Vous pouvez fermer cette page."}
          </p>
        </div>
      </Shell>
    );
  }

  if (error || request.outcome === "invalid") {
    return (
      <Shell dark={dark}>
        <div className="otb-connect__notice">
          <span className="otb-connect__notice-ico"><Ban size={18} strokeWidth={1.75} /></span>
          <h1>Connexion impossible</h1>
          <p>{error || request.message}</p>
          <p className="otb-connect__fine">Aucun accès n'a été accordé.</p>
          <button type="button" className="otb-connect__btn otb-connect__btn--quiet" onClick={onLeave}>Retour à OtaBill</button>
        </div>
      </Shell>
    );
  }

  // Le nom vient de l'application elle-même : c'est la destination de
  // l'accès qui fait le titre (audit de décembre 2026, IA-05).
  const identity = consentIdentity(request);
  const canPropose = request.scopes.includes("otabill:propose");
  const canCreate = request.scopes.includes("otabill:write");
  const canAct = request.scopes.includes("otabill:act");
  return (
    <Shell dark={dark}>
      <header className="otb-connect__head">
        <h1>Connecter <span className="otb-connect__who">{identity.subject}</span> à OtaBill ?</h1>
        <p className="otb-connect__lede">
          {identity.lede} <b>{user?.email}</b>.
        </p>
      </header>

      <ul className="otb-connect__perms">
        <Permission state="on" title="Lire vos clients, devis, factures et chiffres"
          detail="Sans les emails, téléphones, adresses ni IBAN de vos clients.">Inclus</Permission>
        {canPropose && (
          <Permission state={allowProposals ? "on" : "off"} title="Préparer des brouillons et des relances"
            detail="Vous recevez un lien : rien n'est créé ni envoyé sans votre validation dans OtaBill.">
            <Toggle id="oauth-allow-proposals" checked={allowProposals} onChange={setAllowProposals} label="Préparer des brouillons et des relances" />
          </Permission>
        )}
        {canCreate && (
          <Permission state={allowCreation ? "on" : "off"} title="Créer des clients et des brouillons"
            detail="L'application enregistre elle-même des fiches clients et des brouillons de devis ou de facture, que vous pouvez corriger dans l'aperçu.">
            <Toggle id="oauth-allow-creation" checked={allowCreation} onChange={setAllowCreation} label="Créer des clients et des brouillons" />
          </Permission>
        )}
        {canAct && (
          <Permission state={allowActions ? "on" : "off"} title="Émettre et envoyer depuis l'aperçu"
            detail="L'aperçu affiché par l'application gagne les boutons Émettre et Envoyer. C'est vous qui cliquez et confirmez : l'assistant n'a pas cet outil.">
            <Toggle id="oauth-allow-actions" checked={allowActions} onChange={setAllowActions} label="Émettre et envoyer depuis l'aperçu" />
          </Permission>
        )}
        <Permission state="never" title="Rien ne part sans vous"
          detail="L'assistant ne peut ni émettre, ni envoyer, ni supprimer, ni encaisser.">Jamais</Permission>
      </ul>

      <p className="otb-connect__return">
        Après votre accord, vous serez renvoyé vers{" "}
        <span className="otb-connect__mono">{request.redirectTarget}</span>
        {request.redirectLocal ? " (une application installée sur cet appareil)." : "."}{" "}
        N'autorisez que si vous venez de lancer cette connexion vous-même.
      </p>

      <div className="otb-connect__actions">
        <button type="button" className="otb-connect__btn otb-connect__btn--quiet" disabled={Boolean(pending)} onClick={() => decide(false)}>Refuser</button>
        <button type="button" className="otb-connect__btn otb-connect__btn--primary" disabled={Boolean(pending)} onClick={() => decide(true)}>
          {pending === "approve" ? "Connexion…" : "Autoriser"}
        </button>
      </div>
      <p className="otb-connect__fine">
        Accès révocable à tout moment dans Réglages, sous Applications connectées.
      </p>
    </Shell>
  );
}
