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
        <div className="col-span-2"><InputField label="Nom de l'entreprise" value={name} onChange={setName} placeholder="Nom du client" /></div>
        <InputField label="Contact" value={contact} onChange={setContact} placeholder="Nom du contact" />
        <InputField label="Téléphone" value={phone} onChange={setPhone} placeholder="Téléphone du client" />
        <div className="col-span-2"><InputField label="Email" value={email} onChange={setEmail} placeholder="Adresse e-mail du client" type="email" /></div>
        <div className="col-span-2"><InputField label="Adresse" value={address} onChange={setAddress} placeholder="Adresse du client" /></div>
        <InputField label="Code postal" value={postalCode} onChange={setPostalCode} placeholder="Code postal" />
        <InputField label="Ville" value={city} onChange={setCity} placeholder="Ville du client" />
        <InputField label="Pays" value={country} onChange={setCountry} placeholder="Pays" />
        <InputField label="Type" value={type} onChange={setType} placeholder="Type de client" />
        <InputField label="SIRET" value={siret} onChange={setSiret} placeholder="Numéro d'identification" />
        <InputField label="N° TVA" value={vatNumber} onChange={setVatNumber} placeholder="Numéro de TVA si applicable" />
      </div>
    </DialogShell>
  );
}
