import React, { useState } from "react";
import { Check } from "lucide-react";
import { Btn, InputField } from "../components/primitives";
import { DialogShell } from "../components/DialogShell";
import { uid } from "../utils";
import { COLORS } from "../data/mock";

export function ClientModal({ onClose, onSave, initial, saving = false }) {
  const [name, setName] = useState(initial?.name || "");
  const [contact, setContact] = useState(initial?.contact || "");
  const [phone, setPhone] = useState(initial?.phone || "");
  const [email, setEmail] = useState(initial?.email || "");
  const [address, setAddress] = useState(initial?.address || "");
  const [postalCode, setPostalCode] = useState(initial?.postalCode || "");
  const [city, setCity] = useState(initial?.city || "");
  const [country, setCountry] = useState(initial?.country || "");
  const [siret, setSiret] = useState(initial?.siret || "");
  const [vatNumber, setVatNumber] = useState(initial?.vatNumber || "");
  const [type, setType] = useState(initial?.type || "");

  const save = async () => {
    if (!name.trim()) return;
    await onSave({
      id: initial?.id || "c" + uid(),
      name: name.trim(), contact: contact.trim(), phone: phone.trim(),
      email: email.trim(), address: address.trim(), postalCode: postalCode.trim(),
      city: city.trim(), country: country.trim(), siret: siret.trim(),
      vatNumber: vatNumber.trim(), type: type.trim(),
      color: initial?.color || COLORS[Math.floor(Math.random() * COLORS.length)],
    });
  };

  return (
    <DialogShell
      open
      onClose={onClose}
      title={initial ? "Modifier le client" : "Nouveau client"}
      width={520}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>Annuler</Btn>
          <Btn icon={Check} onClick={save} disabled={!name.trim() || saving}>Enregistrer</Btn>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2"><InputField label="Nom de l'entreprise" value={name} onChange={setName} placeholder="Ex. CPTS Montreuil" /></div>
        <InputField label="Contact" value={contact} onChange={setContact} placeholder="Nom du contact" />
        <InputField label="Téléphone" value={phone} onChange={setPhone} placeholder="01 23 45 67 89" />
        <div className="col-span-2"><InputField label="Email" value={email} onChange={setEmail} placeholder="contact@exemple.fr" type="email" /></div>
        <div className="col-span-2"><InputField label="Adresse" value={address} onChange={setAddress} placeholder="12 rue de la République" /></div>
        <InputField label="Code postal" value={postalCode} onChange={setPostalCode} placeholder="93100" />
        <InputField label="Ville" value={city} onChange={setCity} placeholder="Montreuil" />
        <InputField label="Pays" value={country} onChange={setCountry} placeholder="France" />
        <InputField label="Type" value={type} onChange={setType} placeholder="Santé" />
        <InputField label="SIRET" value={siret} onChange={setSiret} placeholder="123 456 789 00012" />
        <InputField label="N° TVA" value={vatNumber} onChange={setVatNumber} placeholder="FR12345678900" />
      </div>
      <p className="mt-3 text-[12px]" style={{ color: "var(--text-subtle)" }}>
        L'adresse et le SIRET du client sont requis sur une facture B2B conforme.
      </p>
    </DialogShell>
  );
}
