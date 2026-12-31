// Aperçus affichés dans le client MCP (extension MCP Apps, identifiant
// io.modelcontextprotocol/ui, spécification 2026-01-26). Chaque ressource est
// un document HTML autonome : aucun script, style, police ni appel réseau
// externe, donc la politique de sécurité par défaut de l'hôte suffit. La vue
// ne reçoit que le résultat de l'outil (structuredContent et _meta). L'aperçu
// d'un document peut appeler deux outils réservés à la vue, et seulement sur
// un geste de l'utilisateur : update_draft (enregistrer ses corrections) et
// confirm_document (émettre ou envoyer, après une confirmation explicite).

export const UI_MIME_TYPE = "text/html;profile=mcp-app";
export const DOCUMENT_UI_URI = "ui://otabill/document.html";
export const REVIEW_UI_URI = "ui://otabill/bilan.html";

const BASE_CSS = `
:root{color-scheme:light dark;--bg:var(--color-background-primary,light-dark(#ffffff,#191919));--bg2:var(--color-background-secondary,light-dark(#f5f6f8,#232427));--ink:var(--color-text-primary,light-dark(#191919,#efefef));--ink2:var(--color-text-secondary,light-dark(#666666,#9c9c9c));--line:var(--color-border-secondary,light-dark(#e4e6ea,#34363b));--accent:light-dark(#3d4fd6,#8f9bff);--good:light-dark(#0c7a55,#3fcf9c);--warn:light-dark(#a56708,#f0b357);--bad:light-dark(#c32742,#ff7d92);--s1:light-dark(#257de0,#338ced);--s2:light-dark(#f47230,#e76624)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box}html,body{margin:0}
body{font-family:var(--font-sans,system-ui,-apple-system,"Segoe UI",sans-serif);font-size:14px;line-height:1.45;color:var(--ink);background:transparent;padding:2px}
.card{background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:20px;max-width:760px;margin:0 auto}
.muted{color:var(--ink2)}.small{font-size:12px}.num{font-variant-numeric:tabular-nums;white-space:nowrap}
h1{font-size:20px;line-height:1.2;margin:0;font-weight:650;letter-spacing:-.01em}h2{font-size:13px;margin:22px 0 8px;font-weight:600}
.row{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap}
.chip{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:var(--bg2);color:var(--ink2)}
.chip:before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}
.btn{appearance:none;border:0;border-radius:10px;padding:9px 14px;font:inherit;font-weight:600;background:var(--accent);color:var(--bg);cursor:pointer;text-decoration:none;display:inline-block}
.btn:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
table{width:100%;border-collapse:collapse}th{font-size:11px;font-weight:600;color:var(--ink2);text-align:left;padding:6px 0;border-bottom:1px solid var(--line)}
td{padding:9px 0;border-bottom:1px solid var(--line);vertical-align:top}th.r,td.r{text-align:right;padding-left:12px}
.empty{padding:28px 8px;text-align:center;color:var(--ink2)}
`;

// Pont JSON-RPC minimal avec l'hôte (postMessage), sans SDK.
const BRIDGE_JS = `
var pending={},nextId=1,started=false;
function post(m){window.parent.postMessage(m,"*")}
function request(method,params){var id=nextId++;post({jsonrpc:"2.0",id:id,method:method,params:params||{}});return new Promise(function(res,rej){pending[id]={res:res,rej:rej}})}
function notify(method,params){post({jsonrpc:"2.0",method:method,params:params||{}})}
function el(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined&&text!==null)n.textContent=String(text);return n}
function money(v,cur){var n=Number(v)||0;return n.toLocaleString("fr-CH",{minimumFractionDigits:2,maximumFractionDigits:2})+(cur?" "+cur:"")}
function day(s){if(!s)return"";var p=String(s).slice(0,10).split("-");return p.length===3?p[2]+"."+p[1]+"."+p[0]:String(s)}
function applyContext(ctx){if(!ctx)return;var root=document.documentElement;if(ctx.theme)root.setAttribute("data-theme",ctx.theme);var vars=ctx.styles&&ctx.styles.variables;if(vars)for(var k in vars)if(vars[k]&&/^--[a-z0-9-]+$/.test(k))root.style.setProperty(k,vars[k])}
function openLink(url){request("ui/open-link",{url:url}).catch(function(){window.open(url,"_blank","noopener")})}
function reportSize(){notify("ui/notifications/size-changed",{width:Math.ceil(document.documentElement.scrollWidth),height:Math.ceil(document.body.getBoundingClientRect().height)})}
function show(result){var root=document.getElementById("root");root.textContent="";var data=result&&result.structuredContent;if(result&&result.isError||!data){var t=result&&result.content&&result.content[0]&&result.content[0].text;root.appendChild(el("div","card empty",t||"Rien à afficher."))}else{render(root,data,(result._meta&&result._meta.otabill)||{})}reportSize()}
window.addEventListener("message",function(e){var m=e.data;if(!m||m.jsonrpc!=="2.0")return;
if(m.id!==undefined&&!m.method){var p=pending[m.id];if(p){delete pending[m.id];if(m.error)p.rej(new Error(m.error.message||"error"));else p.res(m.result)}return}
if(m.method==="ui/notifications/tool-result")show(m.params);
else if(m.method==="ui/notifications/tool-cancelled")show({isError:true,content:[{type:"text",text:"Action annulée."}]});
else if(m.method==="ui/notifications/host-context-changed")applyContext(m.params);
else if(m.id!==undefined)post({jsonrpc:"2.0",id:m.id,result:{}})});
request("ui/initialize",{protocolVersion:"2026-01-26",appInfo:{name:"OtaBill",version:"1.0.0"},appCapabilities:{availableDisplayModes:["inline"]}}).then(function(r){applyContext(r&&r.hostContext);notify("ui/notifications/initialized",{});if(window.ResizeObserver)new ResizeObserver(reportSize).observe(document.body);reportSize()}).catch(function(){});
`;

const page = (title: string, css: string, script: string) => `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>${BASE_CSS}${css}</style></head>
<body><div id="root"><div class="card empty">Chargement…</div></div>
<script>${script}${BRIDGE_JS}</script></body></html>`;

const DOCUMENT_CSS = `
.parties{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:18px}.label{font-size:11px;color:var(--ink2);margin-bottom:2px}
.desc{white-space:pre-line;color:var(--ink2);font-size:12px;margin-top:2px}
.totals{margin:12px 0 0 auto;width:min(100%,280px)}.totals div{display:flex;justify-content:space-between;padding:4px 0}
.totals .grand{border-top:1px solid var(--line);margin-top:6px;padding-top:10px;font-size:16px;font-weight:650}
.foot{margin-top:20px;padding-top:16px;border-top:1px solid var(--line)}.draft{color:var(--warn)}.paid{color:var(--good)}
.acts{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
.btn2{appearance:none;border:1px solid var(--line);border-radius:10px;padding:8px 13px;font:inherit;font-weight:600;background:transparent;color:var(--ink);cursor:pointer}
.btn2:focus-visible{outline:2px solid var(--ink);outline-offset:2px}.btn[disabled],.btn2[disabled]{opacity:.5;cursor:default}
.panel{margin-top:16px;padding:14px;border-radius:12px;background:var(--bg2)}.panel p{margin:0 0 12px}
.msg{margin-top:12px;font-size:13px;color:var(--bad)}.ok{color:var(--good)}
input,textarea,select{font:inherit;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:7px 9px;width:100%;min-width:0}
input:focus-visible,textarea:focus-visible,select:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
textarea{resize:vertical;min-height:34px}
.eline{display:grid;grid-template-columns:1fr 78px 104px 104px 34px;gap:8px;padding:10px 0;border-bottom:1px solid var(--line);align-items:start}
.eline .full{grid-column:1/-1}.x{appearance:none;border:0;background:transparent;color:var(--ink2);cursor:pointer;font:inherit;font-size:18px;line-height:1;padding:7px 0;border-radius:8px}
.x:focus-visible{outline:2px solid var(--ink)}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
@media(max-width:480px){.hide-s{display:none}.eline{grid-template-columns:62px 1fr 1fr 28px;gap:6px}.eline .lab{grid-column:1/-1}}
`;

const DOCUMENT_JS = `
var cur=null,perm={},mode="view",busy=false,note=null,draftLines=null,draftTitle="";
function callTool(name,args){return request("tools/call",{name:name,arguments:args})}
function tellModel(text){request("ui/update-model-context",{content:[{type:"text",text:text}]}).catch(function(){})}
var UNITS=[["flat","Forfait"],["hour","Heure"],["minute","Minute"],["day","Jour"],["unit","Unité"]];
function unitText(q,u){if(!u)return"";var t=String(u).toLowerCase();return" "+(Number(q)>=2&&!/s$/.test(t)?t+"s":t)}
function render(root,d,p){cur=d;perm=p||{};mode="view";busy=false;draftLines=null;paint()}
function paint(){var root=document.getElementById("root");root.textContent="";root.appendChild(mode==="edit"?editCard():viewCard());reportSize()}
function fail(e){busy=false;note={bad:true,text:(e&&e.message)||"Action impossible pour le moment."};paint()}
function run(name,args,after){busy=true;note=null;paint();callTool(name,args).then(function(r){busy=false;var t=r&&r.content&&r.content[0]&&r.content[0].text;
if(!r||r.isError||!r.structuredContent){note={bad:true,text:t||"Action impossible."};if(mode!=="edit")mode="view";paint();return}
cur=r.structuredContent;perm=(r._meta&&r._meta.otabill)||{};mode="view";draftLines=null;note={bad:false,text:after};if(t)tellModel(t);paint()}).catch(fail)}
function header(card,d){var head=el("div","row");var left=el("div");left.appendChild(el("div","muted small",d.issuer||"OtaBill"));left.appendChild(el("h1",null,d.kind+(d.number?" "+d.number:"")));if(d.title&&mode!=="edit")left.appendChild(el("div","muted",d.title));head.appendChild(left);
var st=String(d.status||"");head.appendChild(el("span","chip"+(d.draft?" draft":d.paidOn?" paid":""),st.charAt(0).toUpperCase()+st.slice(1)));card.appendChild(head);
var parties=el("div","parties");var c=el("div");c.appendChild(el("div","label","Client"));c.appendChild(el("div",null,d.client.name));if(d.client.city)c.appendChild(el("div","muted small",d.client.city));parties.appendChild(c);
var dates=el("div");dates.appendChild(el("div","label","Date"));dates.appendChild(el("div",null,day(d.date)));
var extra=d.type==="quote"?(d.validUntil?"Valable jusqu'au "+day(d.validUntil):""):(d.paidOn?"Payée le "+day(d.paidOn):d.dueOn?"Échéance le "+day(d.dueOn):(d.dueLabel||""));if(extra)dates.appendChild(el("div","muted small",extra));parties.appendChild(dates);card.appendChild(parties)}
function noteRow(card){if(note)card.appendChild(el("div","msg"+(note.bad?"":" ok"),note.text))}
function button(cls,text,fn){var b=el("button",cls,text);b.type="button";if(busy)b.disabled=true;b.addEventListener("click",fn);return b}
function viewCard(){var d=cur,card=el("div","card");header(card,d);
var table=el("table");table.style.marginTop="18px";var hr=el("tr");[["Prestation",""],["Quantité","r hide-s"],["Prix unitaire","r hide-s"],["Total","r"]].forEach(function(h){hr.appendChild(el("th",h[1],h[0]))});var thead=el("thead");thead.appendChild(hr);table.appendChild(thead);
var body=el("tbody");d.lines.forEach(function(l){var tr=el("tr");var td=el("td");td.appendChild(el("div",null,l.label));if(l.description)td.appendChild(el("div","desc",l.description));tr.appendChild(td);
tr.appendChild(el("td","r num hide-s",String(l.quantity).replace(".",",")+unitText(l.quantity,l.unit)));tr.appendChild(el("td","r num hide-s",money(l.unitPrice)));tr.appendChild(el("td","r num",money(l.total)));body.appendChild(tr)});table.appendChild(body);card.appendChild(table);
var totals=el("div","totals");function line(label,value,cls){var r=el("div",cls);r.appendChild(el("span",cls?null:"muted",label));r.appendChild(el("span","num",value));totals.appendChild(r)}
if(d.vat&&d.vat.length){line("Total hors taxes",money(d.subtotal,d.currency));d.vat.forEach(function(v){line("TVA "+String(v.ratePercent).replace(".",",")+" %",money(v.amount,d.currency))})}
line(d.vat&&d.vat.length?"Total TTC":"Total",money(d.total,d.currency),"grand");card.appendChild(totals);
if(mode==="issue"||mode==="send")card.appendChild(confirmPanel(d));
noteRow(card);
var foot=el("div","foot row");foot.style.alignItems="center";var info=el("div","muted small");info.style.flex="1";info.style.minWidth="180px";
info.textContent=d.draft?(d.type==="quote"?"Brouillon enregistré dans OtaBill. Rien n'est envoyé sans ton accord.":"Brouillon enregistré dans OtaBill. Rien n'est émis ni envoyé sans ton accord."):(d.paymentTerms||"");foot.appendChild(info);
var acts=el("div","acts"),actions=perm.actions||[],plain=mode==="view";
if(perm.canEdit&&plain)acts.appendChild(button("btn2","Modifier",function(){startEdit()}));
if(plain&&actions.indexOf("issue")>=0)acts.appendChild(button("btn2","Émettre",function(){mode="issue";note=null;paint()}));
if(plain&&actions.indexOf("send")>=0)acts.appendChild(button("btn2","Envoyer au client",function(){mode="send";note=null;paint()}));
acts.appendChild(button("btn",d.draft?"Relire dans OtaBill":"Ouvrir dans OtaBill",function(){openLink(d.url)}));foot.appendChild(acts);card.appendChild(foot);return card}
function confirmPanel(d){var p=el("div","panel"),issue=mode==="issue",what=(d.type==="quote"?"le devis":"la facture")+(d.number?" "+d.number:""),sum=money(d.total,d.currency),q;
if(issue)q="Émettre "+what+" de "+sum+" pour "+d.client.name+" ? Une facture émise ne peut plus être modifiée.";
else if(perm.review)q="Ce client a été créé par l'assistant. Vérifie d'abord sa fiche dans OtaBill (son adresse email surtout), puis recharge l'aperçu.";
else if(!perm.recipient)q="Ce client n'a pas d'adresse email. Ajoute-la sur sa fiche dans OtaBill, puis recharge l'aperçu.";
else q="Envoyer "+what+" de "+sum+" à "+d.client.name+" ("+perm.recipient+") ? L'email part tout de suite, avec le PDF.";
p.appendChild(el("p",null,q));var acts=el("div","acts");acts.appendChild(button("btn2","Annuler",function(){mode="view";paint()}));
if(!issue&&perm.review&&perm.clientUrl)acts.appendChild(button("btn","Vérifier la fiche",function(){openLink(perm.clientUrl)}));
else if(issue||perm.recipient){var act=mode;acts.appendChild(button("btn",busy?"En cours…":(issue?"Confirmer l'émission":"Confirmer l'envoi"),function(){
run("confirm_document",{type:d.type,id:d.id,version:d.version,action:act,ticket:perm.ticket||""},issue?"Facture émise.":"Email envoyé au client.")}))}
p.appendChild(acts);return p}
function startEdit(){draftTitle=cur.title||"";draftLines=cur.lines.map(function(l){return{label:l.label,description:l.description||"",quantity:String(l.quantity),unitPrice:String(l.unitPrice),unit:l.unitCode||"flat",vatRateCode:l.vatRateCode||null}});mode="edit";note=null;paint()}
function field(labelText,node){var w=el("label");w.appendChild(el("span","sr",labelText));w.appendChild(node);return w}
function input(type,value,ph,fn){var n=document.createElement(type==="area"?"textarea":"input");if(type!=="area"){n.type=type==="num"?"number":"text";if(type==="num"){n.min="0";n.step="any";n.inputMode="decimal"}}else n.rows=Math.min(6,Math.max(1,String(value).split("\\n").length));n.value=value;n.placeholder=ph;if(busy)n.disabled=true;n.addEventListener("input",function(){fn(n.value);if(type==="num")sumEdit()});return n}
function num(v){return Number(String(v).replace(",","."))}
function sumEdit(){var t=0;draftLines.forEach(function(l){var v=num(l.quantity)*num(l.unitPrice);if(isFinite(v))t+=v});var n=document.getElementById("esum");if(n)n.textContent=money(Math.round(t*100)/100,cur.currency)}
function editCard(){var d=cur,card=el("div","card");header(card,d);
var tw=el("div");tw.style.marginTop="18px";tw.appendChild(el("div","label","Objet"));tw.appendChild(field("Objet",input("text",draftTitle,"Objet du document",function(v){draftTitle=v})));card.appendChild(tw);
var list=el("div");list.style.marginTop="8px";draftLines.forEach(function(l,i){var row=el("div","eline");
var lab=field("Prestation "+(i+1),input("text",l.label,"Prestation",function(v){l.label=v}));lab.className="lab";row.appendChild(lab);
row.appendChild(field("Quantité",input("num",l.quantity,"Qté",function(v){l.quantity=v})));
var sel=document.createElement("select");UNITS.forEach(function(u){var o=el("option",null,u[1]);o.value=u[0];if(u[0]===l.unit)o.selected=true;sel.appendChild(o)});if(busy)sel.disabled=true;sel.addEventListener("change",function(){l.unit=sel.value});row.appendChild(field("Unité",sel));
row.appendChild(field("Prix unitaire hors taxes",input("num",l.unitPrice,"Prix",function(v){l.unitPrice=v})));
var x=button("x","×",function(){if(draftLines.length>1){draftLines.splice(i,1);paint()}});x.setAttribute("aria-label","Supprimer la ligne "+(i+1));if(draftLines.length<2)x.disabled=true;row.appendChild(x);
var full=field("Détail",input("area",l.description,"Détail (facultatif)",function(v){l.description=v}));full.className="full";row.appendChild(full);list.appendChild(row)});card.appendChild(list);
var more=el("div","row");more.style.marginTop="12px";more.style.alignItems="center";more.appendChild(button("btn2","Ajouter une ligne",function(){if(draftLines.length<30){draftLines.push({label:"",description:"",quantity:"1",unitPrice:"0",unit:"flat",vatRateCode:null});paint()}}));
var sum=el("div","muted");sum.appendChild(document.createTextNode("Total hors taxes "));var sv=el("strong","num");sv.id="esum";sum.appendChild(sv);more.appendChild(sum);card.appendChild(more);
noteRow(card);
var foot=el("div","foot row");foot.style.alignItems="center";var info=el("div","muted small","La TVA et le total sont recalculés à l'enregistrement.");info.style.flex="1";info.style.minWidth="180px";foot.appendChild(info);
var acts=el("div","acts");acts.appendChild(button("btn2","Annuler",function(){mode="view";note=null;paint()}));acts.appendChild(button("btn",busy?"Enregistrement…":"Enregistrer",save));foot.appendChild(acts);card.appendChild(foot);
setTimeout(sumEdit,0);return card}
function save(){var lines=[],bad=null;draftLines.forEach(function(l,i){var q=num(l.quantity),p=num(l.unitPrice);if(!String(l.label).trim())bad="La ligne "+(i+1)+" n'a pas d'intitulé.";else if(!(q>0))bad="La quantité de la ligne "+(i+1)+" doit être positive.";else if(!(p>=0))bad="Le prix de la ligne "+(i+1)+" est invalide.";
var o={label:String(l.label).trim(),quantity:q,unitPrice:p,unit:l.unit};if(String(l.description).trim())o.description=String(l.description).trim();if(l.vatRateCode)o.vatRateCode=l.vatRateCode;lines.push(o)});
if(bad){note={bad:true,text:bad};paint();return}
var args={type:cur.type,id:cur.id,version:cur.version,lines:lines};if(String(draftTitle).trim())args.title=String(draftTitle).trim();
run("update_draft",args,"Brouillon enregistré.")}
`;

const REVIEW_CSS = `
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr));gap:10px;margin-top:16px}
.tile{background:var(--bg2);border-radius:12px;padding:12px}.tile .v{font-size:19px;font-weight:650;letter-spacing:-.01em;margin-top:2px}
.chart{display:flex;align-items:flex-end;gap:6px;height:150px;margin-top:38px;border-bottom:1px solid var(--line);position:relative}
.month{flex:1;display:flex;align-items:flex-end;justify-content:center;gap:2px;height:100%;min-width:0;position:relative;outline:0}
.bar{width:42%;max-width:16px;border-radius:4px 4px 0 0;min-height:0}.b1{background:var(--s1)}.b2{background:var(--s2)}
.month:hover,.month:focus-visible{background:var(--bg2)}
.axis{display:flex;gap:6px;margin-top:4px}.axis span{flex:1;text-align:center;font-size:10px;color:var(--ink2);min-width:0;overflow:hidden}
.legend{display:flex;gap:14px;font-size:12px;color:var(--ink2);margin-bottom:10px;flex-wrap:wrap}.legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.tip{position:absolute;top:-34px;left:50%;transform:translateX(-50%);background:var(--ink);color:var(--bg);font-size:11px;padding:6px 8px;border-radius:8px;white-space:nowrap;pointer-events:none;display:none;z-index:2}
.month:hover .tip,.month:focus-visible .tip{display:block}.month:nth-child(-n+2) .tip{left:0;transform:none}.month:nth-last-child(-n+2) .tip{left:auto;right:0;transform:none}
.age{display:grid;grid-template-columns:minmax(120px,1.3fr) 2fr auto;gap:10px;align-items:center;padding:5px 0}.track{height:8px;border-radius:4px;background:var(--bg2);overflow:hidden}.fill{height:100%;border-radius:4px;background:var(--s1)}
.sig{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)}.sig:last-child{border-bottom:0}.tag{flex:none;width:86px;font-size:11px;font-weight:650}
@media(max-width:520px){.tip{white-space:normal;width:150px}.axis span{font-size:9px;overflow:visible}.chart,.axis{gap:3px}}
.alert{color:var(--bad)}.watch{color:var(--warn)}.good{color:var(--good)}.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:0 28px}
`;

const REVIEW_JS = `
var MONTHS=["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];
function pct(v){return v===null||v===undefined?"n.d.":String(v).replace(".",",")+" %"}
function render(root,d){var cur=d.currency,card=el("div","card");
var head=el("div","row");var left=el("div");left.appendChild(el("div","muted small","OtaBill"));left.appendChild(el("h1",null,"Bilan du compte"));left.appendChild(el("div","muted small","Douze mois glissants, montants en "+cur));head.appendChild(left);card.appendChild(head);
var tiles=el("div","tiles");function tile(label,value,sub){var t=el("div","tile");t.appendChild(el("div","muted small",label));t.appendChild(el("div","v num",value));if(sub)t.appendChild(el("div","muted small",sub));tiles.appendChild(t)}
var a=d.activity,g=a.growthPercent;tile("Facturé",money(a.invoicedLast12Months),g===null?a.invoiceCount+" facture(s)":(g>=0?"+":"")+String(g).replace(".",",")+" % sur un an");
tile("Encaissé",money(a.receivedLast12Months),"Facture moyenne "+money(a.averageInvoice));
tile("À encaisser",money(d.receivables.outstanding),d.receivables.overdue>0?"dont "+money(d.receivables.overdue)+" en retard":"Rien en retard");
tile("Devis acceptés",pct(d.quotes.acceptanceRatePercent),d.quotes.accepted+" sur "+(d.quotes.accepted+d.quotes.refused)+" tranchés");
tile("Délai de paiement",d.payments.averageDaysToPay===null?"n.d.":d.payments.averageDaysToPay+" jours",d.payments.paidLatePercent===null?"":pct(d.payments.paidLatePercent)+" payées en retard");card.appendChild(tiles);
card.appendChild(el("h2",null,"Facturé et encaissé par mois"));var legend=el("div","legend");[["b1","Facturé"],["b2","Encaissé"]].forEach(function(s){var sp=el("span");var i=el("i",s[0]);sp.appendChild(i);sp.appendChild(document.createTextNode(s[1]));legend.appendChild(sp)});card.appendChild(legend);
var max=1;a.monthly.forEach(function(m){max=Math.max(max,m.invoiced,m.received)});var chart=el("div","chart"),axis=el("div","axis");chart.setAttribute("role","img");chart.setAttribute("aria-label","Facturé et encaissé par mois sur douze mois");
a.monthly.forEach(function(m){var name=MONTHS[Number(m.month.slice(5,7))-1]+" "+m.month.slice(0,4);var col=el("div","month");col.tabIndex=0;
var b1=el("div","bar b1");b1.style.height=(m.invoiced/max*100)+"%";var b2=el("div","bar b2");b2.style.height=(m.received/max*100)+"%";col.appendChild(b1);col.appendChild(b2);
col.appendChild(el("div","tip",name+" · facturé "+money(m.invoiced)+" · encaissé "+money(m.received)));chart.appendChild(col);axis.appendChild(el("span",null,MONTHS[Number(m.month.slice(5,7))-1]))});card.appendChild(chart);card.appendChild(axis);
var cols=el("div","cols");
var c1=el("div");c1.appendChild(el("h2",null,"Encours par ancienneté"));var amax=1;d.receivables.aging.forEach(function(r){amax=Math.max(amax,r.amount)});
d.receivables.aging.forEach(function(r){var row=el("div","age");row.appendChild(el("div","small",r.bucket));var tr=el("div","track"),f=el("div","fill");f.style.width=(r.amount/amax*100)+"%";tr.appendChild(f);row.appendChild(tr);row.appendChild(el("div","small num",money(r.amount)+" ("+r.count+")"));c1.appendChild(row)});cols.appendChild(c1);
var c2=el("div");c2.appendChild(el("h2",null,"Principaux clients"));if(!d.clients.top.length)c2.appendChild(el("div","muted small","Aucune facture sur la période."));
d.clients.top.forEach(function(c){var row=el("div","age");row.appendChild(el("div","small",c.name));var tr=el("div","track"),f=el("div","fill");f.style.width=c.sharePercent+"%";tr.appendChild(f);row.appendChild(tr);row.appendChild(el("div","small num",pct(c.sharePercent)));c2.appendChild(row)});cols.appendChild(c2);card.appendChild(cols);
card.appendChild(el("h2",null,"Points d'attention"));var labels={alert:"À traiter",watch:"À surveiller",good:"Point fort"};if(!d.signals.length)card.appendChild(el("div","muted small","Rien à signaler."));
d.signals.forEach(function(s){var row=el("div","sig");row.appendChild(el("div","tag "+s.level,labels[s.level]||""));row.appendChild(el("div",null,s.message));card.appendChild(row)});root.appendChild(card)}
`;

export type UiResource = { uri: string; name: string; title: string; description: string; html: string };

export const UI_RESOURCES: UiResource[] = [
  {
    uri: DOCUMENT_UI_URI,
    name: "otabill_document",
    title: "Aperçu d'un devis ou d'une facture",
    description: "Aperçu d'un devis ou d'une facture OtaBill, avec un bouton pour l'ouvrir dans OtaBill.",
    html: page("Aperçu OtaBill", DOCUMENT_CSS, DOCUMENT_JS),
  },
  {
    uri: REVIEW_UI_URI,
    name: "otabill_bilan",
    title: "Bilan du compte",
    description: "Tableau de bord du bilan : chiffres clés, douze mois d'activité, encours et points d'attention.",
    html: page("Bilan OtaBill", REVIEW_CSS, REVIEW_JS),
  },
];
