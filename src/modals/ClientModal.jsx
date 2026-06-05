import React, { useState } from "react";
import { X, Check } from "lucide-react";
import { Btn, InputField } from "../components/primitives";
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
    <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: "rgba(0,0,0,.4)" }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} className="w-full max-w-lg rounded-2xl p-6"
        style={{ background: "var(--surface)", boxShadow: "var(--shadow-lg)", border: "1px solid var(--border)" }}>
        <div className="flex items-center justify-between mb-5">
          <div className="font-semibold text-lg" style={{ fontFamily: "var(--display)", color: "var(--text)" }}>{initial ? "Modifier le client" : "Nouveau client"}</div>
          <button onClick={onClose}><X size={20} style={{ color: "var(--faint)" }} /></button>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><InputField label="Nom de l'entreprise" value={name} onChange={setName} placeholder="Ex. CPTS Montreuil" /></div>
          <InputField label="Contact" value={contact} onChange={setContact} placeholder="Nom du contact" />
          <InputField label="Téléphone" value={phone} onChange={setPhone} placeholder="01 23 45 67 89" />
          <div className="col-span-2"><InputField label="Email" value={email} onChange={setEmail} placeholder="contact@exemple.fr" type="email" /></div>
          <InputField label="Ville" value={city} onChange={setCity} placeholder="Montreuil" />
          <InputField label="Type" value={type} onChange={setType} placeholder="Santé" />
        </div>
        <div className="flex justify-end gap-2 mt-6">
          <Btn variant="ghost" onClick={onClose}>Annuler</Btn>
          <Btn icon={Check} onClick={save} disabled={!name.trim() || saving}>Enregistrer</Btn>
        </div>
      </div>
    </div>
  );
}
