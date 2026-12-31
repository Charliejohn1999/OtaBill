import React, { useCallback, useEffect, useMemo, useState } from "react";
import qrcode from "qrcode-generator";
import { Check, Copy, Download, ShieldCheck } from "lucide-react";
import { Button, Checkbox, Input } from "../design-system";
import { DialogShell } from "./DialogShell";
import { api } from "../utils/api";
import { cleanSecondFactorCode, groupSecret, isCompleteSecondFactorCode, recoveryCodesFile } from "../utils/adminAudit";
import "../styles/admin-security.css";

// Double authentification de l'administration (audit de décembre 2026,
// SEC-09). L'administration ne s'affiche qu'une fois un code d'application
// d'authentification validé sur cette session ; ce composant porte la
// configuration (mot de passe, code QR, premier code, codes de secours) et la
// saisie du code aux ouvertures suivantes.

const timeFormat = new Intl.DateTimeFormat("fr-CH", { hour: "2-digit", minute: "2-digit" });
const dateFormat = new Intl.DateTimeFormat("fr-CH", { day: "numeric", month: "short", year: "numeric" });

// Modules du code QR en un seul tracé SVG.
function qrPath(text) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  let path = "";
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (qr.isDark(row, col)) path += `M${col} ${row}h1v1h-1z`;
    }
  }
  return { size, path };
}

function Sheet({ title, lede, children }) {
  return (
    <div className="otb-page otb-asec">
      <div className="otb-asec__sheet">
        <span className="otb-asec__mark" aria-hidden="true"><ShieldCheck size={20} /></span>
        <h2 className="otb-asec__title">{title}</h2>
        {lede && <p className="otb-asec__lede">{lede}</p>}
        {children}
      </div>
    </div>
  );
}

function CodeField({ value, onChange, error, recovery, autoFocus = true }) {
  return (
    <Input
      label={recovery ? "Code de secours" : "Code à six chiffres"}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      error={error || undefined}
      autoFocus={autoFocus}
      autoComplete="one-time-code"
      inputMode={recovery ? "text" : "numeric"}
      placeholder={recovery ? "ABCDE-FGHIJ" : "123 456"}
      maxLength={20}
      spellCheck={false}
      autoCapitalize="characters"
    />
  );
}

function PasswordStep({ onDone }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError("");
    try {
      onDone(await api.admin.secondFactor.setup(password));
    } catch (err) {
      setError(err.message || "Configuration impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="Protéger l'administration"
      lede="L'administration donne accès à tous les comptes. Pour l'ouvrir, OtaBill demande en plus de votre mot de passe un code à six chiffres, donné par une application d'authentification sur votre téléphone (Google Authenticator, 1Password, Authy…)."
    >
      <form className="otb-asec__form" onSubmit={submit}>
        <Input
          label="Mot de passe de votre compte"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={error || undefined}
          autoComplete="current-password"
          autoFocus
        />
        <div className="otb-asec__actions">
          <Button type="submit" loading={busy} disabled={!password}>Continuer</Button>
        </div>
      </form>
      <p className="otb-asec__note">
        Compte créé avec Google : définissez d'abord un mot de passe avec « Mot de passe oublié » sur l'écran de connexion.
      </p>
    </Sheet>
  );
}

function ScanStep({ setup, onEnabled, toast }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const qr = useMemo(() => qrPath(setup.otpauthUri), [setup.otpauthUri]);

  const copyKey = async () => {
    try {
      await navigator.clipboard.writeText(setup.secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast?.("Erreur : copie impossible, sélectionnez la clé à la main.");
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy || !isCompleteSecondFactorCode(code, false)) return;
    setBusy(true);
    setError("");
    try {
      onEnabled(await api.admin.secondFactor.enable(cleanSecondFactorCode(code)));
    } catch (err) {
      setError(err.message || "Code refusé.");
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title="Ajouter OtaBill à votre application">
      <ol className="otb-asec__steps">
        <li>Ouvrez votre application d'authentification et ajoutez un compte.</li>
        <li>Scannez ce code, ou saisissez la clé à la main.</li>
        <li>Recopiez ci-dessous le code à six chiffres qu'elle affiche.</li>
      </ol>
      <div className="otb-asec__scan">
        <svg
          className="otb-asec__qr"
          viewBox={`0 0 ${qr.size} ${qr.size}`}
          shapeRendering="crispEdges"
          role="img"
          aria-label="Code QR à scanner avec l'application d'authentification"
        >
          <path d={qr.path} fill="currentColor" />
        </svg>
        <div className="otb-asec__key">
          <span className="otb-asec__key-label">Clé de configuration</span>
          <span className="otb-asec__key-value">{groupSecret(setup.secret)}</span>
          <div className="otb-asec__actions">
            <Button type="button" variant="secondary" size="sm" iconLeft={copied ? <Check /> : <Copy />} onClick={copyKey}>
              {copied ? "Clé copiée" : "Copier la clé"}
            </Button>
          </div>
        </div>
      </div>
      <form className="otb-asec__form" onSubmit={submit}>
        <CodeField value={code} onChange={setCode} error={error} />
        <div className="otb-asec__actions">
          <Button type="submit" loading={busy} disabled={!isCompleteSecondFactorCode(code, false)}>Activer</Button>
        </div>
      </form>
    </Sheet>
  );
}

function RecoveryStep({ codes, email, onDone, toast }) {
  const [kept, setKept] = useState(false);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast?.("Erreur : copie impossible, sélectionnez les codes à la main.");
    }
  };

  const download = () => {
    const blob = new Blob([recoveryCodesFile(codes, email, dateFormat.format(new Date()))], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "otabill-codes-de-secours.txt";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Sheet
      title="Gardez vos codes de secours"
      lede="Si vous perdez votre téléphone, chacun de ces codes remplace une fois le code de l'application. Ils ne seront plus affichés : rangez-les dans votre gestionnaire de mots de passe ou sur papier."
    >
      <ul className="otb-asec__codes" aria-label="Codes de secours">
        {codes.map((code) => <li key={code}>{code}</li>)}
      </ul>
      <div className="otb-asec__actions">
        <Button type="button" variant="secondary" size="sm" iconLeft={copied ? <Check /> : <Copy />} onClick={copy}>
          {copied ? "Codes copiés" : "Copier les codes"}
        </Button>
        <Button type="button" variant="secondary" size="sm" iconLeft={<Download />} onClick={download}>Télécharger</Button>
      </div>
      <Checkbox checked={kept} onChange={(event) => setKept(event.target.checked)} label="J'ai mis ces codes en lieu sûr" />
      <div className="otb-asec__actions">
        <Button type="button" disabled={!kept} onClick={onDone}>Ouvrir l'administration</Button>
      </div>
    </Sheet>
  );
}

function VerifyStep({ onVerified }) {
  const [recovery, setRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (busy || !isCompleteSecondFactorCode(code, recovery)) return;
    setBusy(true);
    setError("");
    try {
      onVerified(await api.admin.secondFactor.verify(cleanSecondFactorCode(code)));
    } catch (err) {
      setError(err.message || "Code refusé.");
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  const toggle = () => {
    setRecovery((current) => !current);
    setCode("");
    setError("");
  };

  return (
    <Sheet
      title="Ouvrir l'administration"
      lede={recovery
        ? "Saisissez l'un de vos codes de secours. Il ne servira qu'une fois."
        : "Saisissez le code affiché par votre application d'authentification."}
    >
      <form className="otb-asec__form" onSubmit={submit}>
        <CodeField key={recovery ? "recovery" : "totp"} value={code} onChange={setCode} error={error} recovery={recovery} />
        <div className="otb-asec__actions">
          <Button type="submit" loading={busy} disabled={!isCompleteSecondFactorCode(code, recovery)}>Ouvrir l'administration</Button>
        </div>
      </form>
      <button type="button" className="otb-asec__link" onClick={toggle}>
        {recovery ? "Utiliser le code de l'application" : "Téléphone indisponible ? Utiliser un code de secours"}
      </button>
    </Sheet>
  );
}

// Enveloppe de l'administration : ne rend `children` qu'une fois le second
// facteur validé. `children` reçoit l'état et de quoi le relire.
export function AdminSecondFactorGate({ user, toast, children }) {
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  const [setup, setSetup] = useState(null);
  const [recoveryCodes, setRecoveryCodes] = useState(null);

  const refresh = useCallback(async () => {
    setError("");
    try {
      setState(await api.admin.secondFactor.status());
    } catch (err) {
      setError(err.message || "Impossible de vérifier la double authentification.");
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  if (error) {
    return (
      <Sheet title="Administration indisponible" lede={error}>
        <div className="otb-asec__actions">
          <Button type="button" variant="secondary" onClick={refresh}>Réessayer</Button>
        </div>
      </Sheet>
    );
  }
  if (!state) return <div className="otb-admin__state">Chargement…</div>;

  if (recoveryCodes) {
    return <RecoveryStep codes={recoveryCodes} email={user?.email} toast={toast} onDone={() => setRecoveryCodes(null)} />;
  }
  if (state.required && !state.enrolled) {
    if (!setup) return <PasswordStep onDone={setSetup} />;
    return (
      <ScanStep
        setup={setup}
        toast={toast}
        onEnabled={(result) => {
          setSetup(null);
          setRecoveryCodes(result.recoveryCodes || null);
          setState(result.state);
        }}
      />
    );
  }
  if (state.required && !state.verified) {
    return (
      <VerifyStep
        onVerified={(result) => {
          setState(result.state);
          if (result.usedRecoveryCode) {
            toast?.(`Code de secours utilisé, il en reste ${result.state.recoveryCodesLeft}`);
          }
        }}
      />
    );
  }
  return children({ state, refresh, setState });
}

// Bandeau « Double authentification active » de l'administration ouverte,
// avec le changement de téléphone (mot de passe demandé).
export function AdminSecurityBar({ security, toast }) {
  const { state, setState } = security;
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!state.required) return null;

  const close = () => {
    if (busy) return;
    setOpen(false);
    setPassword("");
    setError("");
  };

  const remove = async (event) => {
    event?.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError("");
    try {
      const next = await api.admin.secondFactor.remove(password);
      toast?.("Double authentification retirée");
      setState(next);
    } catch (err) {
      setError(err.message || "Retrait impossible.");
      setBusy(false);
    }
  };

  const left = state.recoveryCodesLeft;
  return (
    <div className="otb-asec-bar">
      <div className="otb-asec-bar__text">
        <span className="otb-asec-bar__title">Double authentification active</span>
        <span className={"otb-asec-bar__meta" + (left <= 2 ? " otb-asec-bar__meta--warn" : "")}>
          {state.verifiedUntil ? `Code demandé de nouveau à ${timeFormat.format(new Date(state.verifiedUntil))} · ` : ""}
          {left === 0 ? "plus aucun code de secours" : `${left} code${left > 1 ? "s" : ""} de secours restant${left > 1 ? "s" : ""}`}
        </span>
      </div>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>Changer de téléphone</Button>

      {open && (
        <DialogShell
          open
          onClose={close}
          title="Changer de téléphone"
          width={440}
          footer={
            <>
              <Button variant="ghost" onClick={close} disabled={busy}>Annuler</Button>
              <Button variant="danger" onClick={remove} loading={busy} disabled={!password}>Retirer et reconfigurer</Button>
            </>
          }
        >
          <form className="otb-asec__form" onSubmit={remove}>
            <p className="otb-asec__note">
              La double authentification actuelle et ses codes de secours sont retirés. L'administration se referme, puis vous la configurez sur le nouveau téléphone.
            </p>
            <Input
              label="Mot de passe de votre compte"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={error || undefined}
              autoComplete="current-password"
              autoFocus
            />
          </form>
        </DialogShell>
      )}
    </div>
  );
}
