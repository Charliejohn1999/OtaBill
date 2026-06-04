import React, { useState, useEffect, useRef } from "react";
import { Sparkles, Wand2, ShieldCheck, ArrowRight, Pencil, CornerDownLeft } from "lucide-react";
import { Btn } from "../components/primitives";
import { EUR, lineTotal, tplTotal } from "../utils";

function AssistantRecap({ go, templates }) {
  const AI_RECAP = { clientId: "c1", tplId: "t2", tplName: "Refonte WordPress", options: [0] };
  const t = templates.find(x => x.id === AI_RECAP.tplId);
  if (!t) return null;
  const optTotal = AI_RECAP.options.reduce((s, i) => s + (t.options?.[i]?.price || 0), 0);
  const total = tplTotal(t) + optTotal;
  return (
    <div className="rounded-2xl overflow-hidden mt-3" style={{ border: "1px solid var(--accent)", background: "var(--surface)" }}>
      <div className="px-4 py-2.5 flex items-center gap-2 text-[13px] font-medium" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
        <Wand2 size={15} /> Devis prérempli — récapitulatif avant validation
      </div>
      <div className="p-4">
        <div className="grid grid-cols-2 gap-3 text-[13px] mb-3">
          <div><div className="text-[11px]" style={{ color: "var(--faint)" }}>Client identifié</div><div className="font-medium" style={{ color: "var(--text)" }}>CPTS Montreuil</div></div>
          <div><div className="text-[11px]" style={{ color: "var(--faint)" }}>Modèle adapté</div><div className="font-medium" style={{ color: "var(--text)" }}>{AI_RECAP.tplName}</div></div>
        </div>
        <div className="rounded-xl overflow-hidden mb-3" style={{ border: "1px solid var(--border)" }}>
          {t.lines.map((l, i) => (
            <div key={i} className="flex justify-between px-3 py-2 text-[13px]" style={{ borderTop: i ? "1px solid var(--border2)" : "none" }}>
              <span style={{ color: "var(--text)" }}>{l.label}</span>
              <span className="font-mono" style={{ color: "var(--muted)" }}>{EUR(lineTotal(l))}</span>
            </div>
          ))}
          {AI_RECAP.options.map(i => t.options?.[i] && (
            <div key={i} className="flex justify-between px-3 py-2 text-[13px]" style={{ borderTop: "1px solid var(--border2)", background: "var(--accent-soft)" }}>
              <span style={{ color: "var(--accent-text)" }}>+ {t.options[i].label} <span className="text-[10px]">(option proposée)</span></span>
              <span className="font-mono" style={{ color: "var(--accent-text)" }}>{EUR(t.options[i].price)}</span>
            </div>
          ))}
          <div className="flex justify-between px-3 py-2.5" style={{ borderTop: "1px solid var(--border)", background: "var(--surface2)" }}>
            <span className="text-sm font-medium" style={{ color: "var(--text)" }}>Total HT</span>
            <span className="font-mono font-semibold" style={{ color: "var(--text)" }}>{EUR(total)}</span>
          </div>
        </div>
        <div className="flex items-start gap-2 p-2.5 rounded-xl mb-3 text-[12px]" style={{ background: "var(--green-soft)", color: "var(--green)" }}>
          <ShieldCheck size={15} className="shrink-0 mt-0.5" />
          <span>Tous les montants proviennent de vos modèles enregistrés. <b>L'IA n'a calculé ni inventé aucun prix</b> et n'a ajouté aucune ligne sans proposition.</span>
        </div>
        <div className="flex gap-2">
          <Btn icon={ArrowRight} onClick={() => go("devis-new", null, { tplId: "t2", clientId: "c1", options: [0] })}>Valider & ouvrir le devis</Btn>
          <Btn variant="ghost" icon={Pencil} onClick={() => go("devis-new", null, { tplId: "t2", clientId: "c1", options: [0] })}>Modifier les options</Btn>
        </div>
      </div>
    </div>
  );
}

export function Assistant({ go, templates }) {
  const [msgs, setMsgs] = useState([
    { who: "ai", text: "Bonjour Charles 👋 Décrivez la prestation en langage naturel — j'identifie le client, le bon modèle et je préremplis le devis. Je ne touche jamais aux prix : ils viennent de vos modèles." },
  ]);
  const [input, setInput] = useState("");
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);

  const SUGGEST = [
    "Créer un devis pour la CPTS pour une refonte WordPress avec espace adhérent.",
    "Devis maintenance mensuelle pour le Cabinet Lemoine.",
    "Site vitrine 5 pages pour le Studio Yoga Mandala.",
  ];

  const send = (text) => {
    if (!text.trim()) return;
    setMsgs(m => [...m, { who: "me", text }]);
    setInput("");
    setTimeout(() => {
      setMsgs(m => [...m, {
        who: "ai",
        text: /refonte|cpts|adhérent/i.test(text)
          ? "J'ai analysé votre demande. Voici ce que je propose — à vérifier puis valider :"
          : "Bien reçu. J'ai préparé un brouillon basé sur le modèle correspondant. Validez le récapitulatif pour ouvrir le formulaire prérempli.",
        recap: true,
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
              {m.recap && <AssistantRecap go={go} templates={templates} />}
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
