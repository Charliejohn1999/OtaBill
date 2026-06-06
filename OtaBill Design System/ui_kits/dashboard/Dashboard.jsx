/* OtaBill UI kit — Dashboard screen. Business activity overview. */

const dashChartCss = `
.dash-grid{ display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:16px; }
.dash-2col{ display:grid; grid-template-columns:minmax(0,1.7fr) minmax(0,1fr); gap:16px; margin-top:16px; }
.dash-row{ display:flex; align-items:center; gap:12px; padding:11px 0; border-bottom:1px solid var(--divider); }
.dash-row:last-child{ border-bottom:none; }
.dash-row .nm{ font-size:var(--fs-body); font-weight:var(--fw-medium); color:var(--text-strong); }
.dash-row .mt{ font-size:var(--fs-caption); color:var(--text-muted); }
.dash-amt{ font-family:var(--font-mono); font-variant-numeric:tabular-nums; font-weight:var(--fw-semibold); color:var(--text-strong); }
.legend{ display:flex; gap:16px; }
.legend .it{ display:flex; align-items:center; gap:6px; font-size:var(--fs-caption); color:var(--text-muted); }
.legend .dot{ width:9px; height:9px; border-radius:3px; }
.ai-row{ display:flex; gap:11px; padding:12px; border-radius:var(--radius-md); border:1px solid var(--border); background:var(--surface); align-items:flex-start; }
.ai-row + .ai-row{ margin-top:10px; }
.ai-row .ttl{ font-size:var(--fs-body-sm); font-weight:var(--fw-semibold); color:var(--text-strong); }
.ai-row .sub{ font-size:var(--fs-caption); color:var(--text-muted); margin-top:2px; line-height:1.5; }
`;

function RevenueChart(){
  const data = [21,26,24,32,29,38,35,44,40,48,46,54];
  const months = ["J","F","M","A","M","J","J","A","S","O","N","D"];
  const W=560, H=180, pad=8;
  const max=60;
  const x = i => pad + (i*(W-pad*2))/(data.length-1);
  const y = v => H-20 - (v/max)*(H-40);
  const line = data.map((v,i)=>`${i===0?"M":"L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L${x(data.length-1).toFixed(1)},${H-20} L${x(0).toFixed(1)},${H-20} Z`;
  const teal = "var(--teal-500)", grid = "var(--chart-grid)", axis = "var(--chart-axis)", surf = "var(--surface)", mono = "var(--font-mono)";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{display:"block"}}>
      <defs>
        <linearGradient id="rev-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{stopColor:teal, stopOpacity:0.22}}/>
          <stop offset="1" style={{stopColor:teal, stopOpacity:0}}/>
        </linearGradient>
      </defs>
      {[0,15,30,45,60].map((g,i)=>(
        <g key={i}>
          <line x1={pad} x2={W-pad} y1={y(g)} y2={y(g)} style={{stroke:grid, strokeWidth:1}}/>
          <text x={0} y={y(g)-3} fontSize="9" style={{fill:axis, fontFamily:mono}}>{g}k</text>
        </g>
      ))}
      <path d={area} fill="url(#rev-fill)"/>
      <path d={line} fill="none" style={{stroke:teal, strokeWidth:2.5}} strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx={x(data.length-1)} cy={y(data[data.length-1])} r="4.5" style={{fill:surf, stroke:teal, strokeWidth:2.5}}/>
      {months.map((m,i)=>(<text key={i} x={x(i)} y={H-5} fontSize="9" textAnchor="middle" style={{fill:axis, fontFamily:mono}}>{m}</text>))}
    </svg>
  );
}

function StatusBar({ segments }){
  const total = segments.reduce((a,s)=>a+s.value,0);
  return (
    <div>
      <div style={{display:"flex", height:10, borderRadius:999, overflow:"hidden", boxShadow:"var(--hairline)"}}>
        {segments.map((s,i)=>(<div key={i} style={{width:`${(s.value/total)*100}%`, background:s.color}}/>))}
      </div>
      <div className="legend" style={{marginTop:12, flexWrap:"wrap"}}>
        {segments.map((s,i)=>(
          <span key={i} className="it"><span className="dot" style={{background:s.color}}/>{s.label} · <span style={{fontFamily:"var(--font-mono)", color:"var(--text-body)"}}>{s.value}</span></span>
        ))}
      </div>
    </div>
  );
}

function Dashboard(){
  const { Card, StatCard, Badge, Avatar, Button, Tabs, OtarieOrb } = window.OtaBillDesignSystem_6d1178;
  React.useEffect(()=>{ if(!document.getElementById("dash-css")){const s=document.createElement("style");s.id="dash-css";s.textContent=dashChartCss;document.head.appendChild(s);} window.refreshIcons&&window.refreshIcons(); });
  const I=window.Icon;

  return (
    <div>
      <div className="dash-grid">
        <StatCard label="Revenue (30d)" value="€48,250" delta="+12.4%" sub="vs last month" icon={I("trending-up")} />
        <StatCard label="Outstanding" value="€12,640" delta="+3%" trend="flat" sub="9 invoices" icon={I("hourglass")} />
        <StatCard label="Overdue" value="€3,120" delta="-8%" trend="down" sub="2 invoices" icon={I("alert-circle")} />
        <StatCard label="Accepted quotes" value="€21,900" delta="+18%" sub="this quarter" icon={I("file-check")} />
      </div>

      <div className="dash-2col">
        <Card padding="none" title="Revenue"
          actions={<Tabs variant="pill" defaultValue="12m" items={[{value:"30d",label:"30d"},{value:"12m",label:"12m"},{value:"all",label:"All"}]} />}>
          <div style={{padding:"16px 20px 12px"}}>
            <div style={{display:"flex", alignItems:"baseline", gap:10, marginBottom:6}}>
              <span style={{fontFamily:"var(--font-mono)", fontSize:30, fontWeight:600, letterSpacing:"-0.02em", color:"var(--text-strong)"}}>€462,180</span>
              <Badge variant="success" dot>+14.2% YTD</Badge>
            </div>
            <RevenueChart/>
          </div>
        </Card>

        <Card title="Quote & invoice status">
          <div style={{display:"flex", flexDirection:"column", gap:20}}>
            <div>
              <div style={{fontSize:13, color:"var(--text-muted)", marginBottom:10, fontWeight:500}}>Invoices · 23 total</div>
              <StatusBar segments={[
                {label:"Paid", value:12, color:"var(--success)"},
                {label:"Pending", value:9, color:"var(--warning)"},
                {label:"Overdue", value:2, color:"var(--danger)"},
              ]}/>
            </div>
            <div>
              <div style={{fontSize:13, color:"var(--text-muted)", marginBottom:10, fontWeight:500}}>Quotes · 8 open</div>
              <StatusBar segments={[
                {label:"Accepted", value:4, color:"var(--teal-500)"},
                {label:"Sent", value:3, color:"var(--chart-3)"},
                {label:"Draft", value:1, color:"var(--gray-300)"},
              ]}/>
            </div>
          </div>
        </Card>
      </div>

      <div className="dash-2col">
        <Card title="Recent activity" padding="none"
          actions={<Button variant="ghost" size="sm" iconRight={I("arrow-right")}>View all</Button>}>
          <div style={{padding:"6px 20px 14px"}}>
            {[
              {n:"Camille Roux", m:"accepted quote Q-2025-014", a:"€2,400", t:"12m ago", b:["success","Accepted"]},
              {n:"Studio Belleville", m:"invoice INV-0142 sent", a:"€5,200", t:"1h ago", b:["info","Sent"]},
              {n:"Nord Agency", m:"paid invoice INV-0138", a:"€3,800", t:"3h ago", b:["success","Paid"]},
              {n:"Lemaire & Co", m:"invoice INV-0131 overdue", a:"€1,120", t:"1d ago", b:["danger","Overdue"]},
            ].map((r,i)=>(
              <div className="dash-row" key={i}>
                <Avatar name={r.n} size="sm" />
                <div style={{flex:1, minWidth:0}}>
                  <div className="nm">{r.n}</div>
                  <div className="mt">{r.m} · {r.t}</div>
                </div>
                <span className="dash-amt">{r.a}</span>
                <Badge variant={r.b[0]} dot>{r.b[1]}</Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card padding="none"
          title={<span style={{display:"flex",alignItems:"center",gap:8}}><OtarieOrb size={20} glow={false}/> Otarie suggests</span>}>
          <div style={{padding:"14px 16px"}}>
            <div className="ai-row">
              <OtarieOrb size={28} state="idle"/>
              <div style={{flex:1}}>
                <div className="ttl">2 invoices are overdue</div>
                <div className="sub">Want me to draft a friendly reminder for Lemaire &amp; Co and one more?</div>
                <div style={{marginTop:10, display:"flex", gap:8}}>
                  <Button variant="ai" size="sm">Draft reminders</Button>
                  <Button variant="ghost" size="sm">Dismiss</Button>
                </div>
              </div>
            </div>
            <div className="ai-row">
              <OtarieOrb size={28} state="idle"/>
              <div style={{flex:1}}>
                <div className="ttl">Quote Q-2025-014 was accepted</div>
                <div className="sub">I can turn it into an invoice and pre-fill the line items.</div>
                <div style={{marginTop:10, display:"flex", gap:8}}>
                  <Button variant="ai" size="sm">Create invoice</Button>
                  <Button variant="ghost" size="sm">Later</Button>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

Object.assign(window, { Dashboard });
