/* Vatayan Labs — Direct vs Regular mutual fund cost calculator. Page: /tools/direct-vs-regular/ */
{
const CATS={"Flexi Cap":13.5,"Large Cap":12.5,"Mid Cap":14.5,"Small Cap":15.5,"ELSS":13.5,"Index (Nifty 50)":12,"Hybrid":11.5,"Corporate Bond":7.5};
const FUNDS=[
["Flexi Cap","Parag Parikh Flexi Cap",0.63,1.35],["Flexi Cap","HDFC Flexi Cap",0.81,1.40],["Flexi Cap","Kotak Flexicap",0.62,1.48],
["Large Cap","ICICI Pru Large Cap",0.86,1.43],["Large Cap","Nippon India Large Cap",0.68,1.50],["Large Cap","SBI Large Cap",0.82,1.49],
["Mid Cap","Motilal Oswal Midcap",0.58,1.56],["Mid Cap","HDFC Mid Cap",0.74,1.39],["Mid Cap","Kotak Midcap",0.38,1.40],
["Small Cap","Nippon India Small Cap",0.67,1.40],["Small Cap","SBI Small Cap",0.69,1.56],["Small Cap","Quant Small Cap",0.66,1.57],
["ELSS","Mirae Asset ELSS Tax Saver",0.58,1.53],["ELSS","Axis ELSS Tax Saver",0.82,1.55],["ELSS","Quant ELSS Tax Saver",0.75,1.74],
["Index (Nifty 50)","UTI Nifty 50 Index",0.18,0.30],["Index (Nifty 50)","HDFC Nifty 50 Index",0.20,0.38],["Index (Nifty 50)","ICICI Pru Nifty 50 Index",0.17,0.35],
["Hybrid","ICICI Pru Equity & Debt",0.98,1.59],["Hybrid","HDFC Balanced Advantage",0.77,1.36],["Hybrid","SBI Equity Hybrid",0.72,1.38],
["Corporate Bond","HDFC Corporate Bond",0.36,0.61],["Corporate Bond","ICICI Pru Corporate Bond",0.35,0.57],["Corporate Bond","ABSL Corporate Bond",0.34,0.52]
].map(([c,n,d,r],i)=>({i,c,n,d,r}));
const STOPS=[1,3,5,10,15,20,25,30,40,50];
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=v=>{const a=Math.abs(v),s=v<0?"−":"";if(a>=1e7)return s+"₹"+(a/1e7).toFixed(a>=1e9?0:2)+" Cr";if(a>=1e5)return s+"₹"+(a/1e5).toFixed(2)+" L";return s+"₹"+Math.round(a).toLocaleString("en-IN")};
const sh=v=>{const a=Math.abs(v);if(a>=1e7)return(a/1e7).toFixed(a>=1e8?0:1)+"Cr";if(a>=1e5)return(a/1e5).toFixed(0)+"L";if(a>=1e3)return(a/1e3).toFixed(0)+"k";return Math.round(a)+""};
const pc=v=>(v*100).toFixed(v<0.1?1:0)+"%";
const isDebt=c=>c==="Corporate Bond";
const tax=(v,cost,debt)=>debt?Math.max(0,v-cost)*0.30:Math.max(0,v-cost-125000)*0.125;

function sim(o,years){
  const rd=Math.pow(1+o.g-o.td,1/12)-1,rr=Math.pow(1+o.g-o.tr,1/12)-1;
  let D=o.lump,R=o.lump,F=o.lump,I=o.lump,C=0,FT=0;const out=[{y:0,I,D,R,F,C,FT}];
  for(let y=0;y<years;y++){const s=o.sip*Math.pow(1+o.step,y);
    for(let m=0;m<12;m++){C+=(R+s)*(o.tr-o.td)/12;D=(D+s)*(1+rd);R=(R+s)*(1+rr);F=(F+s)*(1+rd);I+=s}
    if(o.fee>0){const f=Math.min(F,o.fee*Math.pow(1+o.inf,y));F-=f;FT+=f}
    out.push({y:y+1,I,D,R,F,C,FT})}
  return out}

const IDS=["cat","fund","td","tr","g","sip","step","lump","h","inf","fee","cV","cG","cS","cN","cC","sV","sC","sH","sN"];
const DEF={cat:"Flexi Cap",fund:"0",sip:25000,step:10,lump:0,h:30,inf:6,fee:0,cV:6000000,cG:600000,cS:50000,cN:10,cC:5000000,sV:6000000,sC:4000000,sH:"1",sN:15};
let st={};try{st=JSON.parse(localStorage.getItem("vl-dvr-v1")||"{}")}catch(e){}
let logScale=false,boardCat="All";

$("cat").innerHTML=Object.keys(CATS).map(c=>`<option>${esc(c)}</option>`).join("");
function fillFunds(keep){const c=$("cat").value;$("fund").innerHTML=FUNDS.filter(f=>f.c===c).map(f=>`<option value="${f.i}">${esc(f.n)}</option>`).join("");
  if(keep!=null&&FUNDS[keep]&&FUNDS[keep].c===c)$("fund").value=keep}
function loadFund(){const f=FUNDS[+$("fund").value];$("td").value=f.d;$("tr").value=f.r;$("g").value=CATS[f.c]}
$("cat").value=st.cat&&CATS[st.cat]!=null?st.cat:DEF.cat;fillFunds(st.fund!=null?+st.fund:0);
for(const k of IDS){if(k==="cat"||k==="fund")continue;if(st[k]!=null&&st[k]!=="")$(k).value=st[k];else if(DEF[k]!=null)$(k).value=DEF[k]}
if(st.td==null)loadFund();

const num=id=>{const v=parseFloat($(id).value);return isFinite(v)?v:0};
function inputs(){return{g:num("g")/100,td:num("td")/100,tr:num("tr")/100,sip:num("sip"),step:num("step")/100,lump:num("lump"),fee:num("fee"),inf:num("inf")/100}}

let rows=[],H=30,O;
function render(){
  O=inputs();H=Math.max(1,Math.min(50,Math.round(num("h"))));$("hv").textContent=H+(H===1?" year":" years");
  const f=FUNDS[+$("fund").value],debt=isDebt(f.c);
  rows=sim(O,90);const e=rows[H],gap=e.D-e.R,share=e.D>0?gap/e.D:0,dl=O.tr-O.td;
  $("legF").style.display=O.fee>0?"":"none";
  $("title").textContent=gap>0?`Over ${H} years, Regular costs you ${fmt(gap)}`:"Pick a fund and amount to see the gap";
  $("gapBig").textContent=fmt(gap);
  $("gapSub").innerHTML=`${esc(f.n)} · ${pc(share)} of your Direct corpus<br>for a ${(dl*100).toFixed(2)}% a year difference in expense ratio`;
  // months later regular reaches same corpus
  let late="never in 40 more years";for(let k=1;k<rows.length;k++)if(rows[k].R>=e.D){const a=rows[k-1].R,b=rows[k].R,yrs=k-1+(e.D-a)/(b-a)-H;late=yrs<1?Math.round(yrs*12)+" months later":yrs.toFixed(1)+" years later";break}
  // SIP needed in regular to match
  const a1=sim({...O,sip:1,lump:0,fee:0},H)[H].R,b1=sim({...O,sip:0,fee:0},H)[H].R;
  const need=O.sip>0?`₹${Math.round((e.D-b1)/a1).toLocaleString("en-IN")}/month instead of ₹${Math.round(O.sip).toLocaleString("en-IN")}`:(O.lump>0?`${fmt(O.lump*e.D/e.R)} lump sum instead of ${fmt(O.lump)}`:"–");
  const tD=tax(e.D,e.I,debt),tR=tax(e.R,e.I,debt),infl=Math.pow(1+O.inf,H);
  const K=[[fmt(e.I),"You invest"],[fmt(e.D),"Direct corpus"],[fmt(e.R),"Regular corpus"],[fmt(e.C),"Commission paid out of your money"],
    [fmt((e.D-tD)-(e.R-tR)),"Gap after tax at exit"],[fmt(gap/infl),"Gap in today's rupees"],[late,"Regular reaches the Direct corpus"],[need,"Regular SIP needed to match Direct"]];
  if(O.fee>0)K.push([fmt(e.F-e.R),"Direct + adviser vs Regular"]);
  $("kpis").innerHTML=K.map(([b,s])=>`<div class="dvr-kpi"><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join("");
  // insights
  let half=H;for(let y=1;y<=H;y++)if(rows[y].D-rows[y].R>=gap/2){half=y;break}
  const I=[`The yearly difference is only ${(dl*100).toFixed(2)}%, yet it takes ${pc(share)} of your final Direct corpus. Small costs compound like returns do.`,
    `Half of the ${fmt(gap)} gap builds up in the last ${H-half+1} of your ${H} years. Most people switch too late to notice.`,
    `The gap (${fmt(gap)}) is ${(gap/Math.max(1,e.C)).toFixed(1)}× the commission itself (${fmt(e.C)}), because every rupee paid out also stops compounding.`,
    `For Regular to be worth it, your distributor must add more than ${(dl*100).toFixed(2)}% a year through behaviour: stopping panic sells, rebalancing, tax help. Ask what they did for you last year.`];
  if(O.fee>0)I.push(`A flat ₹${Math.round(O.fee).toLocaleString("en-IN")}/year adviser costs less than Regular's commission once your corpus crosses about ${fmt(O.fee/Math.max(dl,1e-4))}.`);
  else I.push(`Want advice anyway? A fee-only adviser charging ₹25,000 a year beats Regular's commission once your corpus crosses about ${fmt(25000/Math.max(dl,1e-4))}. Enter a fee above to compare.`);
  $("insight").innerHTML=I.map(t=>`<li>${esc(t)}</li>`).join("");
  // metro stations
  const maxG=rows[50].D-rows[50].R;
  $("metro").innerHTML=STOPS.map(y=>{const r=rows[y],g=r.D-r.R;return`<li class="dvr-st${y===H?" on":""}"><span class="yr">Year ${y}</span><span><span class="g">${fmt(g)}</span><span class="meta"> · ${pc(r.D?g/r.D:0)} of Direct</span><div class="dvr-bar" aria-hidden="true"><i style="width:${(100*g/Math.max(1,maxG)).toFixed(2)}%"></i></div></span><span class="meta">Invested ${fmt(r.I)} · Direct ${fmt(r.D)} · Regular ${fmt(r.R)} · Commission ${fmt(r.C)}</span></li>`}).join("");
  renderBoard();renderTable();checks(f,debt);draw();save()}

function renderBoard(){
  const cats=["All",...Object.keys(CATS)];
  $("boardCats").innerHTML=cats.map(c=>`<button type="button" data-c="${esc(c)}" aria-pressed="${c===boardCat}">${esc(c)}</button>`).join("");
  const L=FUNDS.map(f=>{const r=sim({...O,g:CATS[f.c]/100,td:f.d/100,tr:f.r/100,fee:0},H)[H];return{...f,gap:r.D-r.R,sh:r.D?(r.D-r.R)/r.D:0}}).sort((a,b)=>b.gap-a.gap);
  const show=L.filter(f=>boardCat==="All"||f.c===boardCat),mx=Math.max(1,...L.map(f=>f.gap)),cur=+$("fund").value;
  const top=L[0],low=L[L.length-1];
  $("boardLede").textContent=`Your SIP, over ${H} years, in each fund at its category return. Biggest gap: ${top.n} at ${fmt(top.gap)}. Smallest: ${low.n} at ${fmt(low.gap)}. Higher-return categories lose more, because the commission is taken from a bigger, faster-growing pot. Tap a fund to load it.`;
  $("board").innerHTML=show.map(f=>`<button type="button" class="dvr-row${f.i===cur?" on":""}" data-i="${f.i}"><span><span class="n">${esc(f.n)}</span><br><span class="c">${esc(f.c)}</span></span><span class="c td">TER gap ${(f.r-f.d).toFixed(2)}%</span><span class="bw"><span class="dvr-bar" aria-hidden="true"><i style="width:${(100*f.gap/mx).toFixed(2)}%"></i></span></span><span class="v">${fmt(f.gap)}<br><span class="c">${pc(f.sh)} of corpus</span></span></button>`).join("")}

function renderTable(){
  const hd=["Year","Invested","Direct","Regular","Gap","Gap %","Commission"];if(O.fee>0)hd.push("Direct + adviser");
  const body=rows.slice(1,H+1).map(r=>{const c=[r.y,fmt(r.I),fmt(r.D),fmt(r.R),fmt(r.D-r.R),pc(r.D?(r.D-r.R)/r.D:0),fmt(r.C)];if(O.fee>0)c.push(fmt(r.F));return"<tr>"+c.map(x=>`<td>${esc(x)}</td>`).join("")+"</tr>"}).join("");
  $("tbl").innerHTML="<thead><tr>"+hd.map(x=>`<th>${x}</th>`).join("")+"</tr></thead><tbody>"+body+"</tbody>"}

function checks(f,debt){
  const rd=1+O.g-O.td,rr=1+O.g-O.tr;
  // claim checker
  const V=num("cV"),G=num("cG"),S=num("cS"),N=Math.max(1,Math.round(num("cN"))),C=num("cC");
  const p1=G*Math.pow(rd,N),p2=V*(Math.pow(rd,N)-Math.pow(rr,N)),s=sim({...O,sip:S,lump:0,fee:0},N)[N],p3=s.D-s.R,tot=p1+p2+p3;
  let v="";if(C>0){const r=C/tot;v=r>1.25?`The claim looks overstated: the model gets ${fmt(tot)}, about ${Math.round((1-tot/C)*100)}% lower than claimed.`:r<0.8?`The claim is, if anything, conservative: the model gets ${fmt(tot)}.`:`The claim holds up: the model gets ${fmt(tot)}, within 25% of it.`}
  const mx=Math.max(p1,p2,p3,1);
  $("cOut").innerHTML=[["Today's gap, compounding on",p1],["Drag on your existing corpus",p2],["Gap on future SIPs",p3]].map(([l,x])=>`<div class="dvr-ln"><span>${l}</span><b>${fmt(x)}</b></div><div class="dvr-bar" aria-hidden="true"><i style="width:${(100*x/mx).toFixed(1)}%"></i></div>`).join("")+
   `<div class="dvr-ln"><span><b>Total gap in ${N} years</b></span><b>${fmt(tot)}</b></div><div class="dvr-ln"><span>Switching today can still save</span><b style="color:var(--green)">${fmt(p2+p3)}</b></div><p class="dvr-hint">The first ${fmt(p1)} is already sunk: switching stops new losses but can't recover old ones.</p>`+(v?`<p class="dvr-verdict">${esc(v)}</p>`:"");
  // switch analyser
  const sV=num("sV"),sC=num("sC"),lt=$("sH").value==="1",sN=Math.max(1,Math.round(num("sN")));
  const gain=Math.max(0,sV-sC),load=lt?0:sV*0.01,t0=debt?gain*0.30:(lt?Math.max(0,gain-125000)*0.125:gain*0.20),re=sV-t0-load;
  const stay=n=>{const v=sV*Math.pow(rr,n);return v-tax(v,sC,debt)},sw=n=>{const v=re*Math.pow(rd,n);return v-tax(v,re,debt)};
  let be=null;for(let n=1;n<=40;n++)if(sw(n)>=stay(n)){be=n;break}
  const diff=sw(sN)-stay(sN);
  $("sOut").innerHTML=`<div class="dvr-ln"><span>Tax${load?" + exit load":""} to switch now</span><b>${fmt(t0+load)}</b></div><div class="dvr-ln"><span>Stay in Regular, after tax in ${sN} yrs</span><b>${fmt(stay(sN))}</b></div><div class="dvr-ln"><span>Switch to Direct, after tax in ${sN} yrs</span><b>${fmt(sw(sN))}</b></div>`+
   `<p class="dvr-verdict" style="color:${diff>=0?"var(--green)":"var(--r)"}">${diff>=0?`Switching leaves you ${fmt(diff)} richer.`:`Staying is better by ${fmt(-diff)} over this period.`}</p>`+
   `<p class="dvr-hint">${be?`Switching pays for its tax after about ${be} year${be>1?"s":""}.`:"Switching doesn't pay off within 40 years at these numbers."} ${debt?"":"Tip: switch in tranches across financial years to use the ₹1.25 lakh LTCG exemption each year, and start every new SIP in Direct today."}${f.c==="ELSS"?" ELSS units under 3 years old can't be switched yet.":""}</p>`}

const s=$("chart"),tip=$("tip");
function draw(){
  const W=s.clientWidth,Ht=s.clientHeight;if(!W||!Ht)return;const nar=W<520;
  const m={l:nar?44:60,r:nar?10:18,t:14,b:28},pw=W-m.l-m.r,ph=Ht-m.t-m.b,data=rows.slice(0,H+1);
  const mx=Math.max(...data.map(r=>Math.max(r.D,r.F)))||1,mn=Math.max(1000,Math.min(...data.slice(1).map(r=>r.I))||1000);
  const x=y=>m.l+pw*y/H,y=v=>logScale?m.t+ph*(1-(Math.log10(Math.max(v,mn))-Math.log10(mn))/(Math.log10(mx)-Math.log10(mn)||1)):m.t+ph*(1-v/mx);
  const path=k=>data.map((r,i)=>(i?"L":"M")+x(r.y).toFixed(1)+","+y(r[k]).toFixed(1)).join("");
  const area=path("D")+data.slice().reverse().map(r=>"L"+x(r.y).toFixed(1)+","+y(r.R).toFixed(1)).join("")+"Z";
  let ticks=[];if(logScale){for(let p=Math.ceil(Math.log10(mn));p<=Math.log10(mx);p++)ticks.push(Math.pow(10,p))}else{const st=Math.pow(10,Math.floor(Math.log10(mx/4))),n=[1,2,2.5,5,10].map(k=>k*st).find(k=>mx/k<=5);for(let v=0;v<=mx;v+=n)ticks.push(v)}
  const xt=(nar?[1,5,10,20,30,40,50]:[1,3,5,10,15,20,25,30,40,50]).filter(v=>v<=H);
  let g=`<g stroke="var(--border)" stroke-width="1">`+ticks.map(t=>`<line x1="${m.l}" x2="${W-m.r}" y1="${y(t)}" y2="${y(t)}"/>`).join("")+`</g>`;
  g+=`<g fill="var(--text-muted)" font-size="11.5">`+ticks.map(t=>`<text x="${m.l-6}" y="${y(t)+4}" text-anchor="end">${sh(t)}</text>`).join("")+xt.map(t=>`<text x="${x(t)}" y="${Ht-8}" text-anchor="middle">${t}y</text>`).join("")+`</g>`;
  g+=`<path d="${area}" fill="var(--gapfill)"/><path d="${path("I")}" fill="none" stroke="var(--text-faint)" stroke-width="1.5" stroke-dasharray="4 4"/>`;
  if(O.fee>0)g+=`<path d="${path("F")}" fill="none" stroke="var(--f)" stroke-width="2.5"/>`;
  g+=`<path d="${path("R")}" fill="none" stroke="var(--r)" stroke-width="3.5" stroke-linejoin="round"/><path d="${path("D")}" fill="none" stroke="var(--d)" stroke-width="3.5" stroke-linejoin="round"/>`;
  g+=`<g id="hov" style="display:none"><line id="hl" y1="${m.t}" y2="${m.t+ph}" stroke="var(--text-faint)"/><circle id="hd" r="5" fill="var(--d)" stroke="#fff" stroke-width="2"/><circle id="hr" r="5" fill="var(--r)" stroke="#fff" stroke-width="2"/></g>`;
  g+=`<rect x="${m.l}" y="${m.t}" width="${pw}" height="${ph}" fill="transparent" id="hit"/>`;
  s.innerHTML=g;
  const hit=s.querySelector("#hit"),hov=s.querySelector("#hov");
  const move=ev=>{const b=s.getBoundingClientRect(),px=ev.clientX-b.left,yr=Math.max(0,Math.min(H,Math.round((px-m.l)/pw*H))),r=data[yr];
    hov.style.display="";s.querySelector("#hl").setAttribute("x1",x(yr));s.querySelector("#hl").setAttribute("x2",x(yr));
    s.querySelector("#hd").setAttribute("cx",x(yr));s.querySelector("#hd").setAttribute("cy",y(r.D));s.querySelector("#hr").setAttribute("cx",x(yr));s.querySelector("#hr").setAttribute("cy",y(r.R));
    tip.innerHTML=`<b>Year ${yr}</b><br>Direct ${fmt(r.D)}<br>Regular ${fmt(r.R)}<br>Gap <b>${fmt(r.D-r.R)}</b>`+(O.fee>0?`<br>Direct + adviser ${fmt(r.F)}`:"")+`<br>Invested ${fmt(r.I)}`;
    tip.style.display="block";const tw=tip.offsetWidth;tip.style.left=Math.min(W-tw-4,Math.max(4,x(yr)+(x(yr)>W/2?-tw-12:12)))+"px";tip.style.top=Math.max(4,y(r.D)-10)+"px"};
  hit.addEventListener("pointermove",move);hit.addEventListener("pointerdown",move);hit.addEventListener("pointerleave",()=>{hov.style.display="none";tip.style.display="none"})}
const ro=new ResizeObserver(draw);ro.observe(s);

function save(){try{const o={};for(const k of IDS)o[k]=$(k).value;localStorage.setItem("vl-dvr-v1",JSON.stringify(o))}catch(e){}}
$("cat").addEventListener("change",()=>{fillFunds();loadFund();render()});
$("fund").addEventListener("change",()=>{loadFund();render()});
$("ctl").addEventListener("input",e=>{if(e.target.id!=="cat"&&e.target.id!=="fund")render()});
for(const k of ["cV","cG","cS","cN","cC","sV","sC","sH","sN"])$(k).addEventListener("input",render);
$("lin").addEventListener("click",()=>{logScale=false;$("lin").setAttribute("aria-pressed","true");$("log").setAttribute("aria-pressed","false");draw()});
$("log").addEventListener("click",()=>{logScale=true;$("log").setAttribute("aria-pressed","true");$("lin").setAttribute("aria-pressed","false");draw()});
$("boardCats").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;boardCat=b.dataset.c;renderBoard()});
$("board").addEventListener("click",e=>{const b=e.target.closest(".dvr-row");if(!b)return;const f=FUNDS[+b.dataset.i];$("cat").value=f.c;fillFunds(f.i);loadFund();render();$("ctl").scrollIntoView({behavior:"smooth",block:"start"})});
$("copy").addEventListener("click",async()=>{const csv=["Year,Invested,Direct,Regular,Gap,Commission"].concat(rows.slice(1,H+1).map(r=>[r.y,r.I,r.D,r.R,r.D-r.R,r.C].map(v=>Math.round(v)).join(","))).join("\n");
  try{await navigator.clipboard.writeText(csv);$("copied").textContent="Copied."}catch(e){$("copied").textContent="Copy isn't allowed here; select the table instead."}});
render();
}
