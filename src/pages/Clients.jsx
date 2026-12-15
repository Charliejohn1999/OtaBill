import { useClientActivity } from "../components/useClientActivity";
import { api } from "../utils/api";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus, ChevronLeft, Trash2, Search, Mail, Phone, MapPin, User, Building2,
  Pencil, FileText, ReceiptText, Users, FilePlus2, Upload, ImageOff, Globe, AlertTriangle,
} from "lucide-react";
import { Button, Card, Input, Select } from "../design-system";
import { ClientLogo } from "../components/ClientLogo";
import { EmptyState, Money, StatusBadge } from "../components/ListFoundations";
import { RowActionsMenu } from "../components/RowActionsMenu";
import { ConfirmModal } from "../modals/ConfirmModal";
import { ClientModal } from "../modals/ClientModal";
import { documentNumber, money } from "../utils";
import { getInvoiceDisplayStatus } from "../utils/invoiceActions";
import { documentTitle } from "../utils/documentTitle";
import { documentDeadline, formatListDate } from "../utils/documentDeadline";
import { CLIENT_SORTS, clientStats, formatAmounts, hasAmount, matchesClientSearch, plural } from "../utils/clientStats";
import { countryName } from "../data/countries";
import { clientReviewNotice } from "../utils/clientReview";

const SORT_OPTIONS = [
  ["priority", "Priorité : retards d'abord"],
  ["activity", "Activité récente"],
  ["outstanding", "Montant à encaisser"],
  ["name", "Nom"],
];

const clientSubtitle = (c) => [c.city, c.email].filter(Boolean).join(" · ") || "Aucune coordonnée";

function DueAmount({ stats, fallbackCurrency }) {
  if (!hasAmount(stats.outstanding)) return <span className="otb-client-amount" data-tone="muted">—</span>;
  return (
    <span className="otb-client-amount" data-tone={stats.overdueCount ? "danger" : "warning"}>
      <span>{formatAmounts(stats.outstanding, fallbackCurrency)}</span>
      {stats.overdueCount > 0 && <span className="otb-client-amount__late">dont {formatAmounts(stats.overdue, fallbackCurrency)} en retard</span>}
    </span>
  );
}

export function Clients({ go, clients, devis, factures, user = {}, onAdd, onDelete, hasMore = false, onLoadMore, loadingMore = false, toast }) {
  const [modal, setModal] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("priority");
  const [searchPage, setSearchPage] = useState({ query: "", items: [], nextCursor: null });
  const [searchError, setSearchError] = useState("");
  const [searching, setSearching] = useState(false);
  const searchQuery = query.trim();
  useEffect(() => {
    let cancelled = false;
    setSearchError("");
    if (!searchQuery) { setSearching(false); return; }
    setSearching(true);
    const timer = setTimeout(() => api.clients.listPage({ search: searchQuery, limit: 50 }).then((page) => {
      if (!cancelled) setSearchPage({ query: searchQuery, ...page });
    }).catch((error) => { if (!cancelled) setSearchError(error.message); })
      .finally(() => { if (!cancelled) setSearching(false); }), 200);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [searchQuery]);
  const visibleClients = useMemo(
    () => (searchQuery ? (searchPage.query === searchQuery ? searchPage.items : []) : clients),
    [searchQuery, searchPage, clients],
  );
  const loadSearchPage = async () => {
    setSearching(true);
    try {
      const page = await api.clients.listPage({ search: searchQuery, cursor: searchPage.nextCursor });
      setSearchPage((current) => current.query === searchQuery ? { ...current, items: [...current.items, ...page.items], nextCursor: page.nextCursor } : current);
    } catch (error) { setSearchError(error.message); }
    finally { setSearching(false); }
  };
  const activity = useClientActivity(visibleClients.map((c) => c.id), devis.map((d) => d.id + d.version).join() + factures.map((f) => f.id + f.version).join());
  const currency = user.defaultCurrency;

  const rows = useMemo(() => visibleClients
    .map((client) => ({ client, stats: activity.data?.[client.id] || clientStats(client.id, [], []) }))
    .filter(({ client }) => matchesClientSearch(client, query))
    .sort(CLIENT_SORTS[sort] || CLIENT_SORTS.priority), [visibleClients, activity.data, query, sort]);

  const totalDue = useMemo(() => {
    const totals = {};
    for (const c of visibleClients) {
      for (const [code, v] of Object.entries((activity.data?.[c.id] || clientStats(c.id, [], [])).outstanding)) totals[code] = (totals[code] || 0) + v;
    }
    return totals;
  }, [visibleClients, activity.data]);

  const handleAdd = async (client) => {
    const saved = await onAdd(client);
    setModal(false);
    toast("Client " + saved.name + " créé");
  };

  const handleDelete = async () => {
    const client = clients.find(x => x.id === confirm);
    await onDelete(confirm);
    setConfirm(null);
    toast("Client " + (client?.name || "") + " supprimé");
  };

  const open = (c) => go("client", c.id);
  const actions = (c) => [
    { label: "Nouveau devis", icon: FilePlus2, onSelect: () => go("devis-new", null, { clientId: c.id }) },
    { label: "Nouvelle facture", icon: ReceiptText, onSelect: () => go("facture-new", null, { clientId: c.id }) },
    { label: "Voir la fiche", icon: User, onSelect: () => open(c) },
    { label: "Supprimer", icon: Trash2, danger: true, onSelect: () => setConfirm(c.id) },
  ];
  const stop = (e) => e.stopPropagation();


  return (
    <div className="otb-page">
      <div className="otb-page__toolbar otb-client-toolbar">
        <div className="otb-client-toolbar__filters">
          <Input
            aria-label="Rechercher un client"
            placeholder="Rechercher un client, une ville, un email…"
            iconLeft={<Search size={16} />}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Select aria-label="Trier les clients" value={sort} onChange={(e) => setSort(e.target.value)}>
            {SORT_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </div>
        <Button iconLeft={<Plus />} onClick={() => setModal(true)}>Nouveau client</Button>
      </div>

      {clients.length > 0 && (
        <div className="otb-page__meta">
          {plural(clients.length, "client")}
          {hasAmount(totalDue) && <> · <span className="otb-client-total">{formatAmounts(totalDue, currency)} à encaisser</span></>}
        </div>
      )}

      {(activity.error || searchError) && <p role="alert">{activity.error || searchError}</p>}
      {(!activity.data || searching) ? <p role="status">Chargement des clients et de leur activité…</p> : clients.length === 0 && !searchQuery ? (
        <Card>
          <EmptyState
            icon={Users}
            title="Aucun client"
            description="Créez votre premier client pour préparer vos devis et factures."
            action={<Button iconLeft={<Plus />} onClick={() => setModal(true)}>Créer un client</Button>}
          />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={Search} title="Aucun client trouvé" description={`Aucun client ne correspond à « ${query} ».`}
            action={<Button variant="secondary" onClick={() => setQuery("")}>Effacer la recherche</Button>} />
        </Card>
      ) : (
        <Card padding="none" className="otb-client-table">
          <div className="otb-client-row otb-client-row--head" role="row">
            <span>Client</span>
            <span>Activité</span>
            <span className="text-right">À encaisser</span>
            <span className="text-right">Encaissé</span>
            <span>Dernière activité</span>
            <span />
          </div>
          {rows.map(({ client: c, stats }) => (
            <div key={c.id} className="otb-client-row" onClick={() => open(c)}>
              <span className="otb-client-row__who">
                <ClientLogo name={c.name} src={c.logoUrl} size={36} />
                <span className="min-w-0 grid">
                  <button type="button" className="otb-client-row__name otb-doc-truncate" onClick={(e) => { stop(e); open(c); }}>{c.name}</button>
                  <span className="otb-client-row__sub otb-doc-truncate">{clientSubtitle(c)}</span>
                </span>
              </span>
              <span className="otb-client-row__activity">
                {stats.devisCount || stats.factureCount
                  ? `${stats.devisCount} devis · ${plural(stats.factureCount, "facture")}`
                  : "Aucun document"}
              </span>
              <span className="otb-client-row__due"><DueAmount stats={stats} fallbackCurrency={currency} /></span>
              <Money className="otb-client-row__paid text-right">{formatAmounts(stats.paid, currency)}</Money>
              <span className="otb-client-row__last">{formatListDate(stats.lastActivity)}</span>
              <span className="flex justify-end" onClick={stop}>
                <RowActionsMenu label={`Actions pour ${c.name}`} actions={actions(c)} />
              </span>
            </div>
          ))}
        </Card>
      )}

      {(searchQuery ? searchPage.nextCursor : hasMore) && (
        <div className="flex justify-center mt-5">
          <Button variant="secondary" disabled={loadingMore || searching} onClick={searchQuery ? loadSearchPage : onLoadMore}>
            {loadingMore ? "Chargement…" : "Charger les clients suivants"}
          </Button>
        </div>
      )}

      {modal && <ClientModal onClose={() => setModal(false)} onSave={handleAdd} defaultCountry={user.countryCode} />}
      {confirm && <ConfirmModal title="Supprimer le client" message="Ce client et ses documents associés seront conservés, mais le client ne sera plus accessible."
        onCancel={() => setConfirm(null)} onConfirm={handleDelete} />}
    </div>
  );
}

function Stat({ label, value, tone, hint }) {
  return (
    <div className="otb-profile-stat" data-tone={tone}>
      <div className="otb-profile-stat__value">{value}</div>
      <div className="otb-profile-stat__label">{label}</div>
      {hint && <div className="otb-profile-stat__hint">{hint}</div>}
    </div>
  );
}

function ContactLine({ icon: Icon, label, children }) {
  if (!children) return null;
  return (
    <div className="otb-contact-line">
      <Icon size={15} aria-hidden="true" />
      <div className="min-w-0">
        <div className="otb-contact-line__label">{label}</div>
        <div className="otb-contact-line__value">{children}</div>
      </div>
    </div>
  );
}

function HistoryRow({ kind, doc, factures, onOpen }) {
  const { title, more, empty } = documentTitle(doc);
  const { label, tone } = documentDeadline(kind, doc, { factures });
  const status = kind === "devis" ? doc.status : getInvoiceDisplayStatus(doc);
  return (
    <button type="button" onClick={onOpen} className="otb-history-row">
      <div className="min-w-0">
        <div className="otb-history-row__title otb-doc-truncate" data-empty={empty ? "true" : undefined}>
          {title}{more > 0 && <span className="otb-doc-title__more"> +{more}</span>}
        </div>
        <div className="otb-history-row__meta">
          <span className="otb-doc-title__number">{documentNumber(doc)}</span> · {formatListDate(doc.date)} · <span className="otb-doc-deadline" data-tone={tone}>{label}</span>
        </div>
      </div>
      <Money>{money(doc.amount, doc.currency)}</Money>
      <StatusBadge status={status} />
    </button>
  );
}

export function ClientDetail({ id, go, clients, devis, factures, user = {}, onUpdate, onLogoChange, onDelete, toast }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const activity = useClientActivity([id], devis.map((d) => d.id + d.version).join() + factures.map((f) => f.id + f.version).join());
  const [history, setHistory] = useState(null);
  const [historyError, setHistoryError] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(false);
  // Avant tout retour anticipé : l'ordre des hooks doit rester le même.
  const logoInput = useRef(null);
  useEffect(() => {
    let cancelled = false;
    setHistory(null); setHistoryError("");
    Promise.all([api.devis.listPage({ clientId: id }), api.factures.listPage({ clientId: id })]).then(([quotes, invoices]) => {
      if (!cancelled) setHistory({ id, devis: quotes.items, factures: invoices.items, devisCursor: quotes.nextCursor, facturesCursor: invoices.nextCursor });
    }).catch((error) => { if (!cancelled) setHistoryError(error.message); });
    return () => { cancelled = true; };
  }, [id]);
  const moreHistory = async (kind) => {
    setLoadingHistory(true);
    try {
      const page = await api[kind].listPage({ clientId: id, cursor: history[kind + "Cursor"] });
      setHistory((current) => current?.id === id ? { ...current, [kind]: [...current[kind], ...page.items], [kind + "Cursor"]: page.nextCursor } : current);
    } catch (error) { setHistoryError(error.message); }
    finally { setLoadingHistory(false); }
  };
  const c = clients.find(x => x.id === id);
  if (!c) {
    return (
      <div className="otb-page otb-page--narrow">
        <Card>
          <EmptyState icon={Users} title="Client introuvable" description="Ce client n'existe plus ou n'est plus accessible." />
        </Card>
      </div>
    );
  }

  const currency = user.defaultCurrency;
  if (!activity.data || history?.id !== id) return <div className="otb-page" role="status">{activity.error || historyError || "Chargement de la fiche client…"}</div>;
  const stats = activity.data[id] || clientStats(id, [], []);
  const cd = history.devis;
  const cf = history.factures;
  const address = [c.addressLine1 || c.address, c.addressLine2, [c.postalCode, c.city].filter(Boolean).join(" "), countryName(c.country)].filter(Boolean);

  const handleUpdate = async (client) => {
    await onUpdate(client);
    setEditing(false);
    toast("Client mis à jour");
  };

  // Logo : chercher sur le site du client, déposer le sien ou le retirer.
  const changeLogo = async (run, done) => {
    try {
      const updated = await run();
      onLogoChange?.(updated);
      toast(typeof done === "function" ? done(updated) : done);
    } catch (err) { toast("Erreur : " + err.message); }
  };
  const searchLogo = () => changeLogo(() => api.clients.fetchLogo(c.id),
    (updated) => (updated.logoUrl ? "Logo trouvé" : "Aucun logo trouvé. Ajoutez le site web du client ou importez son logo."));
  const uploadLogo = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 256 * 1024) { toast("Erreur : le logo doit peser 256 Ko au plus"); return; }
    const reader = new FileReader();
    reader.onload = () => changeLogo(() => api.clients.uploadLogo(c.id, String(reader.result).split(",")[1] || ""), "Logo enregistré");
    reader.readAsDataURL(file);
  };
  const removeLogo = () => changeLogo(() => api.clients.removeLogo(c.id), "Logo retiré");

  // Fiche créée par un assistant connecté : l'utilisateur la confirme ici.
  const reviewNotice = clientReviewNotice(c);
  const confirmReview = () => changeLogo(() => api.clients.review(c.id), "Fiche vérifiée");

  const handleDelete = async () => {
    await onDelete(c.id);
    go("clients");
    toast("Client supprimé");
  };

  return (
    <div className="otb-page">
      <div className="otb-page__toolbar">
        <Button variant="ghost" iconLeft={<ChevronLeft />} onClick={() => go("clients")}>Clients</Button>
      </div>

      {reviewNotice && (
        <div role="status" className="rounded-xl px-4 py-3 text-[13px] flex flex-wrap items-center gap-3 mb-4"
          style={{ background: "var(--amber-soft)", color: "var(--text-body)" }}>
          <AlertTriangle size={16} style={{ flexShrink: 0, color: "var(--amber)" }} />
          <span style={{ flex: 1, minWidth: 240 }}>
            <strong style={{ color: "var(--text-strong)" }}>Fiche à vérifier.</strong>{" "}{reviewNotice}
          </span>
          <span className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>Corriger</Button>
            <Button size="sm" onClick={confirmReview}>J'ai vérifié cette fiche</Button>
          </span>
        </div>
      )}

      <Card className="otb-profile-card">
        <div className="otb-profile-card__top">
          <ClientLogo name={c.name} src={c.logoUrl} size={56} />
          <input ref={logoInput} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={uploadLogo} />
          <div className="flex-1 min-w-0">
            <div className="otb-client-profile__name">{c.name}</div>
            <div className="otb-client-meta">
              {[c.isIndividual && "Particulier", c.type, c.city].filter(Boolean).join(" · ") || "Client"}
            </div>
            {c.logoSource === "site" && c.logoDomain && (
              <div className="otb-client-meta otb-client-meta--logo">Logo trouvé sur {c.logoDomain}</div>
            )}
          </div>
          <div className="otb-profile-actions">
            <Button iconLeft={<FilePlus2 />} onClick={() => go("devis-new", null, { clientId: c.id })}>Nouveau devis</Button>
            <Button variant="secondary" iconLeft={<ReceiptText />} onClick={() => go("facture-new", null, { clientId: c.id })}>Nouvelle facture</Button>
            <RowActionsMenu label={`Actions pour ${c.name}`} actions={[
              { label: "Modifier le client", icon: Pencil, onSelect: () => setEditing(true) },
              ...(c.isIndividual ? [] : [{ label: "Chercher le logo", icon: Search, onSelect: searchLogo }]),
              { label: "Importer un logo", icon: Upload, onSelect: () => logoInput.current?.click() },
              ...(c.logoUrl ? [{ label: "Retirer le logo", icon: ImageOff, onSelect: removeLogo }] : []),
              { label: "Supprimer", icon: Trash2, danger: true, onSelect: () => setConfirm(true) },
            ]} />
          </div>
        </div>

        <div className="otb-profile-stats otb-profile-stats--4">
          <Stat label="Encaissé" value={<Money>{formatAmounts(stats.paid, currency)}</Money>} />
          <Stat label="À encaisser" value={<Money>{formatAmounts(stats.outstanding, currency)}</Money>} tone={hasAmount(stats.outstanding) ? "warning" : undefined} />
          <Stat label="En retard" value={<Money>{formatAmounts(stats.overdue, currency)}</Money>} tone={stats.overdueCount ? "danger" : undefined}
            hint={stats.overdueCount ? plural(stats.overdueCount, "facture") : undefined} />
          <Stat label="Devis en cours" value={stats.openQuoteCount}
            hint={stats.openQuoteCount ? formatAmounts(stats.openQuotes, currency) : undefined} />
        </div>
      </Card>

      <div className="otb-client-detail-grid">
        <Card title={<span className="otb-history-title"><User size={16} /> Coordonnées</span>} className="otb-contact-card">
          <ContactLine icon={User} label="Contact">{c.contact}</ContactLine>
          <ContactLine icon={Mail} label="Email">{c.email && <a href={`mailto:${c.email}`}>{c.email}</a>}</ContactLine>
          <ContactLine icon={Globe} label="Site web">{c.website && <a href={/^https?:/i.test(c.website) ? c.website : `https://${c.website}`} target="_blank" rel="noreferrer noopener">{c.website.replace(/^https?:\/\//i, "").replace(/\/$/, "")}</a>}</ContactLine>
          <ContactLine icon={Phone} label="Téléphone">{c.phone && <a href={`tel:${c.phone.replace(/\s+/g, "")}`}>{c.phone}</a>}</ContactLine>
          <ContactLine icon={MapPin} label="Adresse">{address.length > 0 && address.map((l) => <div key={l}>{l}</div>)}</ContactLine>
          <ContactLine icon={Building2} label="Identification">
            {[c.legalForm, c.siret || c.registryNumber, c.vatNumber && `TVA ${c.vatNumber}`].filter(Boolean).join(" · ")}
          </ContactLine>
          {!c.contact && !c.email && !c.phone && !c.website && address.length === 0 && (
            <p className="otb-contact-card__empty">Aucune coordonnée. <button type="button" onClick={() => setEditing(true)}>Compléter la fiche</button></p>
          )}
        </Card>

        <div className="grid gap-4 min-w-0">
          {historyError && <p role="alert">{historyError}</p>}
          <Card padding="none" title={<span className="otb-history-title"><FileText size={16} /> Devis</span>}>
            {cd.length ? cd.map((d) => (
              <HistoryRow key={d.id} kind="devis" doc={d} factures={factures} onOpen={() => go("devis-edit", d.id)} />
            )) : (
              <EmptyState icon={FileText} title="Aucun devis" description="Créez un devis pour ce client."
                action={<Button size="sm" iconLeft={<FilePlus2 />} onClick={() => go("devis-new", null, { clientId: c.id })}>Nouveau devis</Button>} />
            )}
            {history.devisCursor && <Button disabled={loadingHistory} onClick={() => moreHistory("devis")}>Charger les devis suivants</Button>}
          </Card>

          <Card padding="none" title={<span className="otb-history-title"><ReceiptText size={16} /> Factures</span>}>
            {cf.length ? cf.map((f) => (
              <HistoryRow key={f.id} kind="factures" doc={f} factures={factures} onOpen={() => go("facture-edit", f.id)} />
            )) : (
              <EmptyState icon={ReceiptText} title="Aucune facture" description="Les factures de ce client apparaîtront ici." />
            )}
            {history.facturesCursor && <Button disabled={loadingHistory} onClick={() => moreHistory("factures")}>Charger les factures suivantes</Button>}
          </Card>
        </div>
      </div>

      {editing && <ClientModal initial={c} onClose={() => setEditing(false)} onSave={handleUpdate} defaultCountry={user.countryCode} />}
      {confirm && <ConfirmModal title="Supprimer le client" message={`Supprimer "${c.name}" ? Cette action est irréversible.`}
        onCancel={() => setConfirm(false)} onConfirm={handleDelete} />}
    </div>
  );
}

