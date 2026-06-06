/* OtaBill UI kit — Invoice / quote editor with a live PDF preview and visual
   document settings (toggles update the preview in real time). */

const invCss = `
.inv{ display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:20px; align-items:start; }
.inv__head{ display:flex; align-items:center; gap:14px; margin-bottom:18px; }
.inv__head .h{ font-size:var(--fs-h1); font-weight:var(--fw-semibold); color:var(--text-strong); letter-spacing:-0.02em; }
.inv__head .spacer{ flex:1; }
.editor{ display:flex; flex-direction:column; gap:16px; }
.fieldgrid{ display:grid; grid-template-columns:1fr 1fr; gap:14px; }
.li-head, .li-row{ display:grid; grid-template-columns:1fr 64px 92px 92px 28px; gap:10px; align-items:center; }
.li-head{ padding:0 2px 8px; font-size:11px; text-transform:uppercase; letter-spacing:.06em; color:var(--text-subtle); font-weight:600; }
.li-row{ padding:8px 0; border-top:1px solid var(--divider); }
.li-row .num{ font-family:var(--font-mono); font-variant-numeric:tabular-nums; text-align:right; font-size:var(--fs-body-sm); color:var(--text-body); }
.li-amt{ font-family:var(--font-mono); font-variant-numeric:tabular-nums; text-align:right; font-weight:var(--fw-semibold); color:var(--text-strong); font-size:var(--fs-body-sm); }
.li-del{ display:grid; place-items:center; color:var(--text-subtle); cursor:pointer; }
.li-del svg{ width:15px; height:15px; }
.totals{ display:flex; flex-direction:column; gap:7px; margin-left:auto; width:240px; margin-top:14px; }
.totals .r{ display:flex; justify-content:space-between; font-size:var(--fs-body-sm); color:var(--text-muted); }
.totals .r .v{ font-family:var(--font-mono); font-variant-numeric:tabular-nums; color:var(--text-body); }
.totals .grand{ display:flex; justify-content:space-between; padding-top:9px; border-top:1.5px solid var(--border-strong); }
.totals .grand .l{ font-weight:var(--fw-semibold); color:var(--text-strong); }
.totals .grand .v{ font-family:var(--font-mono); font-weight:var(--fw-semibold); font-size:18px; color:var(--text-strong); }

.set-row{ display:flex; align-items:center; justify-content:space-between; gap:12px; padding:11px 0; border-bottom:1px solid var(--divider); }
.set-row:last-child{ border-bottom:none; }
.set-row .l{ font-size:var(--fs-body); color:var(--text-body); }
.set-row .d{ font-size:var(--fs-caption); color:var(--text-muted); margin-top:1px; }
.swatches{ display:flex; gap:7px; }
.sw{ width:24px; height:24px; border-radius:var(--radius-pill); cursor:pointer; border:2px solid transparent; box-shadow:var(--hairline); }
.sw[data-on="true"]{ border-color:var(--text-strong); }

/* PDF preview */
.preview-wrap{ position:sticky; top:0; }
.paper{ background:#fff; color:#1A1F26; border:1px solid var(--border); border-radius:var(--radius-md);
  box-shadow:var(--shadow-lg); padding:30px 30px 26px; font-size:12px; aspect-ratio:1/1.414; overflow:hidden; }
.paper__top{ display:flex; justify-content:space-between; align-items:flex-start; }
.paper__brand{ display:flex; align-items:center; gap:9px; }
.paper__brand .mk{ width:30px; height:30px; border-radius:9px; display:grid; place-items:center; color:#fff; font-weight:700; font-family:var(--font-sans); }
.paper__brand .nm{ font-weight:600; font-size:15px; color:#0E1116; }
.paper__doc{ text-align:right; }
.paper__doc .lbl{ font-size:9px; letter-spacing:.14em; text-transform:uppercase; color:#8A93A0; font-weight:600; }
.paper__doc .id{ font-family:var(--font-mono); font-size:13px; color:#0E1116; font-weight:600; }
.paper__meta{ display:flex; justify-content:space-between; margin-top:24px; gap:20px; }
.paper__meta .k{ font-size:9px; letter-spacing:.1em; text-transform:uppercase; color:#9AA3AE; font-weight:600; margin-bottom:4px; }
.paper__meta .v{ font-size:11px; color:#272D35; line-height:1.5; }
.paper table{ width:100%; border-collapse:collapse; margin-top:22px; }
.paper th{ text-align:left; font-size:9px; letter-spacing:.08em; text-transform:uppercase; color:#9AA3AE; padding:0 0 8px; border-bottom:1px solid #E5E9ED; }
.paper th.r, .paper td.r{ text-align:right; }
.paper td{ padding:8px 0; border-bottom:1px solid #F1F3F6; font-size:11px; color:#3A424C; }
.paper td.amt{ font-family:var(--font-mono); font-variant-numeric:tabular-nums; color:#181C22; font-weight:500; }
.paper__totals{ width:46%; margin-left:auto; margin-top:14px; }
.paper__totals .r{ display:flex; justify-content:space-between; font-size:11px; color:#6B7480; padding:3px 0; }
.paper__totals .r .v{ font-family:var(--font-mono); color:#272D35; }
.paper__totals .grand{ display:flex; justify-content:space-between; padding-top:8px; margin-top:4px; border-top:2px solid; }
.paper__totals .grand .l{ font-weight:700; color:#0E1116; font-size:12px; }
.paper__totals .grand .v{ font-family:var(--font-mono); font-weight:700; font-size:15px; }
.paper__notes{ margin-top:20px; padding:12px 14px; background:#F6F8FA; border-radius:8px; font-size:10px; color:#4E5762; line-height:1.6; }
.paper__stamp{ position:absolute; top:120px; right:36px; transform:rotate(-12deg); border:3px solid var(--success); color:var(--success);
  font-weight:800; font-size:22px; letter-spacing:.08em; padding:4px 14px; border-radius:8px; opacity:.85; }
.zoombar{ display:flex; align-items:center; gap:8px; margin-bottom:10px; }
`;

const ACCENTS = { teal:"#0E9C8A", coral:"#FF6B5E", ink:"#181C22", blue:"#2563EB" };

function InvoiceEditor(){
  const { Card, Button, Input, Select, Switch, Badge, Avatar, Tabs } = window.OtaBillDesignSystem_6d1178;
  React.useEffect(()=>{ if(!document.getElementById("inv-css")){const s=document.createElement("style");s.id="inv-css";s.textContent=invCss;document.head.appendChild(s);} window.refreshIcons&&window.refreshIcons(); });
  const I = window.Icon;

  const [items, setItems] = React.useState([
    { d:"Brand & UI design — 3 pages", q:1, p:1200 },
    { d:"Development & integration", q:1, p:980 },
    { d:"Copywriting pass", q:1, p:220 },
  ]);
  const [set, setSet] = React.useState({ logo:true, notes:true, vat:true, paid:false, accent:"teal" });
  const upd = (k,v)=> setSet(s=>({...s,[k]:v}));

  const sub = items.reduce((a,it)=>a+it.q*it.p,0);
  const vat = set.vat ? sub*0.2 : 0;
  const total = sub+vat;
  const money = n => "€"+n.toLocaleString("en-US",{minimumFractionDigits:2, maximumFractionDigits:2});
  const accent = ACCENTS[set.accent];

  return (
    <div>
      <div className="inv__head">
        <span className="h">Invoice INV-0143</span>
        <Badge variant="warning" dot>Draft</Badge>
        <span className="spacer"/>
        <Button variant="ghost" iconLeft={I("save")}>Save</Button>
        <Button variant="secondary" iconLeft={I("download")}>Download PDF</Button>
        <Button variant="primary" iconLeft={I("send")}>Send invoice</Button>
      </div>

      <div className="inv">
        {/* EDITOR */}
        <div className="editor">
          <Card title="Client & details">
            <div className="fieldgrid">
              <div>
                <label style={{fontSize:13,fontWeight:500,color:"var(--text-body)",display:"block",marginBottom:6}}>Bill to</label>
                <Select defaultValue="camille">
                  <option value="camille">Camille Roux Studio</option>
                  <option value="nord">Nord Agency</option>
                  <option value="belleville">Studio Belleville</option>
                </Select>
              </div>
              <Input label="Invoice date" defaultValue="12 Mar 2025" />
              <Input label="Due date" defaultValue="26 Mar 2025" />
              <div>
                <label style={{fontSize:13,fontWeight:500,color:"var(--text-body)",display:"block",marginBottom:6}}>Currency</label>
                <Select defaultValue="eur"><option value="eur">EUR €</option><option value="usd">USD $</option></Select>
              </div>
            </div>
          </Card>

          <Card title="Line items" padding="none"
            actions={<Button variant="ai" size="sm" iconLeft={<window.OtarieOrbInline/>}>Suggest items</Button>}>
            <div style={{padding:"12px 20px 18px"}}>
              <div className="li-head"><span>Description</span><span style={{textAlign:"right"}}>Qty</span><span style={{textAlign:"right"}}>Price</span><span style={{textAlign:"right"}}>Amount</span><span></span></div>
              {items.map((it,i)=>(
                <div className="li-row" key={i}>
                  <span style={{fontSize:13,color:"var(--text-strong)",fontWeight:500}}>{it.d}</span>
                  <span className="num">{it.q}</span>
                  <span className="num">{money(it.p)}</span>
                  <span className="li-amt">{money(it.q*it.p)}</span>
                  <span className="li-del" onClick={()=>setItems(items.filter((_,j)=>j!==i))}>{I("trash-2")}</span>
                </div>
              ))}
              <button onClick={()=>setItems([...items,{d:"New item",q:1,p:0}])} style={{marginTop:12, display:"flex", alignItems:"center", gap:7, background:"none", border:"1px dashed var(--border-strong)", borderRadius:"var(--radius-md)", padding:"8px 12px", color:"var(--text-muted)", cursor:"pointer", fontSize:13, fontWeight:500, width:"100%", justifyContent:"center"}}>{I("plus")} Add line item</button>
              <div className="totals">
                <div className="r"><span>Subtotal</span><span className="v">{money(sub)}</span></div>
                {set.vat && <div className="r"><span>VAT · 20%</span><span className="v">{money(vat)}</span></div>}
                <div className="grand"><span className="l">Total due</span><span className="v">{money(total)}</span></div>
              </div>
            </div>
          </Card>

          <Card title={<span style={{display:"flex",alignItems:"center",gap:8}}>{I("sliders-horizontal")} Document settings</span>}>
            <div className="set-row"><div><div className="l">Show logo &amp; header</div></div><Switch checked={set.logo} onChange={e=>upd("logo",e.target.checked)} /></div>
            <div className="set-row"><div><div className="l">Payment notes</div><div className="d">Bank details &amp; terms at the bottom</div></div><Switch checked={set.notes} onChange={e=>upd("notes",e.target.checked)} /></div>
            <div className="set-row"><div><div className="l">VAT breakdown</div></div><Switch checked={set.vat} onChange={e=>upd("vat",e.target.checked)} /></div>
            <div className="set-row"><div><div className="l">Mark as paid</div><div className="d">Stamp the document</div></div><Switch checked={set.paid} onChange={e=>upd("paid",e.target.checked)} /></div>
            <div className="set-row"><div><div className="l">Accent color</div></div>
              <div className="swatches">
                {Object.entries(ACCENTS).map(([k,v])=>(<span key={k} className="sw" style={{background:v}} data-on={set.accent===k} onClick={()=>upd("accent",k)} />))}
              </div>
            </div>
          </Card>
        </div>

        {/* PREVIEW */}
        <div className="preview-wrap">
          <div className="zoombar">
            <Tabs variant="pill" defaultValue="pdf" items={[{value:"pdf",label:"PDF preview"},{value:"email",label:"Email"}]} />
            <span style={{flex:1}}/>
            <Badge variant="neutral">A4 · live</Badge>
          </div>
          <div className="paper">
            {set.paid && <div className="paper__stamp">PAID</div>}
            <div className="paper__top">
              {set.logo ? (
                <div className="paper__brand">
                  <span className="mk" style={{background:accent}}>O</span>
                  <span className="nm">OtaBill</span>
                </div>
              ) : <span/>}
              <div className="paper__doc">
                <div className="lbl">Invoice</div>
                <div className="id">INV-0143</div>
              </div>
            </div>
            <div className="paper__meta">
              <div><div className="k">Billed to</div><div className="v"><b>Camille Roux Studio</b><br/>14 rue de Belleville<br/>75020 Paris, France</div></div>
              <div style={{textAlign:"right"}}><div className="k">Issued / Due</div><div className="v">12 Mar 2025<br/>26 Mar 2025</div></div>
            </div>
            <table>
              <thead><tr><th>Description</th><th className="r">Qty</th><th className="r">Price</th><th className="r">Amount</th></tr></thead>
              <tbody>
                {items.map((it,i)=>(<tr key={i}><td>{it.d}</td><td className="r">{it.q}</td><td className="r amt">{money(it.p)}</td><td className="r amt">{money(it.q*it.p)}</td></tr>))}
              </tbody>
            </table>
            <div className="paper__totals">
              <div className="r"><span>Subtotal</span><span className="v">{money(sub)}</span></div>
              {set.vat && <div className="r"><span>VAT · 20%</span><span className="v">{money(vat)}</span></div>}
              <div className="grand" style={{borderColor:accent}}><span className="l">Total due</span><span className="v" style={{color:accent}}>{money(total)}</span></div>
            </div>
            {set.notes && <div className="paper__notes"><b>Payment</b> · IBAN FR76 3000 4000 0312 3456 7890 143 · Due within 14 days. Late payments incur 10% annual interest. Thank you for your business.</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { InvoiceEditor });
