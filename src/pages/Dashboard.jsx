import React, { useEffect, useMemo, useState } from "react";
import { FinancialCurrencyView } from "../components/FinancialCurrencyView";
import { AppLoader } from "../components/AppLoader";
import { ResourceErrorState, SummaryErrorBanner } from "../components/ResourceErrorState";
import { getDashboardStats } from "../utils/dashboardStats";
import { money } from "../utils";
import { formatListDate } from "../utils/documentDeadline";
import { Icons } from "../components/Icons";
import { ClientLogo } from "../components/ClientLogo";
import { accountCurrency } from "../utils/currency";
import "../styles/home.css";

const TODO_ROWS = 3;
const MOVEMENT_ROWS = 5;
const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

function groupFor(groups = [], status) {
  return groups.find((group) => group.status === status) || { count: 0, amountCts: 0 };
}

// « À traiter » : ce qui appelle une action aujourd'hui, calculé par le serveur
// sur tout le compte (mêmes définitions que les filtres de liste). Un groupe
// par statut, une ligne par action, avec sa touche.
function groupsFromTodo(todo, go) {
  // E-mail rejeté : le client n'a rien reçu, c'est la première chose à régler.
  const undelivered = (todo.undelivered || []).slice(0, TODO_ROWS).map((d) => ({
    key: `u-${d.docType}-${d.id}`, tone: "late", title: "E-mail non remis", number: d.number, client: d.client,
    amount: money(d.amountCts / 100, d.currency), detail: "Non remis", urgent: true,
    action: "Renvoyer", hotkey: "e", run: () => go(d.docType === "devis" ? "devis-edit" : "facture-edit", d.id, { openSend: true }),
    facts: [["Adresse rejetée", d.toEmail], ["Rejeté le", d.bouncedAt ? formatListDate(d.bouncedAt) : null]],
    next: "Le document s'ouvre sur l'envoi : corrigez l'adresse, puis renvoyez. Rien ne part sans vous.",
  }));
  const overdue = todo.overdue.slice(0, TODO_ROWS).map((f) => ({
    key: `f-${f.id}`, tone: "late", title: "Relancer la facture", number: f.number, client: f.client,
    amount: money(f.amountCts / 100, f.currency),
    detail: f.daysLate ? `En retard de ${plural(f.daysLate, "jour", "jours")}` : "Échue", urgent: true,
    action: "Relancer", hotkey: "r", run: () => go("facture-edit", f.id),
    facts: [["Échéance", f.dueDate ? formatListDate(f.dueDate) : null]],
    next: "La facture s'ouvre avec la relance prête à envoyer. Rien ne part sans vous.",
  }));
  const toInvoice = todo.toInvoice.slice(0, TODO_ROWS).map((d) => ({
    key: `i-${d.id}`, tone: "ok", title: "Facturer le devis accepté", number: d.number, client: d.client,
    amount: money(d.amountCts / 100, d.currency),
    detail: d.acceptedAt ? `Accepté le ${formatListDate(d.acceptedAt)}` : "Accepté",
    action: "Facturer", hotkey: "f", run: () => go("facture-new", null, { fromDevis: d.id }),
    facts: [["Objet", d.title || null], ["Accepté le", d.acceptedAt ? formatListDate(d.acceptedAt) : null]],
    next: "Une facture en brouillon est préparée à partir du devis. Vous la relisez avant de l'émettre.",
  }));
  const expiring = todo.expiring.slice(0, TODO_ROWS).map((d) => ({
    key: `d-${d.id}`, tone: "wait", title: d.daysLeft < 0 ? "Devis expiré sans réponse" : "Devis sans réponse", number: d.number, client: d.client,
    amount: money(d.amountCts / 100, d.currency), urgent: d.daysLeft <= 0,
    detail: d.daysLeft < 0 ? `Expiré depuis ${plural(-d.daysLeft, "jour", "jours")}` : d.daysLeft === 0 ? "Expire aujourd'hui" : `Expire dans ${plural(d.daysLeft, "jour", "jours")}`,
    action: "Ouvrir", hotkey: "o", run: () => go("devis-edit", d.id),
    facts: [["Valable jusqu'au", d.expiresAt ? formatListDate(d.expiresAt) : null]],
    next: "Depuis le devis, vous pouvez relancer le client ou prolonger la validité.",
  }));
  return [
    { key: "undelivered", label: "Non remis", tone: "late", count: todo.undeliveredCount || 0, unit: ["e-mail rejeté", "e-mails rejetés"], items: undelivered, more: null },
    { key: "overdue", label: "En retard", tone: "late", count: todo.overdueCount, unit: ["facture", "factures"], items: overdue, more: () => go("factures", null, { tab: "en retard" }) },
    { key: "toInvoice", label: "À facturer", tone: "ok", count: todo.toInvoiceCount, unit: ["devis accepté", "devis acceptés"], items: toInvoice, more: () => go("devis", null, { tab: "accepté" }) },
    { key: "expiring", label: "Sans réponse", tone: "wait", count: todo.expiringCount, unit: ["devis", "devis"], items: expiring, more: () => go("devis", null, { tab: "envoyé" }) },
  ].filter((g) => g.count > 0 && g.items.length > 0);
}

// Sans résumé serveur, les actions calculées localement tiennent lieu de liste.
function groupsFromActions(actions = []) {
  const tones = { red: "late", green: "ok", accent: "wait", amber: "neutral" };
  const items = actions.map((a, i) => ({
    key: `a-${i}`, tone: tones[a.tone] || "wait", title: a.label, number: "", client: a.label, sub: a.detail, amount: "", detail: "",
    action: "Ouvrir", hotkey: "o", run: a.onClick, facts: [], next: null,
  }));
  return items.length ? [{ key: "actions", label: "À faire", tone: "neutral", count: items.length, unit: ["action", "actions"], items, more: null }] : [];
}

function movementTone(status) {
  const s = (status || "").toLowerCase();
  if (["payé", "payée", "accepté"].includes(s)) return "ok";
  if (["en retard", "impayé", "retard"].includes(s)) return "late";
  if (["brouillon"].includes(s)) return "neutral";
  return "info";
}

function summaryFigures(summary, dashboard, displayCurrency) {
  if (summary) {
    const sent = groupFor(summary.devis, "SENT");
    return {
      toCash: money((summary.unpaid?.amountCts || 0) / 100, displayCurrency),
      late: summary.overdue?.amountCts ? money(summary.overdue.amountCts / 100, displayCurrency) : null,
      cashed: money((summary.paid?.amountCts || 0) / 100, displayCurrency),
      quotes: money(sent.amountCts / 100, displayCurrency),
    };
  }
  const card = (key) => dashboard.cards.find((c) => c.key === key);
  return { toCash: card("to_cash")?.value || money(0, displayCurrency), late: null, cashed: card("cashed")?.value || money(0, displayCurrency), quotes: null };
}

const isTyping = (target) => {
  const tag = target?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || Boolean(target?.isContentEditable);
};

function useWide(query) {
  const [wide, setWide] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(query).matches : false);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return undefined;
    const mq = window.matchMedia(query);
    const onChange = () => setWide(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return wide;
}

function DashboardView({ go, clients, devis, factures, summary = null, summaryError = null, summaryLoading = false, onRetrySummary, user = {} }) {
  const displayCurrency = accountCurrency(user);
  const dashboard = useMemo(
    () => (summary ? null : getDashboardStats({ clients, devis, factures, user, go })),
    [summary, clients, devis, factures, user, go],
  );
  const figures = summaryFigures(summary, dashboard, displayCurrency);
  const groups = summary?.todo ? groupsFromTodo(summary.todo, go) : groupsFromActions(dashboard?.actions);
  const items = groups.flatMap((g) => g.items);
  const movements = (summary ? summary.movements : dashboard?.movements) || [];
  const firstName = user?.name?.trim().split(/\s+/)[0] || "";

  const [selectedKey, setSelectedKey] = useState(null);
  const selected = items.find((it) => it.key === selectedKey) || items[0] || null;
  const hasPeek = useWide("(min-width: 1440px)");

  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || !items.length) return;
      if (document.querySelector('[role="dialog"]')) return;
      const index = Math.max(0, items.findIndex((it) => it.key === selected?.key));
      const key = e.key.toLowerCase();
      if (e.key === "ArrowDown" || key === "j") { e.preventDefault(); setSelectedKey(items[Math.min(items.length - 1, index + 1)].key); }
      else if (e.key === "ArrowUp" || key === "k") { e.preventDefault(); setSelectedKey(items[Math.max(0, index - 1)].key); }
      else if (e.key === "Enter" && !["BUTTON", "A"].includes(e.target?.tagName)) { e.preventDefault(); selected?.run(); }
      else if (selected && key === selected.hotkey) { e.preventDefault(); selected.run(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const openMovement = (m) => go(m.route || (m.kind === "Devis" ? "devis-edit" : "facture-edit"), m.id);

  return (
    <div className="home">
      {summaryError && (
        <SummaryErrorBanner
          message="Les indicateurs n'ont pas pu être actualisés. Les chiffres affichés peuvent être légèrement décalés."
          retrying={Boolean(summaryLoading)}
          onRetry={onRetrySummary}
        />
      )}

      <header className="home__hello">
        <h1>{firstName ? `Bonjour ${firstName}` : "Bonjour"}<span>Que facturons-nous aujourd'hui ?</span></h1>
        <button type="button" className="home__orb" onClick={() => go("assistant")} title="Demander à Otarie IA" aria-label="Demander à Otarie IA">
          <span className="home__orbcore">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c.9 5.6 4.4 9.1 10 10-5.6.9-9.1 4.400-10 10-.9-5.600-4.400-9.100-10-10 5.600-.9 9.100-4.400 10-10z" /></svg>
          </span>
        </button>
      </header>

      <section className="home__tiles" aria-label="Indicateurs">
        <div className="home__tile">
          <small><i className="home__sq home__sq--wait" />À encaisser</small>
          <b className="num">{figures.toCash}</b>
          {figures.late && <span>dont {figures.late} en retard</span>}
        </div>
        <div className="home__tile">
          <small><i className="home__sq home__sq--ok" />Chiffre d'affaires encaissé</small>
          <b className="num">{figures.cashed}</b>
        </div>
        {figures.quotes && (
          <div className="home__tile">
            <small><i className="home__sq home__sq--info" />Devis en attente</small>
            <b className="num">{figures.quotes}</b>
          </div>
        )}
      </section>

      <div className={"home__cols" + (selected ? "" : " home__cols--single")}>
        <div>
          <section className="home__card">
            <h2 className="home__cardh">{Icons.checkCircle({ size: 20 })}À traiter</h2>
            {groups.length === 0 ? (
              <div className="home__empty">
                <b>Tout est à jour</b>
                Rien à relancer ni à facturer pour le moment.
                <div><button type="button" className="home__btn" onClick={() => go("devis-new")}>{Icons.plus({ size: 16 })}Nouveau devis</button></div>
              </div>
            ) : groups.map((g) => (
              <div key={g.key}>
                <div className="home__grp">
                  <span className={`pill pill--lg pill--${g.tone}`}>{g.label}</span>
                  <span>{plural(g.count, g.unit[0], g.unit[1])}</span>
                  {g.more && g.count > g.items.length && <button type="button" onClick={g.more}>Tout voir</button>}
                </div>
                <div className="home__head"><span>Nom</span><span>Action</span><span>Montant</span><span>Échéance</span></div>
                <ul className="home__list">
                  {g.items.map((it) => (
                    <li
                      key={it.key}
                      className="home__row"
                      aria-selected={hasPeek && selected?.key === it.key ? "true" : undefined}
                      onClick={() => (hasPeek ? setSelectedKey(it.key) : it.run())}
                    >
                      <button type="button" className="home__t" onClick={(e) => { if (hasPeek) return; e.stopPropagation(); it.run(); }}>
                        <ClientLogo name={it.client} />
                        <b>{it.client}</b>
                        <em>{it.sub || it.number}</em>
                      </button>
                      <button type="button" className={`pill pill--${it.tone}`} onClick={(e) => { e.stopPropagation(); it.run(); }}>
                        {it.action}<kbd className="kbd">{it.hotkey.toUpperCase()}</kbd>
                      </button>
                      <span className="home__amt num">{it.amount}</span>
                      <span className={"home__due" + (it.urgent ? " home__due--late" : "")}>{it.detail}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {items.length > 0 && (
              <footer className="home__hints" aria-hidden="true">
                <span><kbd className="kbd">↑</kbd><kbd className="kbd">↓</kbd>parcourir</span>
                <span><kbd className="kbd">↵</kbd>ouvrir</span>
                <span><kbd className="kbd">C</kbd>nouveau devis</span>
                <span><kbd className="kbd">Ctrl K</kbd>rechercher</span>
              </footer>
            )}
          </section>

          {movements.length > 0 && (
            <section className="home__card">
              <h2 className="home__cardh">{Icons.clock({ size: 20 })}Activité récente</h2>
              <div className="home__head"><span>Nom</span><span>Statut</span><span>Montant</span><span>Date</span></div>
              <ul className="home__list">
                {movements.slice(0, MOVEMENT_ROWS).map((m) => (
                  <li key={`${m.kind}-${m.id}`} className="home__row" onClick={() => openMovement(m)}>
                    <button type="button" className="home__t" onClick={(e) => { e.stopPropagation(); openMovement(m); }}>
                      <ClientLogo name={m.client} />
                      <b>{m.client}</b>
                      <em>{[m.kind, m.number].filter(Boolean).join(" ")}</em>
                    </button>
                    <span className={`pill pill--${movementTone(m.status)}`}>{m.status ? m.status.charAt(0).toUpperCase() + m.status.slice(1) : ""}</span>
                    <span className="home__amt num">{money(m.amount, m.currency || displayCurrency)}</span>
                    <span className="home__due">{m.date ? formatListDate(m.date) : ""}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {selected && (
          <aside className="home__card home__peek" aria-label="Détail de la ligne sélectionnée">
            <div className="home__peektop">
              <span>{selected.number}</span>
              {selected.detail && <span className={`pill pill--${selected.tone}`}>{selected.detail}</span>}
            </div>
            <h2>{selected.client}</h2>
            {selected.amount && <span className="home__peekamt num">{selected.amount}</span>}
            <dl className="home__facts">
              {selected.facts.filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
            {selected.next && <div className="home__next"><small>{selected.title}</small>{selected.next}</div>}
            <button type="button" className="home__btn home__btn--red" onClick={selected.run}>{selected.action}<kbd className="kbd">{selected.hotkey.toUpperCase()}</kbd></button>
          </aside>
        )}
      </div>
    </div>
  );
}

export function Dashboard(props) {
  // Si le résumé serveur a échoué au chargement initial, on n'affiche pas un
  // tableau de bord vide ou partiel qui ferait croire à 0 € encaissé.
  if (!props.summary && props.summaryError) {
    return (
      <ResourceErrorState
        title="Impossible de charger le tableau de bord"
        description="Les indicateurs du tableau de bord ne répondent pas pour le moment. Vos autres espaces restent accessibles."
        detail={props.summaryError}
        retrying={Boolean(props.summaryLoading)}
        onRetry={props.onRetrySummary}
      />
    );
  }
  if (!props.summary && props.summaryLoading) {
    return <AppLoader />;
  }
  return <FinancialCurrencyView {...props} View={DashboardView} />;
}
