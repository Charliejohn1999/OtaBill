import React, { useState, useEffect, useRef, useCallback } from "react";
import { Search, User, FileText, Receipt, Plus, Sparkles, X, Loader2 } from "lucide-react";
import { api } from "../utils/api";
import { money } from "../utils";
import { Badge } from "./primitives";
import { getInvoiceDisplayStatus } from "../utils/invoiceActions";

function useDebounce(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function SearchPanel({ go, onClose }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(true);
  const inputRef = useRef(null);
  const panelRef = useRef(null);
  const debounced = useDebounce(query, 250);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!debounced || debounced.length < 2) {
      setResults(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    api.search(debounced).then((data) => {
      if (!cancelled) setResults(data);
    }).catch(() => {
      if (!cancelled) setResults({ clients: [], devis: [], factures: [] });
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [debounced]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    const onClick = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) onClose();
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [onClose]);

  const navigate = useCallback((view, id) => {
    go(view, id);
    onClose();
  }, [go, onClose]);

  const showQuickActions = query.length < 2 && !results;
  const hasResults = results && (results.clients.length || results.devis.length || results.factures.length);
  const noResults = results && !hasResults;

  return (
    <div className="otb-search-overlay">
      <div className="otb-search-panel" ref={panelRef}>
        <div className="otb-search-panel__input-row">
          <Search size={16} className="otb-search-panel__icon" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher clients, devis, factures…"
            className="otb-search-panel__input"
            autoComplete="off"
          />
          {loading && <Loader2 size={16} className="otb-search-panel__spinner" />}
          {query && !loading && (
            <button className="otb-search-panel__clear" onClick={() => setQuery("")}>
              <X size={14} />
            </button>
          )}
          <kbd className="otb-search-panel__kbd">Esc</kbd>
        </div>

        <div className="otb-search-panel__body">
          {showQuickActions && (
            <div className="otb-search-panel__section">
              <div className="otb-search-panel__section-title">Actions rapides</div>
              <button className="otb-search-panel__item" onClick={() => navigate("clients")}>
                <span className="otb-search-panel__item-icon" data-kind="action"><Plus size={14} /></span>
                <span className="otb-search-panel__item-text">Créer un client</span>
              </button>
              <button className="otb-search-panel__item" onClick={() => navigate("devis-new")}>
                <span className="otb-search-panel__item-icon" data-kind="action"><Plus size={14} /></span>
                <span className="otb-search-panel__item-text">Créer un devis</span>
              </button>
              <button className="otb-search-panel__item" onClick={() => navigate("facture-new")}>
                <span className="otb-search-panel__item-icon" data-kind="action"><Plus size={14} /></span>
                <span className="otb-search-panel__item-text">Créer une facture</span>
              </button>
              <button className="otb-search-panel__item" onClick={() => navigate("assistant")}>
                <span className="otb-search-panel__item-icon" data-kind="ai"><Sparkles size={14} /></span>
                <span className="otb-search-panel__item-text">Demander à Otarie IA</span>
              </button>
            </div>
          )}

          {noResults && (
            <div className="otb-search-panel__empty">
              Aucun résultat pour « {query} »
            </div>
          )}

          {results && results.clients.length > 0 && (
            <div className="otb-search-panel__section">
              <div className="otb-search-panel__section-title">Clients</div>
              {results.clients.map((c) => (
                <button key={c.id} className="otb-search-panel__item" onClick={() => navigate("client", c.id)}>
                  <span className="otb-search-panel__item-icon" data-kind="client"><User size={14} /></span>
                  <span className="otb-search-panel__item-text">{c.name}</span>
                  {c.city && <span className="otb-search-panel__item-meta">{c.city}</span>}
                </button>
              ))}
            </div>
          )}

          {results && results.devis.length > 0 && (
            <div className="otb-search-panel__section">
              <div className="otb-search-panel__section-title">Devis liés</div>
              {results.devis.map((d) => (
                <button key={d.id} className="otb-search-panel__item" onClick={() => navigate("devis-edit", d.id)}>
                  <span className="otb-search-panel__item-icon" data-kind="devis"><FileText size={14} /></span>
                  <div className="otb-search-panel__item-content">
                    <span className="otb-search-panel__item-number">{d.number}</span>
                    <span className="otb-search-panel__item-text">{d.client?.name || "—"}</span>
                  </div>
                  <span className="otb-search-panel__item-amount">{money(d.amount, d.currency)}</span>
                  <Badge kind={d.status}>{d.status}</Badge>
                </button>
              ))}
            </div>
          )}

          {results && results.factures.length > 0 && (
            <div className="otb-search-panel__section">
              <div className="otb-search-panel__section-title">Factures liées</div>
              {results.factures.map((f) => {
                const displayStatus = getInvoiceDisplayStatus(f);
                return (
                  <button key={f.id} className="otb-search-panel__item" onClick={() => navigate("facture-edit", f.id)}>
                    <span className="otb-search-panel__item-icon" data-kind="facture"><Receipt size={14} /></span>
                    <div className="otb-search-panel__item-content">
                      <span className="otb-search-panel__item-number">{f.number}</span>
                      <span className="otb-search-panel__item-text">{f.client?.name || "—"}</span>
                    </div>
                    <span className="otb-search-panel__item-amount">{money(f.amount, f.currency)}</span>
                    <Badge kind={displayStatus}>{displayStatus}</Badge>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
