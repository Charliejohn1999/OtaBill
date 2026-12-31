import React, { useEffect, useRef, useState } from "react";
import { Building2, Check, Loader2, Search, UserPlus, X } from "lucide-react";
import { Btn, InputField, selStyle, Switch } from "../components/primitives";
import { DialogShell } from "../components/DialogShell";
import { uid } from "../utils";
import { api } from "../utils/api";
import { TEXT_LIMITS } from "../utils/fieldLimits";
import { ClientLogo } from "../components/ClientLogo";
import { countryName, FREQUENT_COUNTRY_CODES, ISO_COUNTRIES, normalizeCountryCode } from "../data/countries";

const COUNTRIES = [
  { value: "FR", label: "France" },
  { value: "CH", label: "Suisse" },
];

// defaultCountry : pays de facturation du compte, pour ouvrir le bon registre.
export function ClientModal({ onClose, onSave, initial, saving = false, defaultCountry = "CH" }) {
  const [name, setName] = useState(initial?.name || "");
  const [contact, setContact] = useState(initial?.contact || "");
  const [phone, setPhone] = useState(initial?.phone || "");
  const [email, setEmail] = useState(initial?.email || "");
  const [website, setWebsite] = useState(initial?.website || "");
  const [address, setAddress] = useState(initial?.address || "");
  const [postalCode, setPostalCode] = useState(initial?.postalCode || "");
  const [city, setCity] = useState(initial?.city || "");
  // Pays : code ISO choisi dans la liste. Un ancien texte libre reconnu
  // (« Belgique ») retrouve son code ; un texte non reconnu reste proposé tel
  // quel, avec une invitation à choisir. Nouveau client : pays du compte.
  const initialCountry = (initial?.country || "").trim();
  const unknownCountry = initialCountry && !normalizeCountryCode(initialCountry) ? initialCountry : "";
  const [country, setCountry] = useState(initial ? normalizeCountryCode(initialCountry) || initialCountry : normalizeCountryCode(defaultCountry) || "");
  const [siret, setSiret] = useState(initial?.siret || "");
  const [vatNumber, setVatNumber] = useState(initial?.vatNumber || "");
  const [type, setType] = useState(initial?.type || "");
  // Personne privée : OtaBill ne cherche ni son site ni son logo sur le web.
  const [isIndividual, setIsIndividual] = useState(Boolean(initial?.isIndividual));
  const [companyName, setCompanyName] = useState(initial?.companyName || initial?.name || "");
  const [addressLine1, setAddressLine1] = useState(initial?.addressLine1 || initial?.address || "");
  const [addressLine2, setAddressLine2] = useState(initial?.addressLine2 || "");
  const [registryNumber, setRegistryNumber] = useState(initial?.registryNumber || "");
  const [establishmentNumber, setEstablishmentNumber] = useState(initial?.establishmentNumber || initial?.siret || "");
  const [legalForm, setLegalForm] = useState(initial?.legalForm || "");
  const [registrySource, setRegistrySource] = useState(initial?.registrySource || "");
  const [registryExternalId, setRegistryExternalId] = useState(initial?.registryExternalId || "");
  const [registryFetchedAt, setRegistryFetchedAt] = useState(initial?.registryFetchedAt || "");
  const [registryCountry, setRegistryCountry] = useState(["CH", "FR"].includes(normalizeCountryCode(initialCountry)) ? normalizeCountryCode(initialCountry) : defaultCountry === "FR" ? "FR" : "CH");
  const [registryQuery, setRegistryQuery] = useState("");
  const [registryResults, setRegistryResults] = useState([]);
  const [registryLoading, setRegistryLoading] = useState(false);
  const [registryMessage, setRegistryMessage] = useState("");
  const [activeResult, setActiveResult] = useState(0);
  const abortRef = useRef(null);
  // Nom de l'entreprise choisie, recopié dans le champ de recherche : il ne
  // doit pas relancer une recherche (la liste se rouvrait après la sélection).
  const selectedQueryRef = useRef(null);

  useEffect(() => {
    if (initial) return;
    const q = registryQuery.trim();
    // Garde le message « Entreprise sélectionnée » affiché.
    if (q === selectedQueryRef.current) return;
    if (q.length < 2) {
      abortRef.current?.abort();
      setRegistryResults([]);
      setRegistryLoading(false);
      setRegistryMessage("");
      return;
    }

    const timer = setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setRegistryLoading(true);
      setRegistryMessage("");
      api.companyRegistry.search({ country: registryCountry, q, signal: controller.signal })
        .then((results) => {
          setRegistryResults(results);
          setActiveResult(0);
          if (!results.length) setRegistryMessage("Aucune entreprise trouvée. Vous pouvez saisir les informations manuellement.");
        })
        .catch((error) => {
          if (controller.signal.aborted) return;
          setRegistryResults([]);
          setRegistryMessage(error.message || "Recherche indisponible. Saisie manuelle possible.");
        })
        .finally(() => {
          if (!controller.signal.aborted) setRegistryLoading(false);
        });
    }, 350);

    return () => clearTimeout(timer);
  }, [initial, registryCountry, registryQuery]);

  useEffect(() => () => abortRef.current?.abort(), []);

  // Site web : tant que le champ est vide, OtaBill cherche le site de
  // l'entreprise à partir de son nom et le propose ; l'utilisateur confirme.
  const [siteHint, setSiteHint] = useState(null);
  const [siteSearching, setSiteSearching] = useState(false);
  const dismissedSites = useRef(new Set());
  const siteResults = useRef(new Map());
  useEffect(() => {
    const query = name.trim();
    setSiteHint(null);
    if (isIndividual || website.trim() || query.length < 3) { setSiteSearching(false); return undefined; }
    const show = (found) => { if (found?.domain && !dismissedSites.current.has(found.domain)) setSiteHint(found); };
    // Déjà cherché pendant cette saisie : réponse immédiate.
    const key = [query.toLowerCase(), email.trim().toLowerCase(), country.trim() || defaultCountry].join("|");
    if (siteResults.current.has(key)) { setSiteSearching(false); show(siteResults.current.get(key)); return undefined; }
    const controller = new AbortController();
    setSiteSearching(true);
    const timer = setTimeout(() => {
      api.clients.suggestSite({ name: query, email: email.trim(), country: country.trim() || defaultCountry, signal: controller.signal })
        .then((found) => { siteResults.current.set(key, found); show(found); })
        .catch(() => {})
        .finally(() => { if (!controller.signal.aborted) setSiteSearching(false); });
    }, 450);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [name, email, country, website, defaultCountry, isIndividual]);

  const applyCompany = async (result) => {
    abortRef.current?.abort();
    setRegistryLoading(true);
    setRegistryMessage("");
    try {
      const full = await api.companyRegistry.get({ country: result.country, externalId: result.externalId });
      const company = full || result;
      const companyAddress = company.address || {};
      setName(company.legalName || "");
      setCompanyName(company.legalName || "");
      setCountry(normalizeCountryCode(company.address?.country) || normalizeCountryCode(company.country) || "");
      setAddress(companyAddress.street || "");
      setAddressLine1(companyAddress.street || "");
      setPostalCode(companyAddress.postalCode || "");
      setCity(companyAddress.city || "");
      setSiret(company.establishmentNumber || "");
      setRegistryNumber(company.registryNumber || "");
      setEstablishmentNumber(company.establishmentNumber || "");
      setVatNumber(company.vatNumber || "");
      setLegalForm(company.legalForm || "");
      setRegistrySource(company.source || "");
      setRegistryExternalId(company.externalId || "");
      setRegistryFetchedAt(new Date().toISOString());
      setType(company.legalForm || type);
      setRegistryResults([]);
      selectedQueryRef.current = (company.legalName || "").trim();
      setRegistryQuery(company.legalName || "");
      setRegistryMessage("Entreprise sélectionnée. Vous pouvez modifier les champs avant enregistrement.");
    } catch (error) {
      setRegistryMessage(error.message || "Impossible de charger la fiche. Saisie manuelle possible.");
    } finally {
      setRegistryLoading(false);
    }
  };

  const handleSearchKeyDown = (event) => {
    if (!registryResults.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveResult((idx) => Math.min(idx + 1, registryResults.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveResult((idx) => Math.max(idx - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      applyCompany(registryResults[activeResult]);
    } else if (event.key === "Escape") {
      setRegistryResults([]);
    }
  };

  const save = async () => {
    if (!name.trim()) return;
    await onSave({
      id: initial?.id || "c" + uid(),
      name: name.trim(), companyName: companyName.trim() || name.trim(),
      contact: contact.trim(), phone: phone.trim(),
      email: email.trim(), website: website.trim(), address: address.trim() || addressLine1.trim(),
      addressLine1: addressLine1.trim() || address.trim(), addressLine2: addressLine2.trim(),
      postalCode: postalCode.trim(), city: city.trim(), country: country.trim(),
      siret: siret.trim(), registryNumber: registryNumber.trim(),
      establishmentNumber: establishmentNumber.trim() || siret.trim(),
      vatNumber: vatNumber.trim(), legalForm: legalForm.trim(),
      registrySource: registrySource.trim(), registryExternalId: registryExternalId.trim(),
      registryFetchedAt: registryFetchedAt || null, type: type.trim(),
      isIndividual,
      color: initial?.color || null,
    });
  };

  return (
    <DialogShell
      open
      onClose={onClose}
      title={initial ? "Modifier le client" : "Nouveau client"}
      width={680}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>Annuler</Btn>
          <Btn icon={Check} onClick={save} disabled={!name.trim() || saving}>Enregistrer</Btn>
        </>
      }
    >
      <div className="mb-4 rounded-2xl p-4" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
        <div className="flex items-center gap-3">
          <div className="grid place-items-center w-10 h-10 rounded-xl shrink-0" style={{ background: "var(--accent)", color: "var(--bg-app)", boxShadow: "0 12px 28px rgba(91, 87, 224, .28)" }}>
            <UserPlus size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold" style={{ color: "var(--text)" }}>
              {initial ? "Informations client" : "Créer un client sans quitter l’éditeur"}
            </div>
            <div className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
              Les coordonnées seront réutilisées sur vos devis et factures.
            </div>
          </div>
        </div>
      </div>
      {!initial && (
        <div className="mb-4 rounded-2xl p-4" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
          <div className="flex items-center gap-2 mb-3">
            <Building2 size={15} style={{ color: "var(--accent)" }} />
            <div className="text-sm font-semibold" style={{ color: "var(--text)" }}>Rechercher une entreprise</div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-[132px_1fr] gap-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium" style={{ color: "var(--muted)" }}>Pays</span>
              <select
                value={registryCountry}
                onChange={(event) => { setRegistryCountry(event.target.value); setCountry(event.target.value); }}
                className="px-3 py-2.5 rounded-xl text-sm outline-none"
                style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}
              >
                {COUNTRIES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium" style={{ color: "var(--muted)" }}>Nom, numéro ou adresse</span>
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}>
                <Search size={14} style={{ color: "var(--faint)" }} />
                <input
                  value={registryQuery}
                  onChange={event => { selectedQueryRef.current = null; setRegistryQuery(event.target.value); }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Rechercher une société"
                  role="combobox"
                  aria-expanded={registryResults.length > 0}
                  aria-controls="company-registry-results"
                  className="bg-transparent outline-none text-sm flex-1 min-w-0"
                  style={{ color: "var(--text)" }}
                />
                {registryLoading && <Loader2 size={14} className="animate-spin" style={{ color: "var(--accent)" }} />}
              </div>
            </label>
          </div>
          {registryResults.length > 0 && (
            <div id="company-registry-results" role="listbox" className="mt-3 rounded-xl overflow-hidden" style={{ border: "1px solid var(--border)", background: "var(--surface)" }}>
              {registryResults.map((result, index) => {
                const addressText = [result.address?.street, result.address?.postalCode, result.address?.city].filter(Boolean).join(", ");
                const number = result.establishmentNumber || result.registryNumber || result.vatNumber || "Numéro indisponible";
                return (
                  <button
                    key={`${result.source}-${result.externalId}`}
                    type="button"
                    role="option"
                    aria-selected={index === activeResult}
                    onMouseEnter={() => setActiveResult(index)}
                    onClick={() => applyCompany(result)}
                    className="w-full text-left px-3 py-2.5 transition-colors"
                    style={{ background: index === activeResult ? "var(--accent-soft)" : "transparent", borderTop: index ? "1px solid var(--border)" : "none" }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="text-sm font-semibold truncate" style={{ color: "var(--text)" }}>{result.legalName}</div>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: result.status === "ACTIVE" ? "var(--green-soft)" : "var(--surface2)", color: result.status === "ACTIVE" ? "var(--green)" : "var(--muted)" }}>
                        {result.status === "ACTIVE" ? "Actif" : "Statut inconnu"}
                      </span>
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: "var(--muted)" }}>{number}</div>
                    {addressText && <div className="text-[11px] mt-0.5 truncate" style={{ color: "var(--faint)" }}>{addressText}</div>}
                  </button>
                );
              })}
            </div>
          )}
          {registryMessage && (
            <div className="mt-3 text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>{registryMessage}</div>
          )}
          <button type="button" className="mt-3 text-[12px] font-medium" style={{ color: "var(--accent-text)" }} onClick={() => { setRegistryResults([]); setRegistryMessage("Saisie manuelle activée."); }}>
            Saisir les informations manuellement
          </button>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Avant le nom : une fois « Particulier » coché, le nom saisi ne part
            plus vers la recherche de site (audit de décembre 2026, SEC-04). */}
        <div className="sm:col-span-2 flex items-center justify-between gap-3 rounded-xl px-3 py-2.5" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
          <label htmlFor="otb-client-individual" className="flex flex-col gap-0.5 cursor-pointer">
            <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Particulier</span>
            <span className="text-[12px]" style={{ color: "var(--muted)" }}>Personne privée : OtaBill ne cherche ni son site ni son logo sur le web.</span>
          </label>
          <Switch id="otb-client-individual" checked={isIndividual} onChange={setIsIndividual} />
        </div>
        <div className="sm:col-span-2"><InputField label={isIndividual ? "Nom" : "Nom de l'entreprise"} maxLength={TEXT_LIMITS.name} value={name} onChange={(value) => { setName(value); setCompanyName(value); }} placeholder="Nom du client" /></div>
        <InputField label="Contact" maxLength={TEXT_LIMITS.contact} value={contact} onChange={setContact} placeholder="Nom du contact" />
        <InputField label="Téléphone" maxLength={TEXT_LIMITS.phone} value={phone} onChange={setPhone} placeholder="Téléphone du client" />
        <div className="sm:col-span-2"><InputField label="Email" maxLength={TEXT_LIMITS.email} value={email} onChange={setEmail} placeholder="Adresse e-mail du client" type="email" /></div>
        <div className="sm:col-span-2">
          <InputField label="Site web" maxLength={TEXT_LIMITS.website} value={website} onChange={setWebsite} placeholder="exemple.ch (sert à retrouver le logo)" />
          {siteHint ? (
            <div className="otb-site-hint" role="status">
              <ClientLogo name={name} src={siteHint.logo} size={36} />
              <div className="otb-site-hint__text">
                <strong>{siteHint.domain}</strong>
                <span>{siteHint.title || "Site trouvé pour cette entreprise"}</span>
              </div>
              <Btn variant="ghost" size="sm" onClick={() => setWebsite(siteHint.domain)}>Oui, c'est le bon site</Btn>
              <button type="button" className="otb-site-hint__close" aria-label="Non, ce n'est pas son site"
                onClick={() => { dismissedSites.current.add(siteHint.domain); setSiteHint(null); }}><X size={15} /></button>
            </div>
          ) : siteSearching ? (
            <p className="otb-site-hint__wait" role="status"><Loader2 size={13} className="animate-spin" /> Recherche du site de l'entreprise…</p>
          ) : null}
        </div>
        <div className="sm:col-span-2"><InputField label="Adresse" maxLength={TEXT_LIMITS.addressLine} value={addressLine1} onChange={(value) => { setAddressLine1(value); setAddress(value); }} placeholder="Adresse du client" /></div>
        <div className="sm:col-span-2"><InputField label="Complément d'adresse" maxLength={TEXT_LIMITS.addressLine} value={addressLine2} onChange={setAddressLine2} placeholder="Complément d'adresse" /></div>
        <InputField label="Code postal" maxLength={TEXT_LIMITS.postalCode} value={postalCode} onChange={setPostalCode} placeholder="Code postal" />
        <InputField label="Ville" maxLength={TEXT_LIMITS.city} value={city} onChange={setCity} placeholder="Ville du client" />
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium" style={{ color: "var(--text)" }}>Pays</span>
          <select value={country} onChange={(event) => setCountry(event.target.value)}
            className="px-3 py-2.5 rounded-xl text-sm outline-none" style={selStyle}>
            <option value="">Non renseigné</option>
            {unknownCountry && <option value={unknownCountry}>{unknownCountry} (non reconnu)</option>}
            <optgroup label="Fréquents">
              {FREQUENT_COUNTRY_CODES.map((code) => <option key={code} value={code}>{countryName(code)}</option>)}
            </optgroup>
            <optgroup label="Tous les pays">
              {ISO_COUNTRIES.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
            </optgroup>
          </select>
          {unknownCountry && country === unknownCountry && (
            <span className="text-[12px]" style={{ color: "var(--text-muted)" }}>Pays non reconnu : choisissez-le dans la liste.</span>
          )}
        </label>
        <InputField label="Type" maxLength={TEXT_LIMITS.shortCode} value={type} onChange={setType} placeholder="Type de client" />
        <InputField label="SIREN / IDE" maxLength={TEXT_LIMITS.identifier} value={registryNumber} onChange={setRegistryNumber} placeholder="Numéro officiel" />
        <InputField label="SIRET" maxLength={TEXT_LIMITS.identifier} value={siret} onChange={(value) => { setSiret(value); setEstablishmentNumber(value); }} placeholder="Numéro d'établissement" />
        <InputField label="N° TVA" maxLength={TEXT_LIMITS.identifier} value={vatNumber} onChange={setVatNumber} placeholder="Numéro de TVA si applicable" />
        <InputField label="Forme juridique" maxLength={TEXT_LIMITS.legalForm} value={legalForm} onChange={setLegalForm} placeholder="Forme juridique" />
      </div>
    </DialogShell>
  );
}
