import React, { useEffect, useState } from "react";
import { ArrowLeftRight, Ban, Eye, FilePenLine, FilePlus2, Send, ShieldCheck } from "lucide-react";
import { api } from "../utils/api";
import { AppLoader } from "../components/AppLoader";
import { BrandMark } from "../components/BrandMark";
import { Btn, Card, Switch } from "../components/primitives";

// Écran de consentement d'une connexion d'application (MCP, docs/mcp.md).
// L'application tierce envoie l'utilisateur ici ; rien n'est accordé tant
// qu'il n'a pas cliqué sur « Autoriser ». Le serveur revalide toute la
// demande à la décision : cet écran n'est qu'un affichage.

function Row({ icon: Ico, tone = "accent", title, detail, children }) {
  const tones = {
    accent: { background: "var(--accent-soft)", color: "var(--accent-text)" },
    muted: { background: "var(--surface2)", color: "var(--text-muted)" },
  };
  return (
    <div className="flex items-start gap-3 rounded-xl px-3 py-3" style={{ background: "var(--surface2)" }}>
      <span className="grid place-items-center w-9 h-9 rounded-xl shrink-0" style={tones[tone]}><Ico size={17} /></span>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium" style={{ color: "var(--text-strong)" }}>{title}</div>
        <div className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{detail}</div>
      </div>
      {children}
    </div>
  );
}

function Shell({ dark, children }) {
  return (
    <div data-theme={dark ? "dark" : "light"} className="min-h-screen grid place-items-center px-4 py-10"
      style={{ background: "var(--bg-app)", fontFamily: "var(--font)" }}>
      <main className="w-full" style={{ maxWidth: 460 }}>{children}</main>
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
    const name = request?.client?.name || "l'application";
    return (
      <Shell dark={dark}>
        <Card className="text-center" style={{ padding: 28 }}>
          <BrandMark size={44} style={{ margin: "0 auto" }} />
          <h1 className="text-lg font-semibold mt-4" style={{ color: "var(--text-strong)" }}>
            {leaving === "approved" ? `${name} est connecté à OtaBill` : "Connexion refusée"}
          </h1>
          <p className="text-sm mt-2" style={{ color: "var(--text-muted)" }}>
            {leaving === "approved"
              ? "Retour vers l'application. Tu peux fermer cette page si rien ne se passe."
              : "Aucun accès n'a été accordé. Tu peux fermer cette page."}
          </p>
        </Card>
      </Shell>
    );
  }

  if (error || request.outcome === "invalid") {
    return (
      <Shell dark={dark}>
        <Card className="text-center" style={{ padding: 28 }}>
          <span className="grid place-items-center w-11 h-11 rounded-xl mx-auto" style={{ background: "var(--danger-subtle)", color: "var(--danger)" }}><Ban size={20} /></span>
          <h1 className="text-lg font-semibold mt-4" style={{ color: "var(--text-strong)" }}>Connexion impossible</h1>
          <p className="text-sm mt-2" style={{ color: "var(--text-muted)" }}>{error || request.message}</p>
          <p className="text-xs mt-2" style={{ color: "var(--text-subtle)" }}>Aucun accès n'a été accordé.</p>
          <div className="mt-5 flex justify-center"><Btn variant="soft" onClick={onLeave}>Retour à OtaBill</Btn></div>
        </Card>
      </Shell>
    );
  }

  const name = request.client.name;
  const canPropose = request.scopes.includes("otabill:propose");
  const canCreate = request.scopes.includes("otabill:write");
  const canAct = request.scopes.includes("otabill:act");
  return (
    <Shell dark={dark}>
      <Card style={{ padding: 28 }}>
        <div className="flex items-center justify-center gap-3" aria-hidden="true">
          <BrandMark size={44} />
          <ArrowLeftRight size={18} style={{ color: "var(--text-subtle)" }} />
          <span className="grid place-items-center w-11 h-11 rounded-xl text-base font-semibold" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
            {name.slice(0, 1).toUpperCase()}
          </span>
        </div>
        <h1 className="text-xl font-semibold text-center mt-5" style={{ color: "var(--text-strong)", letterSpacing: "-0.01em" }}>
          Connecter {name} à OtaBill ?
        </h1>
        <p className="text-sm text-center mt-2" style={{ color: "var(--text-muted)" }}>
          Cette application demande l'accès au compte <span style={{ color: "var(--text-strong)" }}>{user?.email}</span>.
        </p>

        <div className="flex flex-col gap-2 mt-6">
          <Row icon={Eye} title="Lire tes clients, devis, factures et chiffres"
            detail="Sans les emails, téléphones, adresses ni IBAN de tes clients." />
          {canPropose && (
            <Row icon={FilePenLine} tone={allowProposals ? "accent" : "muted"} title="Préparer des brouillons et des relances"
              detail="Tu reçois un lien : rien n'est créé ni envoyé sans ta validation dans OtaBill.">
              <Switch id="oauth-allow-proposals" checked={allowProposals} onChange={setAllowProposals} />
            </Row>
          )}
          {canCreate && (
            <Row icon={FilePlus2} tone={allowCreation ? "accent" : "muted"} title="Créer des clients et des brouillons"
              detail="L'application enregistre elle-même des fiches clients et des brouillons de devis ou de facture, que tu peux corriger dans l'aperçu.">
              <Switch id="oauth-allow-creation" checked={allowCreation} onChange={setAllowCreation} />
            </Row>
          )}
          {canAct && (
            <Row icon={Send} tone={allowActions ? "accent" : "muted"} title="Émettre et envoyer depuis l'aperçu"
              detail="L'aperçu affiché par l'application gagne les boutons Émettre et Envoyer. C'est toi qui cliques et confirmes : l'assistant n'a pas cet outil.">
              <Switch id="oauth-allow-actions" checked={allowActions} onChange={setAllowActions} />
            </Row>
          )}
          <Row icon={ShieldCheck} tone="muted" title="Rien ne part sans toi"
            detail="L'assistant ne peut ni émettre, ni envoyer, ni supprimer, ni encaisser." />
        </div>

        <p className="text-xs mt-5" style={{ color: "var(--text-muted)" }}>
          Après ton accord, tu seras renvoyé vers{" "}
          <span className="font-mono" style={{ color: "var(--text-strong)" }}>{request.redirectTarget}</span>
          {request.redirectLocal ? " (une application installée sur cet appareil)." : "."}{" "}
          N'autorise que si tu viens de lancer cette connexion toi-même.
        </p>

        <div className="flex gap-3 mt-5">
          <Btn variant="ghost" size="lg" style={{ flex: 1 }} disabled={Boolean(pending)} onClick={() => decide(false)}>Refuser</Btn>
          <Btn size="lg" style={{ flex: 1 }} disabled={Boolean(pending)} onClick={() => decide(true)}>
            {pending === "approve" ? "Connexion…" : "Autoriser"}
          </Btn>
        </div>
        <p className="text-[11px] text-center mt-4" style={{ color: "var(--text-subtle)" }}>
          Tu peux couper cet accès à tout moment dans Réglages, sous Applications connectées.
        </p>
      </Card>
    </Shell>
  );
}
