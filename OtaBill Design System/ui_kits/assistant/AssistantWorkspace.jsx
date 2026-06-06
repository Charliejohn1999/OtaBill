/* OtaBill UI kit — Otarie IA assistant workspace.
   Conversation + inline action cards (quote drafts, client creation), live
   generation states with the mascot, and a drafts/history rail. */

const asstCss = `
.asst{ display:grid; grid-template-columns:1fr 300px; gap:16px; height:100%; min-height:560px; }
.asst__main{ display:flex; flex-direction:column; min-height:0;
  background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-lg); box-shadow:var(--shadow-sm); overflow:hidden; }
.asst__thread{ flex:1; overflow-y:auto; padding:24px 26px; display:flex; flex-direction:column; gap:20px; }
.asst__composer{ border-top:1px solid var(--divider); padding:14px 16px; background:var(--surface); }
.asst__chips{ display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px; }
.chip{ font-size:var(--fs-body-sm); color:var(--text-body); background:var(--surface-sunken);
  border:1px solid var(--border); border-radius:var(--radius-pill); padding:6px 12px; cursor:pointer; transition:var(--transition-colors); }
.chip:hover{ background:var(--surface-hover); border-color:var(--gray-300); color:var(--text-strong); }

.msg{ display:flex; gap:12px; max-width:80%; }
.msg--user{ align-self:flex-end; flex-direction:row-reverse; }
.msg__avatar{ flex:none; margin-top:2px; }
.msg__bubble{ padding:11px 14px; border-radius:14px; font-size:var(--fs-body-lg); line-height:1.5; }
.msg--user .msg__bubble{ background:var(--brand); color:var(--on-brand); border-bottom-right-radius:4px; }
.msg--ai .msg__bubble{ background:var(--surface-sunken); color:var(--text-body); border-bottom-left-radius:4px; }
.msg--ai .msg__bubble.plain{ background:transparent; padding:2px 0; }

.draft{ width:100%; max-width:480px; margin-top:4px; border:1px solid var(--border); border-radius:var(--radius-lg);
  background:var(--surface); box-shadow:var(--shadow-sm); overflow:hidden; }
.draft__head{ display:flex; align-items:center; gap:10px; padding:13px 16px; background:var(--ai-grad-soft); border-bottom:1px solid var(--border); }
.draft__head .t{ font-size:var(--fs-body); font-weight:var(--fw-semibold); color:var(--text-strong); }
.draft__head .s{ font-size:var(--fs-caption); color:var(--ai-fg); }
.draft__body{ padding:14px 16px; }
.draft__li{ display:flex; justify-content:space-between; gap:12px; padding:7px 0; border-bottom:1px solid var(--divider); font-size:var(--fs-body-sm); }
.draft__li:last-child{ border-bottom:none; }
.draft__li .d{ color:var(--text-body); }
.draft__li .a{ font-family:var(--font-mono); font-variant-numeric:tabular-nums; color:var(--text-strong); }
.draft__total{ display:flex; justify-content:space-between; padding-top:11px; margin-top:5px; border-top:1.5px solid var(--border-strong); }
.draft__total .l{ font-weight:var(--fw-semibold); color:var(--text-strong); }
.draft__total .v{ font-family:var(--font-mono); font-weight:var(--fw-semibold); font-size:16px; color:var(--text-strong); }
.draft__foot{ display:flex; gap:8px; padding:12px 16px; border-top:1px solid var(--divider); background:var(--surface-sunken); }
.gen{ display:flex; align-items:center; gap:12px; }
.gen .txt{ font-size:var(--fs-body-lg); color:var(--text-muted); }

.asst__rail{ display:flex; flex-direction:column; gap:12px; min-height:0; }
.rail__card{ background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-lg); box-shadow:var(--shadow-sm); padding:14px; }
.rail__title{ font-size:var(--fs-body-sm); font-weight:var(--fw-semibold); color:var(--text-strong); margin-bottom:10px; display:flex; align-items:center; justify-content:space-between; }
.rail__item{ display:flex; align-items:center; gap:10px; padding:8px 0; border-bottom:1px solid var(--divider); }
.rail__item:last-child{ border-bottom:none; }
.rail__ic{ width:30px; height:30px; border-radius:var(--radius-md); display:grid; place-items:center; background:var(--brand-subtle); color:var(--brand-fg); flex:none; }
.rail__ic svg{ width:15px; height:15px; }
.rail__nm{ font-size:var(--fs-body-sm); font-weight:var(--fw-medium); color:var(--text-strong); }
.rail__mt{ font-size:11px; color:var(--text-muted); font-family:var(--font-mono); }
`;

function QuoteDraft(){
  const { Button, Badge } = window.OtaBillDesignSystem_6d1178;
  const { OtarieOrb } = window.OtaBillDesignSystem_6d1178;
  return (
    <div className="draft">
      <div className="draft__head">
        <OtarieOrb size={24} glow={false}/>
        <div style={{flex:1}}>
          <div className="t">Quote draft · Q-2025-015</div>
          <div className="s">For Camille Roux · 3-page marketing website</div>
        </div>
        <Badge variant="ai">Draft</Badge>
      </div>
      <div className="draft__body">
        {[["Design — 3 responsive pages","€1,200.00"],["Development & integration","€980.00"],["Copywriting pass","€220.00"]].map((r,i)=>(
          <div className="draft__li" key={i}><span className="d">{r[0]}</span><span className="a">{r[1]}</span></div>
        ))}
        <div className="draft__total"><span className="l">Total · excl. VAT</span><span className="v">€2,400.00</span></div>
      </div>
      <div className="draft__foot">
        <Button variant="ai" size="sm" iconLeft={<i data-lucide="check"></i>}>Use draft</Button>
        <Button variant="secondary" size="sm" iconLeft={<i data-lucide="pencil"></i>}>Edit</Button>
        <Button variant="ghost" size="sm">Regenerate</Button>
      </div>
    </div>
  );
}

function Msg({ role, children, plain }){
  const { Avatar, OtarieOrb } = window.OtaBillDesignSystem_6d1178;
  return (
    <div className={"msg msg--"+role}>
      <div className="msg__avatar">{role==="ai" ? <OtarieOrb size={28} glow={false}/> : <Avatar name="Camille Roux" size="sm"/>}</div>
      <div className={"msg__bubble"+(plain?" plain":"")}>{children}</div>
    </div>
  );
}

function AssistantWorkspace(){
  const { AiPromptBar, OtarieOrb, Badge } = window.OtaBillDesignSystem_6d1178;
  React.useEffect(()=>{ if(!document.getElementById("asst-css")){const s=document.createElement("style");s.id="asst-css";s.textContent=asstCss;document.head.appendChild(s);} window.refreshIcons&&window.refreshIcons(); });
  const I = window.Icon;

  const [value, setValue] = React.useState("");
  const [phase, setPhase] = React.useState("idle"); // idle | thinking | generating
  const [thread, setThread] = React.useState([
    { role:"ai", node:<span>Hi Camille — I'm Otarie. Tell me what to draft and I'll prepare it for your review. You're always in control.</span> },
  ]);
  const threadRef = React.useRef(null);

  const scroll = () => { const el = threadRef.current; if (el) el.scrollTop = el.scrollHeight; };
  React.useEffect(scroll, [thread, phase]);

  const ask = (text) => {
    const q = (text ?? value).trim(); if (!q || phase!=="idle") return;
    setThread(t => [...t, { role:"user", node:q }]);
    setValue("");
    setPhase("thinking");
    setTimeout(()=> setPhase("generating"), 900);
    setTimeout(()=> {
      setThread(t => [...t,
        { role:"ai", node:<span>Here's a quote draft based on your last website project. Review and tweak anything before sending.</span> },
        { role:"ai", draft:true },
      ]);
      setPhase("idle");
    }, 2300);
  };

  return (
    <div className="asst">
      <div className="asst__main">
        <div className="asst__thread" ref={threadRef}>
          {thread.map((m,i)=> m.draft
            ? <div key={i} style={{maxWidth:"80%"}}><QuoteDraft/></div>
            : <Msg key={i} role={m.role}>{m.node}</Msg>
          )}
          {phase!=="idle" && (
            <Msg role="ai" plain>
              <div className="gen">
                <OtarieOrb size={30} state={phase}/>
                <span className="txt">{phase==="thinking" ? "Otarie is thinking…" : "Drafting your quote…"}</span>
              </div>
            </Msg>
          )}
        </div>
        <div className="asst__composer">
          <div className="asst__chips">
            {["Draft a quote for a website","Add a new client","Summarize unpaid invoices","Turn quote Q-014 into an invoice"].map((c,i)=>(
              <button className="chip" key={i} onClick={()=>ask(c)}>{c}</button>
            ))}
          </div>
          <AiPromptBar value={value} onChange={setValue} onSubmit={()=>ask()} disabled={phase!=="idle"}
            orb={<OtarieOrb size={28} state={phase==="idle"?"idle":phase}/>} />
        </div>
      </div>

      <div className="asst__rail">
        <div className="rail__card">
          <div className="rail__title">Generated drafts <Badge variant="ai" size="sm">Otarie</Badge></div>
          {[
            {ic:"file-text", nm:"Quote Q-2025-014", mt:"Accepted · 1h ago"},
            {ic:"file-text", nm:"Quote Q-2025-013", mt:"Sent · yesterday"},
            {ic:"user-plus", nm:"Client · Nord Agency", mt:"Created · 2d ago"},
            {ic:"receipt", nm:"Invoice INV-0142", mt:"Draft · 3d ago"},
          ].map((r,i)=>(
            <div className="rail__item" key={i}>
              <span className="rail__ic">{I(r.ic)}</span>
              <div style={{flex:1, minWidth:0}}>
                <div className="rail__nm">{r.nm}</div>
                <div className="rail__mt">{r.mt}</div>
              </div>
              {I("chevron-right")}
            </div>
          ))}
        </div>
        <div className="rail__card" style={{background:"var(--ai-grad-soft)", borderColor:"rgba(255,122,92,.22)"}}>
          <div style={{display:"flex", gap:10, alignItems:"flex-start"}}>
            <OtarieOrb size={26} state="idle"/>
            <div>
              <div className="rail__nm">Otarie tip</div>
              <div style={{fontSize:12, color:"var(--text-muted)", marginTop:3, lineHeight:1.5}}>I can auto-fill client details from a SIRET number or a website. Just paste it.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { AssistantWorkspace });
