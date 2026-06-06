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
  const [city, setCity] = useState(initial?.city || "");
  const [type, setType] = useState(initial?.type || "");

  const save = async () => {
    if (!name.trim()) return;
    await onSave({
      id: initial?.id || "c" + uid(),
      name: name.trim(), contact: contact.trim(), phone: phone.trim(),
      email: email.trim(), city: city.trim(), type: type.trim(),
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
        <InputField label="Ville" value={city} onChange={setCity} placeholder="Montreuil" />
        <InputField label="Type" value={type} onChange={setType} placeholder="Santé" />
      </div>
    </DialogShell>
  );
}
