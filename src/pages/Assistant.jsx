import React, { useState, useEffect, useRef } from "react";
import { Sparkles, CornerDownLeft } from "lucide-react";

export function Assistant({ go }) {
  const [msgs, setMsgs] = useState([
    { who: "ai", text: "Bonjour 👋 Décrivez la prestation en langage naturel — je vous aiderai à préremplir votre devis. Décrivez le client, les prestations et les montants souhaités." },
  ]);
  const [input, setInput] = useState("");
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);

  const SUGGEST = [
    "Créer un devis pour une refonte de site WordPress, 6 pages, avec espace adhérent.",
    "Devis maintenance mensuelle : mises à jour, sauvegardes, supervision.",
    "Site vitrine 5 pages responsive avec formulaire de contact.",
  ];

  const send = (text) => {
    if (!text.trim()) return;
    setMsgs(m => [...m, { who: "me", text }]);
    setInput("");
    setTimeout(() => {
      setMsgs(m => [...m, {
        who: "ai",
        text: "Bien reçu ! Pour créer ce devis, rendez-vous dans Devis → Nouveau devis. Vous pourrez y saisir le client, ajouter vos lignes de prestation avec les montants, et personnaliser les conditions. L'assistant IA sera bientôt capable de préremplir directement le formulaire.",
      }]);
    }, 550);
  };

  return (
    <div className="flex flex-col h-full max-w-[760px] mx-auto w-full">
      <div className="flex-1 overflow-y-auto px-5 md:px-2 py-6">
        {msgs.map((m, i) => (
          <div key={i} className={`flex gap-3 mb-5 ${m.who === "me" ? "flex-row-reverse" : ""}`}>
            {m.who === "ai" && <div className="grid place-items-center w-8 h-8 rounded-xl shrink-0" style={{ background: "var(--accent)" }}><Sparkles size={16} color="#fff" /></div>}
            <div className={`max-w-[78%] ${m.who === "me" ? "items-end" : ""}`}>
              <div className="px-4 py-2.5 rounded-2xl text-[14px] leading-relaxed"
                style={m.who === "me"
                  ? { background: "var(--accent)", color: "#fff", borderBottomRightRadius: 4 }
                  : { background: "var(--surface)", color: "var(--text)", border: "1px solid var(--border)", borderBottomLeftRadius: 4 }}>
                {m.text}
              </div>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <div className="px-5 md:px-2 pb-5">
        <div className="flex flex-wrap gap-2 mb-3">
          {SUGGEST.map((s, i) => (
            <button key={i} onClick={() => send(s)} className="text-[12px] px-3 py-1.5 rounded-full text-left transition-colors"
              style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--muted)" }}>{s}</button>
          ))}
        </div>
        <div className="flex items-end gap-2 p-2 rounded-2xl" style={{ background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--shadow)" }}>
          <textarea value={input} onChange={e => setInput(e.target.value)} rows={1}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
            placeholder="Décrivez le devis à créer…" className="flex-1 bg-transparent outline-none text-sm resize-none px-2 py-2" style={{ color: "var(--text)" }} />
          <button onClick={() => send(input)} className="grid place-items-center w-9 h-9 rounded-xl shrink-0" style={{ background: "var(--accent)" }}>
            <CornerDownLeft size={16} color="#fff" />
          </button>
        </div>
        <div className="text-center text-[11px] mt-2" style={{ color: "var(--faint)" }}>L'IA comprend la demande et préremplit — la validation reste 100 % manuelle.</div>
      </div>
    </div>
  );
}
