import React, { useEffect, useState } from "react";
import { Ban, Eye, FilePenLine, FilePlus2, ShieldCheck } from "lucide-react";
import { api } from "../utils/api";
import { AppLoader } from "../components/AppLoader";
import { BrandInlineLockup, BrandMark } from "../components/BrandMark";
import "../styles/connect.css";

// Écran de consentement d'une connexion d'application (MCP, docs/mcp.md).
// L'application tierce envoie l'utilisateur ici ; rien n'est accordé tant
// qu'il n'a pas cliqué sur « Autoriser ». Le serveur revalide toute la
// demande à la décision : cet écran n'est qu'un affichage.

// Exploration visuelle : ?da=feuille|graphite|document choisit la direction.
// A retirer une fois la direction retenue.
const DIRECTIONS = ["feuille", "graphite", "document"];
export const connectDirection = (search) => {
  const wanted = new URLSearchParams(search).get("da");
  return DIRECTIONS.includes(wanted) ? wanted : "feuille";
};

function Toggle({ id, checked, onChange, label }) {
  return (
    <button type="button" role="switch" id={id} aria-checked={checked} aria-label={label}
      className="otb-toggle" onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

function Permission({ index, icon: Ico, state, title, detail, children }) {
  return (
    <li className="otb-connect__perm" data-state={state}>
      <span className="otb-connect__num" aria-hidden="true">{String(index).padStart(2, "0")}</span>
      <span className="otb-connect__ico" aria-hidden="true"><Ico size={17} strokeWidth={1.75} /></span>
      <div className="otb-connect__perm-text">
        <b>{title}</b>
        <span>{detail}</span>
      </div>
      <span className="otb-connect__state">{children}</span>
    </li>
  );
}

function Shell({ dark, da, clientName, children }) {
  return (
    <div className="otb-connect" data-da={da} data-theme={dark ? "dark" : "light"}>
      <aside className="otb-connect__brand" aria-hidden="true">
        <div className="otb-connect__tiles" />
        <BrandInlineLockup symbol={34} text={20} />
        <div className="otb-connect__brand-body">
          <div className="otb-connect__pair">
            <BrandMark size={52} />
            <i /><i /><i />
            <span>{(clientName || "?").slice(0, 1).toUpperCase()}</span>
          </div>
          <p className="otb-connect__brand-title">
            Votre assistant lit vos chiffres.<br /><em>Vous gardez la main.</em>
          </p>
          <p className="otb-connect__brand-copy">
            Rien n'est émis, envoyé ni encaissé sans vous. L'accès se coupe en un clic dans Réglages.
          </p>
        </div>
        <small>Fait en Suisse</small>
      </aside>
      <main className="otb-connect__main">
        <div className="otb-connect__sheet">{children}</div>
      </main>
    </div>
  );
}

export function OAuthConsent({ user, dark, search, onLeave }) {
  const da = connectDirection(search);
  const [request, setRequest] = useState(null);
  const [error, setError] = useState("");
  const [allowProposals, setAllowProposals] = useState(true);
  // La création est un choix explicite : jamais cochée d'avance.
  const [allowCreation, setAllowCreation] = useState(false);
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
        scope === "otabill:propose" ? allowProposals : scope === "otabill:write" ? allowCreation : true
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

  const clientName = request?.client?.name;

  if (!request && !error && !leaving) {
    return <Shell dark={dark} da={da}><AppLoader /></Shell>;
  }

  if (leaving) {
    const name = clientName || "l'application";
    return (
      <Shell dark={dark} da={da} clientName={clientName}>
        <div className="otb-connect__logo"><BrandInlineLockup symbol={30} text={18} /></div>
        <div className="otb-connect__notice">
          <h1>{leaving === "approved" ? `${name} est connecté à OtaBill` : "Connexion refusée"}</h1>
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
      <Shell dark={dark} da={da}>
        <div className="otb-connect__logo"><BrandInlineLockup symbol={30} text={18} /></div>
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

  const name = clientName;
  const canPropose = request.scopes.includes("otabill:propose");
  const canCreate = request.scopes.includes("otabill:write");
  let index = 0;
  return (
    <Shell dark={dark} da={da} clientName={name}>
      <header className="otb-connect__head">
        <div className="otb-connect__logo"><BrandInlineLockup symbol={30} text={18} /></div>
        <p className="otb-connect__kicker">Autorisation d'accès</p>
        <h1>Connecter {name} à OtaBill ?</h1>
        <p className="otb-connect__lede">
          Cette application demande l'accès au compte <b>{user?.email}</b>.
        </p>
      </header>

      <dl className="otb-connect__meta">
        <div><dt>Application</dt><dd>{name}</dd></div>
        <div><dt>Compte</dt><dd>{user?.email}</dd></div>
        <div><dt>Retour vers</dt><dd className="otb-connect__mono">{request.redirectTarget}</dd></div>
      </dl>

      <ul className="otb-connect__perms">
        <Permission index={++index} icon={Eye} state="on" title="Lire vos clients, devis, factures et chiffres"
          detail="Sans les emails, téléphones, adresses ni IBAN de vos clients.">Inclus</Permission>
        {canPropose && (
          <Permission index={++index} icon={FilePenLine} state={allowProposals ? "on" : "off"} title="Préparer des brouillons et des relances"
            detail="Vous recevez un lien : rien n'est créé ni envoyé sans votre validation dans OtaBill.">
            <Toggle id="oauth-allow-proposals" checked={allowProposals} onChange={setAllowProposals} label="Préparer des brouillons et des relances" />
          </Permission>
        )}
        {canCreate && (
          <Permission index={++index} icon={FilePlus2} state={allowCreation ? "on" : "off"} title="Créer des clients et des brouillons"
            detail="L'application enregistre elle-même des fiches clients et des brouillons de devis ou de facture. Vous les relisez, les émettez et les envoyez vous-même.">
            <Toggle id="oauth-allow-creation" checked={allowCreation} onChange={setAllowCreation} label="Créer des clients et des brouillons" />
          </Permission>
        )}
        <Permission index={++index} icon={ShieldCheck} state="never" title="Jamais d'émission ni d'envoi à votre place"
          detail="Impossible d'émettre, d'envoyer, de modifier, de supprimer ou d'encaisser.">Jamais</Permission>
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
