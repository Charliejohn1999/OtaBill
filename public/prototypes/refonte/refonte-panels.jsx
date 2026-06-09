/* OtaBill Refonte — content panels: Hero, AIZone, Stats, Activity, KPIs, RouteStub. */
const { useState: _pState, useEffect: _pEffect } = React;

const PANELS_CSS = `
.canvas{flex:1; overflow-y:auto; overflow-x:hidden; padding:26px 30px 80px; position:relative; z-index:1}
.stack{display:flex; flex-direction:column; gap:var(--gap); max-width:1320px; margin:0 auto}

/* ---------- card base ---------- */
.card{background:var(--glass-bg); -webkit-backdrop-filter:blur(var(--glass-blur)) saturate(150%);
  backdrop-filter:blur(var(--glass-blur)) saturate(150%); border:1px solid var(--glass-border);
  border-radius:var(--radius); box-shadow:var(--glass-shadow)}
.card__h{display:flex; align-items:center; gap:12px; padding:var(--pad) var(--pad) 0}
.card__h h3{margin:0; font-size:15.5px; font-weight:650; letter-spacing:-.02em; color:var(--text-strong)}
.card__h .sub{font-size:12px; color:var(--text-muted)}
.card__h .sp{flex:1}
.icBtn{width:34px; height:34px; flex:none; display:grid; place-items:center; border:1px solid var(--chip-border);
  background:var(--chip-bg); color:var(--text-muted); border-radius:10px; cursor:pointer; transition:.16s}
.icBtn:hover{color:var(--text-strong); transform:translateY(-1px)}
.seg{display:flex; gap:2px; padding:3px; border-radius:11px; background:var(--chip-bg); border:1px solid var(--chip-border)}
.seg button{border:none; background:transparent; color:var(--text-muted); font-family:inherit; font-size:12px; font-weight:550;
  padding:5px 11px; border-radius:8px; cursor:pointer; transition:.16s; letter-spacing:-.01em}
.seg button.on{background:var(--bg-app); color:var(--text-strong); box-shadow:0 2px 6px -2px rgba(20,30,70,.18)}

/* ---------- HERO ---------- */
.hero{position:relative; overflow:hidden; border-radius:var(--radius); padding:var(--pad);
  color:#fff; border:1px solid rgba(255,255,255,.14);
  background:
    radial-gradient(120% 130% at 88% -10%, rgba(255,255,255,.22), transparent 46%),
    radial-gradient(90% 120% at 8% 120%, color-mix(in srgb, var(--accent-to) 70%, transparent), transparent 55%),
    linear-gradient(122deg, var(--ota-navy-900) 0%, var(--accent-from) 56%, var(--accent-to) 112%);
  box-shadow:0 30px 60px -24px var(--accent-glow), 0 10px 28px -16px rgba(10,16,40,.5)}
.hero__grain{position:absolute; inset:0; opacity:.5; pointer-events:none;
  background:radial-gradient(closest-side at 70% 30%, rgba(255,255,255,.12), transparent)}
.hero__grid{position:relative; display:grid; grid-template-columns:minmax(0,1fr) minmax(300px,42%); gap:var(--gap); align-items:stretch}
.hero__eyebrow{display:flex; align-items:center; gap:9px; font-size:13px; color:rgba(255,255,255,.78); font-weight:500; white-space:nowrap; overflow:hidden; text-overflow:ellipsis}
.hero__eyebrow .dot{width:6px; height:6px; border-radius:50%; background:#7CFFC4; box-shadow:0 0 0 4px rgba(124,255,196,.18)}
.hero__hi{margin:12px 0 2px; font-size:30px; font-weight:700; letter-spacing:-.04em; line-height:1.04}
.hero__hi .wave{display:inline-block; animation:wave 2.6s var(--ease) infinite; transform-origin:72% 76%}
@keyframes wave{0%,58%,100%{transform:rotate(0)}10%,30%{transform:rotate(15deg)}20%{transform:rotate(-9deg)}}
.hero__ca-lb{margin-top:22px; font-size:13px; color:rgba(255,255,255,.72); display:flex; align-items:center; gap:8px; white-space:nowrap}
.hero__ca{display:flex; align-items:flex-end; gap:14px; margin-top:6px; flex-wrap:wrap}
.hero__ca b{font-family:var(--mono); font-weight:700; font-size:clamp(40px,4.4vw,54px); letter-spacing:-.05em; line-height:.92;
  font-variant-numeric:tabular-nums; white-space:nowrap}
.hero__delta{display:inline-flex; align-items:center; gap:4px; font-size:13px; font-weight:600; padding:5px 9px; border-radius:99px;
  background:rgba(124,255,196,.18); color:#9BFFD0; margin-bottom:7px; white-space:nowrap}
.hero__sub{display:flex; gap:10px; margin-top:26px; flex-wrap:wrap}
.hero__metric{flex:1; min-width:150px; background:rgba(255,255,255,.1); border:1px solid rgba(255,255,255,.16);
  border-radius:16px; padding:14px 16px; backdrop-filter:blur(6px); transition:.2s; cursor:default}
.hero__metric:hover{background:rgba(255,255,255,.16); transform:translateY(-2px)}
.hero__metric .l{font-size:12px; color:rgba(255,255,255,.74); display:flex; align-items:center; gap:7px; white-space:nowrap}
.hero__metric .v{font-family:var(--mono); font-weight:700; font-size:23px; letter-spacing:-.03em; margin-top:8px; font-variant-numeric:tabular-nums; color:#fff; white-space:nowrap}
.hero__metric .m{font-size:11.5px; color:rgba(255,255,255,.6); margin-top:3px}
.hero__cta{display:flex; gap:10px; margin-top:22px; flex-wrap:wrap}
.btn{display:inline-flex; align-items:center; gap:8px; height:44px; padding:0 18px; border-radius:13px; cursor:pointer;
  font-family:inherit; font-size:14px; font-weight:600; letter-spacing:-.01em; border:1px solid transparent; transition:.18s}
.btn--light{background:#fff; color:#1A2240; box-shadow:0 10px 24px -10px rgba(0,0,0,.4)}
.btn--light:hover{transform:translateY(-2px); box-shadow:0 16px 30px -12px rgba(0,0,0,.5)}
.btn--ghostW{background:rgba(255,255,255,.1); color:#fff; border-color:rgba(255,255,255,.22)}
.btn--ghostW:hover{background:rgba(255,255,255,.18)}
.hero__chart{position:relative; background:linear-gradient(180deg, rgba(7,11,30,.34), rgba(7,11,30,.12)); border:1px solid rgba(255,255,255,.16); border-radius:18px;
  padding:14px 16px 10px; display:flex; flex-direction:column}
.hero__chart .ct{display:flex; align-items:center; justify-content:space-between; font-size:12px; color:rgba(255,255,255,.74)}
.hero__chart .ct b{color:#fff; font-weight:600}
.hero__months{display:flex; justify-content:space-between; font-family:var(--mono); font-size:10px; color:rgba(255,255,255,.55); margin-top:2px}

/* ---------- AI ZONE ---------- */
.ai{position:relative; overflow:hidden; border-radius:var(--radius); border:1px solid var(--glass-border);
  background:var(--glass-bg); -webkit-backdrop-filter:blur(var(--glass-blur)) saturate(150%);
  backdrop-filter:blur(var(--glass-blur)) saturate(150%); box-shadow:var(--glass-shadow); padding:var(--pad)}
.ai::before{content:""; position:absolute; inset:0; pointer-events:none; opacity:.9;
  background:radial-gradient(60% 120% at 0% 0%, var(--accent-soft), transparent 60%)}
.ai__top{position:relative; display:flex; align-items:center; gap:15px}
.ai__title{display:flex; flex-direction:column; min-width:0}
.ai__title h2{margin:0; font-size:19px; font-weight:700; letter-spacing:-.03em; color:var(--text-strong); display:flex; align-items:center; gap:9px}
.ai__title .tag{font-family:var(--mono); font-size:10px; font-weight:600; letter-spacing:.06em; padding:3px 8px; border-radius:99px;
  background:var(--accent-soft); color:var(--accent-fg)}
.ai__title p{margin:4px 0 0; font-size:13.5px; color:var(--text-muted)}
.ai__compose{position:relative; display:flex; align-items:center; gap:10px; margin-top:16px; padding:8px 8px 8px 16px;
  border-radius:16px; border:1px solid var(--chip-border); background:var(--chip-bg); transition:.18s}
.ai__compose:focus-within{border-color:var(--accent-from); box-shadow:0 0 0 3px var(--accent-soft)}
.ai__compose input{flex:1; min-width:0; border:none; background:transparent; outline:none; font-family:inherit; font-size:14.5px;
  color:var(--text-body); letter-spacing:-.01em}
.ai__compose input::placeholder{color:var(--text-subtle)}
.ai__send{flex:none; width:44px; height:44px; border-radius:12px; border:none; cursor:pointer; display:grid; place-items:center;
  color:#fff; background:var(--accent-grad); box-shadow:0 10px 22px -8px var(--accent-glow); transition:.18s}
.ai__send:hover{filter:brightness(1.06); transform:translateY(-1px)}
.ai__chips{position:relative; display:flex; gap:9px; margin-top:14px; flex-wrap:wrap}
.chip{display:inline-flex; align-items:center; gap:8px; height:40px; padding:0 14px; border-radius:12px; cursor:pointer;
  font-family:inherit; font-size:13.5px; font-weight:550; letter-spacing:-.01em; transition:.18s;
  border:1px solid var(--chip-border); background:var(--chip-bg); color:var(--text-body)}
.chip:hover{transform:translateY(-2px); color:var(--text-strong); border-color:var(--accent-soft); box-shadow:0 10px 22px -12px var(--accent-glow)}
.chip svg{color:var(--accent-fg)}
.chip--primary{background:var(--accent-grad); color:#fff; border-color:transparent; box-shadow:0 12px 26px -10px var(--accent-glow)}
.chip--primary svg{color:#fff}
.chip--primary:hover{color:#fff; filter:brightness(1.05)}

/* generation result */
.ai__work{position:relative; margin-top:16px; border-radius:16px; border:1px dashed var(--accent-soft); padding:16px;
  background:linear-gradient(120deg, var(--accent-soft), transparent 70%); animation:fadeUp .4s var(--ease)}
.ai__work .wline{display:flex; align-items:center; gap:11px; font-size:14px; color:var(--text-body); font-weight:500}
.shimmer{height:11px; border-radius:6px; background:linear-gradient(90deg, var(--chip-border), var(--accent-soft), var(--chip-border));
  background-size:200% 100%; animation:sh 1.4s linear infinite}
@keyframes sh{to{background-position:-200% 0}}
.ai__result{position:relative; margin-top:16px; border-radius:16px; border:1px solid var(--glass-border);
  background:var(--bg-app-2); padding:0; overflow:hidden; animation:fadeUp .45s var(--ease)}
.ai__result .rh{display:flex; align-items:center; gap:11px; padding:15px 17px; border-bottom:1px solid var(--hairline)}
.ai__result .rh .rt{flex:1}
.ai__result .rh .rt b{display:block; font-size:14.5px; font-weight:650; color:var(--text-strong); letter-spacing:-.02em}
.ai__result .rh .rt span{font-size:12px; color:var(--text-muted); font-family:var(--mono)}
.badgeIA{display:inline-flex; align-items:center; gap:5px; font-family:var(--mono); font-size:10px; font-weight:600; letter-spacing:.04em;
  padding:4px 9px; border-radius:99px; background:var(--accent-grad); color:#fff}
.rrow{display:flex; align-items:center; justify-content:space-between; padding:11px 17px; border-bottom:1px solid var(--hairline); font-size:13.5px}
.rrow:last-of-type{border-bottom:none}
.rrow .desc{color:var(--text-body)}
.rrow .amt{font-family:var(--mono); font-weight:600; color:var(--text-strong); font-variant-numeric:tabular-nums; white-space:nowrap; padding-left:14px}
.rtot{display:flex; align-items:center; justify-content:space-between; padding:13px 17px; background:var(--chip-bg)}
.rtot .l{font-size:13px; color:var(--text-muted)}
.rtot .v{font-family:var(--mono); font-weight:700; font-size:18px; color:var(--text-strong); letter-spacing:-.02em}
.ai__ract{display:flex; gap:9px; padding:13px 17px; border-top:1px solid var(--hairline)}
.ai__summary{padding:16px 17px; font-size:14px; line-height:1.55; color:var(--text-body)}
.ai__summary b{color:var(--text-strong); font-weight:600}

/* ---------- row grids ---------- */
.r3{display:grid; grid-template-columns:1.5fr 1fr; gap:var(--gap); align-items:start}
.r3 .lcol{display:flex; flex-direction:column; gap:var(--gap)}
.r3 .lcol .sub2{display:grid; grid-template-columns:auto 1fr; gap:var(--gap)}

/* KPI mini */
.kpis{display:flex; flex-direction:column; gap:0; padding:6px var(--pad) var(--pad)}
.kpi{display:flex; align-items:center; gap:14px; padding:14px 0; border-bottom:1px solid var(--hairline)}
.kpi:last-child{border-bottom:none}
.kpi__txt{flex:1}
.kpi__l{font-size:12.5px; color:var(--text-muted)}
.kpi__v{font-family:var(--mono); font-weight:700; font-size:21px; letter-spacing:-.03em; color:var(--text-strong); margin-top:2px; white-space:nowrap}
.kpi__spark{width:78px; flex:none}
.kpi__ring{width:46px;height:46px;flex:none}

/* donut legend */
.legend{display:flex; flex-direction:column; gap:11px; flex:1; min-width:0}
.lg{display:flex; align-items:center; gap:10px; font-size:13px}
.lg .sw{width:10px; height:10px; border-radius:3px; flex:none}
.lg .lgl{flex:1; color:var(--text-body)}
.lg .lgv{font-family:var(--mono); font-weight:600; color:var(--text-strong); font-variant-numeric:tabular-nums; white-space:nowrap; padding-left:12px}

/* ---------- TIMELINE ---------- */
.tl{padding:6px var(--pad) var(--pad); position:relative}
.tl__line{position:absolute; left:calc(var(--pad) + 19px); top:14px; bottom:18px; width:2px; background:var(--hairline)}
.ev{position:relative; display:flex; gap:14px; padding:11px 0; animation:fadeUp .45s var(--ease) both}
.ev__node{flex:none; width:40px; height:40px; border-radius:13px; display:grid; place-items:center; position:relative; z-index:1;
  font-family:var(--mono); font-weight:600; font-size:13px; color:#fff; box-shadow:0 6px 14px -6px rgba(20,30,70,.4); border:2px solid var(--bg-app)}
.ev__body{flex:1; min-width:0; padding-top:1px}
.ev__top{display:flex; align-items:center; gap:8px}
.ev__title{font-size:13.8px; font-weight:550; color:var(--text-strong); letter-spacing:-.01em; line-height:1.3}
.ev__meta{font-size:12px; color:var(--text-muted); margin-top:3px; display:flex; align-items:center; gap:7px}
.ev__amt{margin-left:auto; font-family:var(--mono); font-weight:600; font-size:13.5px; white-space:nowrap; font-variant-numeric:tabular-nums}
.ev__amt.pos{color:var(--success-fg)}
.bdg{font-size:11px; font-weight:600; padding:3px 9px; border-radius:99px; white-space:nowrap; letter-spacing:-.01em}
.bdg--ok{background:var(--success-subtle); color:var(--success-fg)}
.bdg--info{background:var(--info-subtle); color:var(--info)}
.bdg--warn{background:var(--warning-subtle); color:var(--warning-fg)}
.bdg--ia{background:var(--accent-grad); color:#fff}
.ev.fresh{background:linear-gradient(90deg, var(--accent-soft), transparent); border-radius:12px; margin:0 -8px; padding-left:8px; padding-right:8px}

@keyframes fadeUp{from{transform:translateY(12px)}to{transform:none}}

/* route stub */
.stub{display:flex; flex-direction:column; align-items:center; justify-content:center; gap:18px; text-align:center;
  padding:80px 24px; color:var(--text-muted)}
.stub h2{margin:0; font-size:22px; font-weight:700; letter-spacing:-.03em; color:var(--text-strong)}
.stub p{margin:0; font-size:14.5px; max-width:380px; line-height:1.5}

@media (max-width:1080px){
  .hero__grid{grid-template-columns:1fr} .r3{grid-template-columns:1fr} .r3 .lcol .sub2{grid-template-columns:1fr}
}

/* toast */
.toast{position:fixed; left:50%; bottom:24px; transform:translateX(-50%); z-index:60; display:flex; align-items:center; gap:11px;
  padding:13px 18px; border-radius:14px; background:var(--text-strong); color:var(--bg-app); font-size:13.5px; font-weight:500;
  box-shadow:0 18px 40px -14px rgba(0,0,0,.5); animation:toastIn .4s var(--spring)}
.toast .ti{width:26px; height:26px; border-radius:8px; display:grid; place-items:center; background:var(--accent-grad); color:#fff; flex:none}
.toast b{font-weight:650}
@keyframes toastIn{from{opacity:0; transform:translate(-50%,16px)}to{opacity:1; transform:translate(-50%,0)}}
`;

const eur = (n) => n.toLocaleString("fr-FR") + " €";
const REVENUE = { mois: [22400, 28100, 26900, 35200, 41800, 48250], labels: ["Janv", "Févr", "Mars", "Avr", "Mai", "Juin"] };

function Hero({ onNewDevis, onReport }) {
  return (
    <section className="hero">
      <div className="hero__grain" />
      <div className="hero__grid">
        <div>
          <div className="hero__eyebrow"><span className="dot" /> Lundi 9 juin · Atelier Dubois</div>
          <h1 className="hero__hi">Bonjour Charlie <span className="wave">👋</span></h1>
          <div className="hero__ca-lb">Chiffre d'affaires du mois</div>
          <div className="hero__ca">
            <b>48 250 €</b>
            <span className="hero__delta">{Icons.trendUp({ size: 14 })} +18,4 %</span>
          </div>
          <div className="hero__sub">
            <div className="hero__metric">
              <div className="l">{Icons.paiements({ size: 15 })} À encaisser</div>
              <div className="v">12 480 €</div>
              <div className="m">sur 4 factures</div>
            </div>
            <div className="hero__metric">
              <div className="l">{Icons.devis({ size: 15 })} Devis en attente</div>
              <div className="v">3</div>
              <div className="m">8 900 € potentiels · 2 à relancer</div>
            </div>
          </div>
          <div className="hero__cta">
            <button className="btn btn--light" onClick={onNewDevis}>{Icons.plus({ size: 17 })} Nouveau devis</button>
            <button className="btn btn--ghostW" onClick={onReport}>{Icons.rapports({ size: 16 })} Voir le rapport</button>
          </div>
        </div>
        <div className="hero__chart">
          <div className="ct"><span>Revenus · 6 mois</span><b>+18,4 %</b></div>
          <div style={{ flex: 1, minHeight: 0, marginTop: 6, display: "flex", alignItems: "center" }}>
            <AreaChart data={REVENUE.mois} height={200} showAxis={false}
              accent="rgba(255,255,255,.98)" accent2="rgba(255,255,255,.85)" />
          </div>
          <div className="hero__months">{REVENUE.labels.map((m) => <span key={m}>{m}</span>)}</div>
        </div>
      </div>
    </section>
  );
}

const AI_ACTIONS = [
  { id: "devis", label: "Générer un devis", icon: "devis", primary: true },
  { id: "facture", label: "Générer une facture", icon: "factures" },
  { id: "convert", label: "Transformer un devis en facture", icon: "swap" },
  { id: "summary", label: "Résumer l'activité du jour", icon: "sparkText" },
  { id: "relance", label: "Relancer un client", icon: "send" },
];

function AIZone({ phase, result, onAction, onUse, onDismiss }) {
  const [text, setText] = _pState("");
  return (
    <section className="ai">
      <div className="ai__top">
        <OtarieOrb size={52} state={phase === "thinking" ? "generating" : "idle"} />
        <div className="ai__title">
          <h2>Otarie IA <span className="tag">COPILOTE</span></h2>
          <p>Décrivez ce dont vous avez besoin — Otarie rédige le document, vous validez.</p>
        </div>
      </div>

      <div className="ai__compose">
        {Icons.sparkText({ size: 18 })}
        <input value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && text.trim()) { onAction("devis", text); setText(""); } }}
          placeholder="Ex : Devis de 3 jours de design pour Studio Marius à 650 €/jour…" />
        <button className="ai__send" title="Demander à Otarie"
          onClick={() => { onAction("devis", text); setText(""); }}>{Icons.send({ size: 19 })}</button>
      </div>

      <div className="ai__chips">
        {AI_ACTIONS.map((a) => (
          <button key={a.id} className={"chip" + (a.primary ? " chip--primary" : "")} onClick={() => onAction(a.id)}>
            {Icons[a.icon]({ size: 16 })} {a.label}
          </button>
        ))}
      </div>

      {phase === "thinking" && (
        <div className="ai__work">
          <div className="wline"><OtarieOrb size={22} state="generating" /> Otarie rédige votre document…</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 9, marginTop: 13 }}>
            <div className="shimmer" style={{ width: "82%" }} />
            <div className="shimmer" style={{ width: "64%" }} />
            <div className="shimmer" style={{ width: "73%" }} />
          </div>
        </div>
      )}

      {phase === "done" && result && result.kind === "summary" && (
        <div className="ai__result">
          <div className="rh">
            <OtarieOrb size={30} state="idle" />
            <div className="rt"><b>Résumé de la journée</b><span>9 juin 2026</span></div>
            <span className="badgeIA">{Icons.bolt({ size: 11 })} OTARIE</span>
          </div>
          <div className="ai__summary">
            Bonne dynamique aujourd'hui : <b>2 400 €</b> encaissés (Studio Marius), <b>1 devis envoyé</b> à Café Lumen
            et <b>3 devis</b> toujours en attente pour <b>8 900 €</b>. Point d'attention : la facture de Boulangerie Pól
            est en retard de 6 jours — je peux préparer une relance.
          </div>
          <div className="ai__ract">
            <button className="chip chip--primary" onClick={onDismiss}>{Icons.check({ size: 16 })} C'est noté</button>
            <button className="chip" onClick={() => onAction("relance")}>{Icons.send({ size: 16 })} Relancer Boulangerie Pól</button>
          </div>
        </div>
      )}

      {phase === "done" && result && result.kind !== "summary" && (
        <div className="ai__result">
          <div className="rh">
            <OtarieOrb size={30} state="idle" />
            <div className="rt"><b>{result.title}</b><span>{result.ref} · {result.client}</span></div>
            <span className="badgeIA">{Icons.bolt({ size: 11 })} OTARIE</span>
          </div>
          {result.lines.map((l, i) => (
            <div className="rrow" key={i}><span className="desc">{l.desc}</span><span className="amt">{eur(l.amount)}</span></div>
          ))}
          <div className="rtot"><span className="l">Total {result.kind === "facture" ? "TTC" : "estimé"}</span><span className="v">{eur(result.total)}</span></div>
          <div className="ai__ract">
            <button className="chip chip--primary" onClick={onUse}>{Icons.check({ size: 16 })} Utiliser ce {result.kind}</button>
            <button className="chip" onClick={onDismiss}>{Icons.wand({ size: 16 })} Modifier</button>
          </div>
        </div>
      )}
    </section>
  );
}

function RevenusCard() {
  const [period, setPeriod] = _pState("mois");
  return (
    <div className="card">
      <div className="card__h">
        <div>
          <h3>Revenus</h3>
          <div className="sub">Évolution sur 6 mois · total 202 650 €</div>
        </div>
        <div className="sp" />
        <div className="seg">
          {["mois", "trimestre", "année"].map((p) => (
            <button key={p} className={period === p ? "on" : ""} onClick={() => setPeriod(p)}>{p[0].toUpperCase() + p.slice(1)}</button>
          ))}
        </div>
      </div>
      <div style={{ padding: "10px var(--pad) var(--pad)" }}>
        <AreaChart data={REVENUE.mois} labels={REVENUE.labels} height={210} />
      </div>
    </div>
  );
}

function EncaissementsCard() {
  const segs = [
    { label: "Encaissé", value: 28900, color: "var(--success)" },
    { label: "En attente", value: 12480, color: "var(--accent-from)" },
    { label: "En retard", value: 3200, color: "var(--danger)" },
  ];
  return (
    <div className="card">
      <div className="card__h"><h3>Encaissements</h3></div>
      <div style={{ display: "flex", gap: 20, alignItems: "center", padding: "14px var(--pad) var(--pad)" }}>
        <Donut segments={segs} centerTop="65 %" centerSub="encaissé" />
        <div className="legend">
          {segs.map((s) => (
            <div className="lg" key={s.label}>
              <span className="sw" style={{ background: s.color }} />
              <span className="lgl">{s.label}</span>
              <span className="lgv">{eur(s.value)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function KpisCard() {
  return (
    <div className="card">
      <div className="card__h"><h3>Indicateurs</h3></div>
      <div className="kpis">
        <div className="kpi">
          <div className="kpi__txt"><div className="kpi__l">Devis acceptés</div><div className="kpi__v">72 %</div></div>
          <div className="kpi__spark"><Bars data={[40, 52, 48, 60, 66, 72]} /></div>
        </div>
        <div className="kpi">
          <div className="kpi__txt"><div className="kpi__l">Délai moyen de paiement</div><div className="kpi__v">14 j</div></div>
          <div className="kpi__spark"><Bars data={[22, 19, 21, 16, 15, 14]} color="var(--accent-to)" /></div>
        </div>
        <div className="kpi">
          <div className="kpi__txt"><div className="kpi__l">Panier moyen</div><div className="kpi__v">1 240 €</div></div>
          <div className="kpi__spark"><Bars data={[900, 1050, 980, 1180, 1120, 1240]} /></div>
        </div>
      </div>
    </div>
  );
}

const AV_GRADS = ["linear-gradient(135deg,#39A9FF,#2E6BFF)", "linear-gradient(135deg,#7C6BF5,#5B3FE0)",
  "linear-gradient(135deg,#16B57F,#0C7A55)", "linear-gradient(135deg,#F4A93C,#E07A18)", "linear-gradient(135deg,#F0506A,#C32742)"];

function Activity({ events }) {
  return (
    <div className="card" style={{ alignSelf: "stretch" }}>
      <div className="card__h">
        <h3>Activité récente</h3><div className="sp" />
        <button className="icBtn" title="Tout voir">{Icons.more({ size: 18 })}</button>
      </div>
      <div className="tl">
        <div className="tl__line" />
        {events.map((e, i) => (
          <div className={"ev" + (e.fresh ? " fresh" : "")} key={e.id} style={{ animationDelay: (i * 0.05) + "s" }}>
            <div className="ev__node" style={{ background: e.color }}>
              {e.icon ? Icons[e.icon]({ size: 18 }) : e.initials}
            </div>
            <div className="ev__body">
              <div className="ev__top">
                <span className="ev__title">{e.title}</span>
                {e.amount != null && <span className={"ev__amt" + (e.pos ? " pos" : "")}>{e.pos ? "+" : ""}{eur(e.amount)}</span>}
              </div>
              <div className="ev__meta">
                <span>{e.client}</span><span>·</span><span>{e.time}</span>
                {e.badge && <span className={"bdg bdg--" + e.badge.kind}>{e.badge.label}</span>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function RouteStub({ label }) {
  return (
    <div className="card"><div className="stub">
      <OtarieOrb size={64} state="idle" />
      <h2>{label}</h2>
      <p>Cette section arrive bientôt dans la refonte. Demandez à Otarie de préparer un {label.toLowerCase()} depuis le tableau de bord.</p>
    </div></div>
  );
}

Object.assign(window, { PANELS_CSS, Hero, AIZone, RevenusCard, EncaissementsCard, KpisCard, Activity, RouteStub, eur });
