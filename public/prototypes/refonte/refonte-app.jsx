/* OtaBill Refonte — app shell: aurora bg, sidebar, topbar, routing, AI flow, Tweaks. */
const { useState, useEffect, useLayoutEffect, useRef } = React;

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "accent": "aurora",
  "glass": 60,
  "density": "regular",
  "dark": false
}/*EDITMODE-END*/;

const ACCENTS = {
  aurora: { pair: ["#3B6BFF", "#8B5CF6"], solid: "#5566FF", glow: "108,94,245", fg: "#5B53E0", fgDark: "#ABA4FF" },
  iris:   { pair: ["#7B5CFF", "#C24DFF"], solid: "#9B57F0", glow: "150,80,240", fg: "#7E40D6", fgDark: "#CDA6FF" },
  ocean:  { pair: ["#16A0FF", "#3B6BFF"], solid: "#2E86FF", glow: "46,120,255",  fg: "#1F66E0", fgDark: "#84B6FF" },
  flux:   { pair: ["#4C6BFF", "#16B5A8"], solid: "#2E9FD8", glow: "26,150,170",  fg: "#11879E", fgDark: "#5FE0D0" },
};
const DENS = {
  compact: { pad: "16px", gap: "14px", ih: "42px", radius: "18px", rsm: "12px" },
  regular: { pad: "22px", gap: "18px", ih: "46px", radius: "22px", rsm: "14px" },
  aere:    { pad: "28px", gap: "22px", ih: "52px", radius: "26px", rsm: "16px" },
};

const APP_CSS = `
.shell{display:flex; height:100%; position:relative; isolation:isolate; background:var(--bg-app)}
.aurora{position:fixed; inset:0; z-index:0; overflow:hidden; pointer-events:none}
.aurora i{position:absolute; border-radius:50%; filter:blur(75px); opacity:.4; will-change:transform}
[data-theme="dark"] .aurora i{opacity:.55; filter:blur(90px)}
.aurora .b1{width:46vw; height:46vw; left:-8vw; top:-12vw; background:var(--accent-from); animation:drift1 24s var(--ease) infinite alternate}
.aurora .b2{width:40vw; height:40vw; right:-6vw; top:-10vw; background:var(--accent-to); animation:drift2 28s var(--ease) infinite alternate}
.aurora .b3{width:38vw; height:38vw; left:24vw; bottom:-16vw; background:var(--ota-sky); opacity:.28; animation:drift3 30s var(--ease) infinite alternate}
.aurora .b4{width:30vw; height:30vw; right:6vw; bottom:-10vw; background:var(--accent-to); animation:drift1 26s var(--ease) infinite alternate}
@keyframes drift1{to{transform:translate(6vw,5vh) scale(1.12)}}
@keyframes drift2{to{transform:translate(-5vw,7vh) scale(1.08)}}
@keyframes drift3{to{transform:translate(4vw,-6vh) scale(1.15)}}

.main{flex:1; min-width:0; display:flex; flex-direction:column; overflow:hidden; position:relative; z-index:1}
.topbar{flex:none; height:66px; display:flex; align-items:center; gap:14px; padding:0 30px; position:relative; z-index:2;
  border-bottom:1px solid var(--hairline); background:var(--glass-bg);
  -webkit-backdrop-filter:blur(var(--glass-blur)) saturate(150%); backdrop-filter:blur(var(--glass-blur)) saturate(150%)}
.topbar .crumb{font-family:var(--mono); font-size:10.5px; letter-spacing:.12em; text-transform:uppercase; color:var(--text-subtle)}
.topbar h1{margin:2px 0 0; font-size:18px; font-weight:650; letter-spacing:-.03em; color:var(--text-strong)}
.tb-sp{flex:1}
.tbBtn{width:40px; height:40px; flex:none; display:grid; place-items:center; border:1px solid var(--chip-border);
  background:var(--chip-bg); color:var(--text-muted); border-radius:12px; cursor:pointer; transition:.16s}
.tbBtn:hover{color:var(--text-strong); transform:translateY(-1px); border-color:var(--accent-soft)}
.tbBtn .ndot{position:absolute; top:9px; right:9px; width:7px; height:7px; border-radius:50%; background:var(--danger); border:2px solid var(--glass-bg)}
.tbCta{height:40px; padding:0 16px; display:inline-flex; align-items:center; gap:8px; border:none; cursor:pointer; border-radius:12px;
  background:var(--accent-grad); color:#fff; font-family:inherit; font-weight:600; font-size:13.5px; letter-spacing:-.01em;
  box-shadow:0 10px 24px -10px var(--accent-glow); transition:.16s}
.tbCta:hover{filter:brightness(1.05); transform:translateY(-1px)}
.hint{position:fixed; left:50%; bottom:18px; transform:translateX(-50%); z-index:40; font-size:12.5px; color:var(--text-muted);
  background:var(--glass-bg); -webkit-backdrop-filter:blur(16px); backdrop-filter:blur(16px); border:1px solid var(--glass-border);
  border-radius:99px; padding:9px 18px; box-shadow:var(--glass-shadow); display:flex; align-items:center; gap:7px; white-space:nowrap; max-width:92vw}
.hint b{color:var(--text-strong); font-weight:600}
@media (max-width:640px){.hint{display:none}}
`;

const ROUTE_TITLES = {
  dash: ["Accueil", "Tableau de bord"], clients: ["Espace", "Clients"],
  devis: ["Facturation", "Devis"], factures: ["Facturation", "Factures"], paiements: ["Facturation", "Paiements"],
  rapports: ["Analyse", "Rapports"], parametres: ["Espace", "Réglages"], ia: ["Copilote", "Otarie IA"],
};

const AI_RESULTS = {
  devis: { kind: "devis", title: "Devis — prestation design", ref: "Q-2025-014", client: "Studio Marius",
    lines: [{ desc: "Design d'interface — 3 jours", amount: 1950 }, { desc: "Direction artistique — 1 jour", amount: 750 }, { desc: "Itérations & livraison", amount: 400 }], total: 3100 },
  facture: { kind: "facture", title: "Facture — acompte", ref: "INV-2025-0143", client: "Café Lumen",
    lines: [{ desc: "Acompte 40 % — refonte identité", amount: 1480 }, { desc: "TVA 20 %", amount: 296 }], total: 1776 },
  convert: { kind: "facture", title: "Facture depuis devis Q-2025-013", ref: "INV-2025-0144", client: "Café Lumen",
    lines: [{ desc: "Refonte identité visuelle", amount: 1850 }, { desc: "TVA 20 %", amount: 370 }], total: 2220 },
  summary: { kind: "summary" },
};

const INITIAL_EVENTS = [
  { id: "e1", title: "Facture INV-2025-0142 payée", client: "Studio Marius", time: "il y a 2 h", amount: 2400, pos: true, initials: "SM", color: "linear-gradient(135deg,#16B57F,#0C7A55)", badge: { kind: "ok", label: "Payée" } },
  { id: "e2", title: "Devis Q-2025-013 envoyé", client: "Café Lumen", time: "il y a 5 h", amount: 1850, initials: "CL", color: "linear-gradient(135deg,#39A9FF,#2E6BFF)", badge: { kind: "info", label: "Envoyé" } },
  { id: "e3", title: "Relance envoyée", client: "Boulangerie Pól", time: "hier · 17:20", initials: "BP", color: "linear-gradient(135deg,#F4A93C,#E07A18)", badge: { kind: "warn", label: "Relance" } },
  { id: "e4", title: "Nouveau client ajouté", client: "Atelier Verre & Co", time: "hier · 11:05", initials: "AV", color: "linear-gradient(135deg,#7C6BF5,#5B3FE0)", badge: { kind: "info", label: "Client" } },
  { id: "e5", title: "Facture INV-2025-0141 payée", client: "Studio Marius", time: "7 juin", amount: 1200, pos: true, initials: "SM", color: "linear-gradient(135deg,#16B57F,#0C7A55)", badge: { kind: "ok", label: "Payée" } },
];

function App() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [route, setRoute] = useState("dash");
  const [rail, setRail] = useState(false);
  const [phase, setPhase] = useState("idle");   // idle | thinking | done
  const [result, setResult] = useState(null);
  const [events, setEvents] = useState(INITIAL_EVENTS);
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const toastTimer = useRef(null);

  // inject CSS once
  useEffect(() => {
    [["app-css", APP_CSS], ["panels-css", PANELS_CSS]].forEach(([id, css]) => {
      if (document.getElementById(id)) return;
      const s = document.createElement("style"); s.id = id; s.textContent = css; document.head.appendChild(s);
    });
  }, []);

  // apply tweak vars before paint
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", t.dark ? "dark" : "light");
    const ac = ACCENTS[t.accent] || ACCENTS.aurora;
    root.style.setProperty("--accent-from", ac.pair[0]);
    root.style.setProperty("--accent-to", ac.pair[1]);
    root.style.setProperty("--accent-solid", ac.solid);
    root.style.setProperty("--accent-grad", `linear-gradient(135deg, ${ac.pair[0]}, ${ac.pair[1]})`);
    root.style.setProperty("--accent-glow", `rgba(${ac.glow},.45)`);
    root.style.setProperty("--accent-soft", `rgba(${ac.glow},${t.dark ? .24 : .12})`);
    root.style.setProperty("--accent-fg", t.dark ? ac.fgDark : ac.fg);

    const g = Math.max(0, Math.min(100, t.glass)) / 100;
    root.style.setProperty("--glass-blur", (g * 26).toFixed(1) + "px");
    if (t.dark) {
      root.style.setProperty("--glass-bg", `rgba(20,26,46,${(0.9 - 0.48 * g).toFixed(3)})`);
      root.style.setProperty("--glass-bg-2", `rgba(15,20,38,${(0.85 - 0.45 * g).toFixed(3)})`);
      root.style.setProperty("--glass-border", `rgba(160,176,235,${(0.18 - 0.04 * g).toFixed(3)})`);
      root.style.setProperty("--chip-bg", `rgba(146,162,220,${(0.06 + 0.05 * (1 - g)).toFixed(3)})`);
    } else {
      root.style.setProperty("--glass-bg", `rgba(255,255,255,${(0.95 - 0.42 * g).toFixed(3)})`);
      root.style.setProperty("--glass-bg-2", `rgba(255,255,255,${(0.82 - 0.4 * g).toFixed(3)})`);
      root.style.setProperty("--glass-border", `rgba(255,255,255,${(0.92 - 0.08 * g).toFixed(3)})`);
      root.style.setProperty("--chip-bg", `rgba(255,255,255,${(0.5 + 0.25 * (1 - g)).toFixed(3)})`);
    }
    const d = DENS[t.density] || DENS.regular;
    root.style.setProperty("--pad", d.pad); root.style.setProperty("--gap", d.gap);
    root.style.setProperty("--ih", d.ih); root.style.setProperty("--radius", d.radius); root.style.setProperty("--radius-sm", d.rsm);
  }, [t.accent, t.glass, t.density, t.dark]);

  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(toastTimer.current); }, []);

  const showToast = (msg) => {
    setToast(msg); clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  };

  const runAction = (id) => {
    clearTimeout(timer.current);
    if (route !== "dash" && route !== "ia") setRoute("dash");
    setResult(null); setPhase("thinking");
    timer.current = setTimeout(() => {
      if (id === "relance") {
        setPhase("idle");
        setEvents((ev) => [{ id: "g" + Date.now(), title: "Relance envoyée à Boulangerie Pól", client: "Boulangerie Pól",
          time: "à l'instant", icon: "send", color: "var(--accent-grad)", badge: { kind: "ia", label: "Otarie IA" }, fresh: true }, ...ev]);
        showToast({ t: "Relance envoyée par Otarie", s: "Boulangerie Pól · facture INV-2025-0139" });
      } else {
        setResult(AI_RESULTS[id] || AI_RESULTS.devis); setPhase("done");
      }
    }, 1600);
  };

  const useResult = () => {
    if (!result) return;
    const isFact = result.kind === "facture";
    setEvents((ev) => [{ id: "g" + Date.now(), title: `${isFact ? "Facture" : "Devis"} ${result.ref} créé par Otarie`,
      client: result.client, time: "à l'instant", amount: result.total, icon: isFact ? "factures" : "devis",
      color: "var(--accent-grad)", badge: { kind: "ia", label: "Otarie IA" }, fresh: true }, ...ev]);
    showToast({ t: `${isFact ? "Facture" : "Devis"} ${result.ref} créé`, s: `${result.client} · ${eur(result.total)}` });
    setPhase("idle"); setResult(null);
  };

  const dismiss = () => { setPhase("idle"); setResult(null); };
  const [crumb, title] = ROUTE_TITLES[route] || ROUTE_TITLES.dash;

  return (
    <div className="shell">
      <div className="aurora"><i className="b1" /><i className="b2" /><i className="b3" /><i className="b4" /></div>

      <Sidebar active={route} onNav={setRoute} rail={rail} onToggleRail={() => setRail((r) => !r)} />

      <main className="main">
        <header className="topbar">
          {rail && <button className="tbBtn" onClick={() => setRail(false)} title="Déployer">{Icons.collapse({ size: 18 })}</button>}
          <div>
            <div className="crumb">{crumb}</div>
            <h1>{title}</h1>
          </div>
          <div className="tb-sp" />
          <button className="tbBtn" style={{ position: "relative" }} title="Thème" onClick={() => setTweak("dark", !t.dark)}>
            {t.dark ? Icons.sun({ size: 18 }) : Icons.moon({ size: 18 })}
          </button>
          <button className="tbBtn" style={{ position: "relative" }} title="Notifications">{Icons.bell({ size: 18 })}<span className="ndot" /></button>
          <button className="tbCta" onClick={() => runAction("devis")}>{Icons.plus({ size: 17 })} Nouveau devis</button>
        </header>

        <div className="canvas">
          {(route === "dash") && (
            <div className="stack">
              <Hero onNewDevis={() => runAction("devis")} onReport={() => setRoute("rapports")} />
              <AIZone phase={phase} result={result} onAction={runAction} onUse={useResult} onDismiss={dismiss} />
              <div className="r3">
                <div className="lcol">
                  <RevenusCard />
                  <div className="sub2"><EncaissementsCard /><KpisCard /></div>
                </div>
                <Activity events={events} />
              </div>
            </div>
          )}
          {route === "ia" && (
            <div className="stack" style={{ maxWidth: 920 }}>
              <AIZone phase={phase} result={result} onAction={runAction} onUse={useResult} onDismiss={dismiss} />
              <Activity events={events} />
            </div>
          )}
          {route === "rapports" && (
            <div className="stack"><RevenusCard /><div className="r3" style={{ gridTemplateColumns: "1fr 1fr" }}><EncaissementsCard /><KpisCard /></div></div>
          )}
          {!["dash", "ia", "rapports"].includes(route) && (
            <div className="stack" style={{ maxWidth: 720 }}><RouteStub label={title} /></div>
          )}
        </div>
      </main>

      {toast && (
        <div className="toast">
          <span className="ti">{Icons.check({ size: 15 })}</span>
          <div><b>{toast.t}</b>{toast.s && <div style={{ opacity: .75, fontSize: 12, marginTop: 1 }}>{toast.s}</div>}</div>
        </div>
      )}

      <div className="hint">Naviguez la barre · demandez à <b>Otarie</b> de générer un devis · ouvrez les <b>Tweaks</b></div>

      <TweaksPanel title="Tweaks">
        <TweakSection label="Identité" />
        <TweakColor label="Dégradé d'accent" value={(ACCENTS[t.accent] || ACCENTS.aurora).pair}
          options={Object.values(ACCENTS).map((a) => a.pair)}
          onChange={(pair) => { const k = Object.keys(ACCENTS).find((key) => ACCENTS[key].pair[0] === pair[0]); setTweak("accent", k || "aurora"); }} />
        <TweakSection label="Matière & densité" />
        <TweakSlider label="Glassmorphism" value={t.glass} min={0} max={100} step={5} unit=" %" onChange={(v) => setTweak("glass", v)} />
        <TweakRadio label="Densité" value={t.density}
          options={[{ value: "compact", label: "Compact" }, { value: "regular", label: "Régulier" }, { value: "aere", label: "Aéré" }]}
          onChange={(v) => setTweak("density", v)} />
        <TweakSection label="Thème" />
        <TweakToggle label="Mode sombre" value={t.dark} onChange={(v) => setTweak("dark", v)} />
      </TweaksPanel>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
