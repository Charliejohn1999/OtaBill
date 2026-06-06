import React, { useState } from "react";
import { Check } from "lucide-react";
import { Button, Dialog, Input } from "../design-system";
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
    <div className="otb-ds-scope">
      <Dialog
        open
        title={initial ? "Modifier le client" : "Nouveau client"}
        description="Renseignez les informations utilisées dans les devis et factures."
        onClose={onClose}
        width={560}
        footer={(
          <>
            <Button variant="ghost" onClick={onClose}>Annuler</Button>
            <Button iconLeft={<Check />} onClick={save} disabled={!name.trim() || saving} loading={saving}>Enregistrer</Button>
          </>
        )}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <Input label="Nom de l'entreprise" value={name} onChange={e => setName(e.target.value)} placeholder="Ex. CPTS Montreuil" required />
          </div>
          <Input label="Contact" value={contact} onChange={e => setContact(e.target.value)} placeholder="Nom du contact" />
          <Input label="Téléphone" value={phone} onChange={e => setPhone(e.target.value)} placeholder="01 23 45 67 89" />
          <div className="sm:col-span-2">
            <Input label="Email" value={email} onChange={e => setEmail(e.target.value)} placeholder="contact@exemple.fr" type="email" />
          </div>
          <Input label="Ville" value={city} onChange={e => setCity(e.target.value)} placeholder="Montreuil" />
          <Input label="Type" value={type} onChange={e => setType(e.target.value)} placeholder="Santé" />
        </div>
      </Dialog>
    </div>
  );
}
