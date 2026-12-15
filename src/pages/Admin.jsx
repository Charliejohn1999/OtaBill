import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Users, UserPlus, UserCheck, UserX, FileText, ReceiptText, Sparkles,
  Building2, Search, ChevronLeft, ChevronRight, ShieldCheck, RefreshCw,
} from "lucide-react";
import { StatCard, Card, Button, Input, Select, Badge } from "../design-system";
import { EmptyState } from "../components/ListFoundations";
import { DialogShell } from "../components/DialogShell";
import { AdminSecondFactorGate, AdminSecurityBar } from "../components/AdminSecondFactor";
import { api } from "../utils/api";
import { auditActionIsAlert, auditActionLabel } from "../utils/adminAudit";
import { systemHealthRows } from "../utils/systemHealth";

const ADMIN_CSS_ID = "otb-admin-css";
const ADMIN_CSS = `
.otb-admin__stats{ display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:14px; margin-bottom:20px; }
@media (max-width:1100px){ .otb-admin__stats{ grid-template-columns:repeat(2, minmax(0, 1fr)); } }
@media (max-width:560px){ .otb-admin__stats{ grid-template-columns:1fr; } }

.otb-admin__filters{ display:flex; flex-wrap:wrap; align-items:center; gap:10px; margin-bottom:14px; }
.otb-admin__search{ flex:1; min-width:220px; max-width:360px; }
.otb-admin__status{ width:180px; }

.otb-admin__table-wrap{ overflow-x:auto; }
.otb-admin__table{ width:100%; border-collapse:collapse; font-size:var(--fs-body-sm); }
.otb-admin__table th{ text-align:left; font-weight:var(--fw-medium); color:var(--text-muted);
  font-size:var(--fs-caption); text-transform:uppercase; letter-spacing:.04em;
  padding:10px 8px; border-bottom:1px solid var(--border); white-space:nowrap; vertical-align:bottom; }
.otb-admin__table th.otb-admin__wrap{ white-space:normal; }
.otb-admin__table td{ padding:12px 8px; border-bottom:1px solid var(--border); color:var(--text-body); vertical-align:middle; }
.otb-admin__table tr:last-child td{ border-bottom:none; }
.otb-admin__table tbody tr:hover{ background:var(--surface-sunken); }
.otb-admin__user{ display:flex; flex-direction:column; gap:2px; min-width:0; }
.otb-admin__user-name{ font-weight:var(--fw-medium); color:var(--text-strong); }
.otb-admin__user-email{ color:var(--text-muted); font-size:var(--fs-caption); }
.otb-admin__num{ font-family:var(--font-mono); font-variant-numeric:tabular-nums; }
.otb-admin__muted{ color:var(--text-subtle); }

.otb-admin__pager{ display:flex; align-items:center; justify-content:space-between; gap:12px;
  padding-top:14px; flex-wrap:wrap; }
.otb-admin__pager-info{ font-size:var(--fs-body-sm); color:var(--text-muted); }
.otb-admin__pager-controls{ display:flex; align-items:center; gap:8px; }

.otb-admin__error{ display:flex; align-items:center; justify-content:space-between; gap:12px;
  padding:14px 16px; border-radius:var(--radius-md); background:var(--danger-subtle);
  color:var(--danger-fg); font-size:var(--fs-body-sm); margin-bottom:14px; }
.otb-admin__state{ padding:36px 16px; text-align:center; color:var(--text-muted); font-size:var(--fs-body-sm); }
`;

const LIMIT = 25;

function useAdminCss() {
  useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(ADMIN_CSS_ID)) return;
    const s = document.createElement("style");
    s.id = ADMIN_CSS_ID;
    s.textContent = ADMIN_CSS;
    document.head.appendChild(s);
  }, []);
}

function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

// Usage du compte : e-mails de documents du jour, puis messages d'Otarie du
// mois et coût estimé en dollars. Une seule colonne, pour que le tableau
// tienne sur un écran de 1280 px.
function UsageCell({ usage }) {
  const emails = usage?.emailsToday || 0;
  const messages = usage?.aiMessagesMonth || 0;
  if (!emails && !messages) return <span className="otb-admin__muted">—</span>;
  const cost = usage.aiEstimatedCostUsdMonth > 0 ? ` · ${usage.aiEstimatedCostUsdMonth.toFixed(2).replace(".", ",")} $` : "";
  return (
    <div className="otb-admin__user">
      <span>{emails ? `${emails} e-mail${emails > 1 ? "s" : ""} ce jour` : "Aucun e-mail ce jour"}</span>
      {messages > 0 && <span className="otb-admin__user-email">Otarie : {messages} msg{cost}</span>}
    </div>
  );
}

const AUDIT_LIMIT = 20;
const auditMoment = new Intl.DateTimeFormat("fr-CH", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

// Journal de l'administration : qui a fait quoi, sur quel compte, et d'où.
// `reloadKey` change après une action de cette page, pour la faire apparaître.
function AuditLog({ reloadKey }) {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setError("");
    api.admin.auditLog({ page, limit: AUDIT_LIMIT })
      .then((result) => { if (!cancelled) setData(result); })
      .catch((err) => { if (!cancelled) setError(err.message || "Impossible de charger le journal."); });
    return () => { cancelled = true; };
  }, [page, reloadKey]);

  const items = data?.items || [];
  const totalPages = data?.totalPages || 0;

  return (
    <Card className="otb-alog">
      <div className="otb-alog__head">
        <h3 className="otb-alog__title">Journal de l'administration</h3>
        {data && <span className="otb-alog__count">{data.total} ligne{data.total > 1 ? "s" : ""}</span>}
      </div>
      {error ? (
        <div className="otb-admin__state">{error}</div>
      ) : !data ? (
        <div className="otb-admin__state">Chargement…</div>
      ) : (
        <div className="otb-admin__table-wrap">
          <table className="otb-admin__table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Action</th>
                <th>Compte visé</th>
                <th className="otb-alog__optional">Administrateur</th>
                <th className="otb-alog__optional">Adresse IP</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => {
                const alert = auditActionIsAlert(row.action);
                return (
                  <tr key={row.id}>
                    <td className="otb-alog__date">{auditMoment.format(new Date(row.createdAt))}</td>
                    <td>
                      <span className={"otb-alog__action" + (alert ? " otb-alog__action--alert" : "")}>
                        {alert && <span className="otb-alog__dot" aria-hidden="true" />}
                        {auditActionLabel(row.action)}
                      </span>
                    </td>
                    <td>{row.targetEmail || <span className="otb-admin__muted">—</span>}</td>
                    <td className="otb-alog__optional">{row.adminEmail}</td>
                    <td className="otb-alog__optional"><span className="otb-alog__mono">{row.metadata?.ip || "—"}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {totalPages > 1 && (
        <div className="otb-admin__pager">
          <span className="otb-admin__pager-info">Page {page} sur {totalPages}</span>
          <div className="otb-admin__pager-controls">
            <Button variant="ghost" size="sm" iconLeft={<ChevronLeft />} disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              Précédent
            </Button>
            <Button variant="ghost" size="sm" iconRight={<ChevronRight />} disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
              Suivant
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

// L'administration ne s'affiche qu'une fois la double authentification
// validée sur cette session (voir AdminSecondFactor.jsx).
// Sauvegardes et place prise par les fichiers : ce que l'administrateur lit
// sans ouvrir de session sur le serveur. Les mêmes contrôles lui écrivent
// par e-mail quand une sauvegarde prend du retard.
function SystemHealth({ reloadKey }) {
  const [system, setSystem] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setError("");
    api.admin.system()
      .then((data) => { if (!cancelled) setSystem(data); })
      .catch((err) => { if (!cancelled) setError(err.message || "État du serveur indisponible."); });
    return () => { cancelled = true; };
  }, [reloadKey]);

  const rows = system ? systemHealthRows(system) : [];
  return (
    <Card className="otb-asys">
      <div className="otb-alog__head">
        <h3 className="otb-alog__title">Sauvegardes et stockage</h3>
      </div>
      {error ? (
        <div className="otb-admin__state">{error}</div>
      ) : !system ? (
        <div className="otb-admin__state">Chargement…</div>
      ) : (
        <>
          {!system.backups.monitored && (
            <p className="otb-asys__note">Les sauvegardes ne sont pas surveillées sur cette installation : elle ne tourne pas avec Docker Compose.</p>
          )}
          <ul className="otb-asys__list">
            {rows.map((row) => (
              <li key={row.key} className="otb-asys__row">
                <div className="otb-asys__what">
                  <span className="otb-asys__name">{row.name}</span>
                  <span className="otb-asys__detail">{row.detail}</span>
                </div>
                <span className="otb-st" data-tone={row.tone}>{row.label}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

export function Admin({ user, toast }) {
  useAdminCss();
  return (
    <AdminSecondFactorGate user={user} toast={toast}>
      {(security) => <AdminContent user={user} toast={toast} security={security} />}
    </AdminSecondFactorGate>
  );
}

function AdminContent({ user, toast, security }) {

  const [stats, setStats] = useState(null);
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [acting, setActing] = useState(false);
  const [auditKey, setAuditKey] = useState(0);
  const refreshSecurity = security.refresh;

  const debounceRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, u] = await Promise.all([
        api.admin.stats(),
        api.admin.users({ page, limit: LIMIT, search, status }),
      ]);
      setStats(s);
      setData(u);
    } catch (err) {
      // Validation échue (douze heures) pendant que la page était ouverte :
      // on revient à la saisie du code.
      if (String(err.code || "").startsWith("ADMIN_SECOND_FACTOR")) {
        refreshSecurity();
        return;
      }
      setError(err.message || "Impossible de charger les données d'administration.");
    } finally {
      setLoading(false);
    }
  }, [page, search, status, refreshSecurity]);

  // La page ne charge ses données que lorsqu'elle est affichée (montée).
  useEffect(() => { load(); }, [load]);

  // Recherche : on attend une courte pause de frappe avant de relancer.
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 400);
    return () => clearTimeout(debounceRef.current);
  }, [searchInput]);

  const onStatusFilter = (value) => {
    setPage(1);
    setStatus(value);
  };

  const askToggle = (row) => {
    const next = row.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setConfirm({ id: row.id, name: row.name, current: row.status, next });
  };

  const doToggle = async () => {
    if (!confirm) return;
    setActing(true);
    try {
      await api.admin.updateUserStatus(confirm.id, confirm.next);
      toast(
        confirm.next === "SUSPENDED"
          ? `Compte de ${confirm.name} suspendu`
          : `Compte de ${confirm.name} réactivé`,
      );
      setConfirm(null);
      setAuditKey((key) => key + 1);
      await load();
    } catch (err) {
      if (String(err.code || "").startsWith("ADMIN_SECOND_FACTOR")) {
        setConfirm(null);
        refreshSecurity();
        return;
      }
      toast("Erreur : " + (err.message || "Action impossible"));
    } finally {
      setActing(false);
    }
  };

  const items = data?.items || [];
  const total = data?.total || 0;
  const totalPages = data?.totalPages || 0;

  return (
    <div className="otb-page">
      <div className="otb-page__toolbar">
        <div className="otb-page__meta" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <ShieldCheck size={16} style={{ color: "var(--brand-fg)" }} />
          Administration des utilisateurs
        </div>
        <Button variant="secondary" size="sm" iconLeft={<RefreshCw />} onClick={load} disabled={loading}>
          Actualiser
        </Button>
      </div>

      <div className="otb-admin__stats">
        <StatCard label="Utilisateurs" value={stats ? stats.totalUsers : "—"} icon={<Users />} sub="Total des comptes" />
        <StatCard label="Nouveaux (7 jours)" value={stats ? stats.newUsers : "—"} icon={<UserPlus />} sub="Inscriptions récentes" />
        <StatCard label="Actifs" value={stats ? stats.activeUsers : "—"} icon={<UserCheck />} sub="Comptes actifs" />
        <StatCard label="Suspendus" value={stats ? stats.suspendedUsers : "—"} icon={<UserX />} sub="Comptes bloqués" />
        <StatCard label="Clients" value={stats ? stats.totalClients : "—"} icon={<Building2 />} sub="Toutes fiches" />
        <StatCard label="Devis" value={stats ? stats.totalDevis : "—"} icon={<FileText />} sub="Tous documents" />
        <StatCard label="Factures" value={stats ? stats.totalFactures : "—"} icon={<ReceiptText />} sub="Tous documents" />
        <StatCard label="Brouillons IA" value={stats ? stats.totalAiDrafts : "—"} icon={<Sparkles />} sub="Générés par Otarie IA" />
      </div>

      {error && (
        <div className="otb-admin__error">
          <span>{error}</span>
          <Button variant="ghost" size="sm" onClick={load}>Réessayer</Button>
        </div>
      )}

      <SystemHealth reloadKey={auditKey} />

      <Card>
        <div className="otb-admin__filters">
          <div className="otb-admin__search">
            <Input
              size="sm"
              iconLeft={<Search size={16} />}
              placeholder="Rechercher par nom, email ou entreprise"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <div className="otb-admin__status">
            <Select size="sm" value={status} onChange={(e) => onStatusFilter(e.target.value)}>
              <option value="">Tous les statuts</option>
              <option value="ACTIVE">Actifs</option>
              <option value="SUSPENDED">Suspendus</option>
            </Select>
          </div>
        </div>

        {loading ? (
          <div className="otb-admin__state">Chargement…</div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Aucun utilisateur"
            description={search || status ? "Aucun résultat pour ces critères." : "Aucun compte n'a encore été créé."}
          />
        ) : (
          <div className="otb-admin__table-wrap">
            <table className="otb-admin__table">
              <thead>
                <tr>
                  <th>Utilisateur</th>
                  <th>Entreprise</th>
                  <th>Statut</th>
                  <th>Inscription</th>
                  <th className="otb-admin__wrap">Dernière connexion</th>
                  <th className="otb-admin__num">Clients</th>
                  <th className="otb-admin__num">Devis</th>
                  <th className="otb-admin__num">Factures</th>
                  <th title="E-mails de documents envoyés aujourd'hui, messages envoyés à Otarie ce mois-ci et coût estimé">Usage</th>
                  <th style={{ textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => {
                  const suspended = row.status === "SUSPENDED";
                  const isSelf = row.id === user?.id;
                  return (
                    <tr key={row.id}>
                      <td>
                        <div className="otb-admin__user">
                          <span className="otb-admin__user-name">
                            {row.name}
                            {row.role === "ADMIN" && (
                              <Badge variant="brand" size="sm" style={{ marginLeft: 6 }}>Admin</Badge>
                            )}
                          </span>
                          <span className="otb-admin__user-email">{row.email}</span>
                        </div>
                      </td>
                      <td>{row.company || <span className="otb-admin__muted">—</span>}</td>
                      <td>
                        <Badge variant={suspended ? "danger" : "success"} size="sm" dot>
                          {suspended ? "Suspendu" : "Actif"}
                        </Badge>
                      </td>
                      <td>{formatDate(row.createdAt)}</td>
                      <td>{formatDate(row.lastLoginAt)}</td>
                      <td className="otb-admin__num">{row.counts.clients}</td>
                      <td className="otb-admin__num">{row.counts.devis}</td>
                      <td className="otb-admin__num">{row.counts.factures}</td>
                      <td
                        title={row.usage?.aiMessagesMonth
                          ? `Otarie : ${row.usage.aiMessagesToday} message(s) aujourd'hui · ${row.usage.webSearchesMonth} recherche(s) web ce mois`
                          : undefined}
                      >
                        <UsageCell usage={row.usage} />
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <Button
                          variant={suspended ? "secondary" : "danger"}
                          size="sm"
                          disabled={isSelf}
                          title={isSelf ? "Vous ne pouvez pas modifier votre propre compte" : undefined}
                          onClick={() => askToggle(row)}
                        >
                          {suspended ? "Réactiver" : "Suspendre"}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && totalPages > 1 && (
          <div className="otb-admin__pager">
            <span className="otb-admin__pager-info">
              {total} utilisateur{total > 1 ? "s" : ""} · page {page} sur {totalPages}
            </span>
            <div className="otb-admin__pager-controls">
              <Button
                variant="ghost"
                size="sm"
                iconLeft={<ChevronLeft />}
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Précédent
              </Button>
              <Button
                variant="ghost"
                size="sm"
                iconRight={<ChevronRight />}
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Suivant
              </Button>
            </div>
          </div>
        )}
      </Card>

      <AuditLog reloadKey={auditKey} />
      <AdminSecurityBar security={security} toast={toast} />

      {confirm && (
        <DialogShell
          open
          onClose={() => (acting ? null : setConfirm(null))}
          title={confirm.next === "SUSPENDED" ? "Suspendre ce compte" : "Réactiver ce compte"}
          width={420}
          footer={
            <>
              <Button variant="ghost" onClick={() => setConfirm(null)} disabled={acting}>
                Annuler
              </Button>
              <Button
                variant={confirm.next === "SUSPENDED" ? "danger" : "primary"}
                onClick={doToggle}
                loading={acting}
              >
                {confirm.next === "SUSPENDED" ? "Suspendre" : "Réactiver"}
              </Button>
            </>
          }
        >
          <p style={{ color: "var(--text-muted)", fontSize: "var(--fs-body-sm, 13px)" }}>
            {confirm.next === "SUSPENDED"
              ? `Le compte de ${confirm.name} ne pourra plus se connecter tant qu'il restera suspendu.`
              : `Le compte de ${confirm.name} pourra de nouveau se connecter.`}
          </p>
        </DialogShell>
      )}
    </div>
  );
}
