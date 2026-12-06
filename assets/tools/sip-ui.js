/* Vatayan Labs — SIP reality check UI. Page: /tools/sip-reality-check/. Needs sip-engine.js (window.SIPR). */
{
const E = window.SIPR;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = v => { const a = Math.abs(v), s = v < 0 ? "−" : ""; if (a >= 1e7) return s + "₹" + (a / 1e7).toFixed(2) + " Cr"; if (a >= 1e5) return s + "₹" + (a / 1e5).toFixed(2) + " L"; return s + "₹" + Math.round(a).toLocaleString("en-IN"); };
const pct = (x, d = 1) => isFinite(x) ? (x < 0 ? "−" : "") + Math.abs(x * 100).toFixed(d) + "%" : "–";
const share = x => Math.round(x * 100) + "%";
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const TENS = [3, 5, 7, 10, 15];
const DEF = { fund: "HDFC Flexi Cap", ten: 5, amt: 10000, prom: 12, fd: 7 };
let D = null, st = { ...DEF }, sel = null, rows = [], S = null;
try { Object.assign(st, JSON.parse(localStorage.getItem("vl-sip-v1") || "{}")); } catch (e) {}

const idx0 = f => { const [y, m] = f.start.split("-").map(Number); return y * 12 + m - 1; };
const lab = (f, i, short) => { const t = idx0(f) + i; return MON[t % 12] + " " + (short ? "’" + String(Math.floor(t / 12)).slice(2) : Math.floor(t / 12)); };
const fromYM = (f, v) => { if (!v) return null; const [y, m] = v.split("-").map(Number); return y * 12 + m - 1 - idx0(f); };
const toYM = (f, i) => { const t = idx0(f) + i; return Math.floor(t / 12) + "-" + String(t % 12 + 1).padStart(2, "0"); };
const fund = () => D.funds.find(f => f.name === st.fund) || D.funds[0];
const num = (id, d) => { const v = parseFloat($(id).value); return isFinite(v) ? v : d; };

function save() { try { localStorage.setItem("vl-sip-v1", JSON.stringify(st)); } catch (e) {} }

function readInputs() {
  st.amt = Math.max(100, num("amt", DEF.amt)); st.prom = num("prom", DEF.prom); st.fd = num("fd", DEF.fd); st.fund = $("fund").value;
}

function render(keepSel) {
  const f = fund(), n = st.ten * 12, P = st.prom / 100, FD = st.fd / 100;
  rows = E.rolling(f.nav, n, st.amt); S = E.summary(rows, P, FD);
  $("ten").innerHTML = TENS.map(t => `<button type="button" data-t="${t}" aria-pressed="${t === st.ten}">${t} yrs</button>`).join("");
  $("dataNote").textContent = `Real monthly NAVs of the Regular growth plan, ${lab(f, 0)} to ${lab(f, f.nav.length - 1)}.`;
  if (!S) {
    $("title").textContent = `${f.name} is too young for a ${st.ten}-year test`;
    $("range").textContent = "–"; $("rangeSub").textContent = `Its history starts in ${lab(f, 0)}. Pick a shorter SIP length or an older fund.`;
    for (const id of ["kpis", "insight", "jk"]) $(id).innerHTML = "";
    $("chartA").innerHTML = ""; $("chartB").innerHTML = "";
    renderTenure(f); renderBoard(); renderMine(); save(); return;
  }
  if (!keepSel || sel == null || sel >= rows.length) sel = S.worst.s;
  const W = S.worst, B = S.best;
  $("title").textContent = `A ${st.ten}-year SIP in ${f.name} returned anywhere from ${pct(W.xirr)} to ${pct(B.xirr)} a year`;
  $("range").innerHTML = `<span style="color:${W.xirr < FD ? "var(--bad)" : "var(--text)"}">${pct(W.xirr)}</span> <span style="color:var(--text-faint);font-weight:600">to</span> <span style="color:var(--act)">${pct(B.xirr)}</span>`;
  $("rangeSub").textContent = `Same fund, same ₹${st.amt.toLocaleString("en-IN")} a month, same discipline. The only difference was the start month. Median ${pct(S.median)} across ${S.n} start months.`;
  const K = [
    [pct(S.median), "Median XIRR"],
    [`${pct(W.xirr)}`, `Worst: started ${lab(f, W.s)}`],
    [`${pct(B.xirr)}`, `Best: started ${lab(f, B.s)}`],
    [share(S.loss), "of start months lost money"],
    [share(S.belowFd), `trailed a ${st.fd}% FD`],
    [share(S.metPromise), `reached the "promised" ${st.prom}%`],
  ];
  $("kpis").innerHTML = K.map(([b, s]) => `<div class="sr-kpi"><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join("");
  // insights
  const unders = rows.map(r => r.under).sort((a, b) => a - b), medUnder = unders[Math.floor(unders.length / 2)];
  const I = [`Start month alone moved the yearly return by ${((B.xirr - W.xirr) * 100).toFixed(0)} percentage points: from ${pct(W.xirr)} (started ${lab(f, W.s)}) to ${pct(B.xirr)} (started ${lab(f, B.s)}).`,
    `The worst SIP ended in ${lab(f, W.s + n)}. Bad SIP outcomes are mostly about where the market is when you stop, not when you start, which is why the last few years of a goal need a plan.`,
    `The "promised" ${st.prom}% was reached by ${share(S.metPromise)} of start months. Treat it as a middle outcome, not a floor.`,
    `In the typical SIP, the statement showed less than you had put in for ${medUnder} of the ${n} months. ${medUnder > 0 ? "That is when most people stop." : ""}`];
  if (st.ten < 10) { const s10 = E.summary(E.rolling(f.nav, 120, st.amt), P, FD); if (s10) I.push(`Stretch the same SIP to 10 years and the worst start month made ${pct(s10.worst.xirr)}; ${s10.loss === 0 ? "no 10-year SIP in this fund lost money" : share(s10.loss) + " lost money"}.`); }
  $("insight").innerHTML = I.map(t => `<li>${esc(t)}</li>`).join("");
  drawA(); drawB(); renderTenure(f); renderBoard(); renderMine(); save();
}

/* ---------- chart A: XIRR by start month ---------- */
function drawA() {
  const s = $("chartA"), tip = $("tipA"), f = fund(); if (!S) return;
  const W = s.clientWidth, H = s.clientHeight; if (!W || !H) return;
  const nar = W < 520, m = { l: nar ? 40 : 50, r: 12, t: 14, b: 26 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
  const P = st.prom / 100, FD = st.fd / 100, N = rows.length;
  let lo = Math.min(S.worst.xirr, 0, FD), hi = Math.max(S.best.xirr, P); const pad = (hi - lo) * .08; lo -= pad; hi += pad;
  const x = i => m.l + (N > 1 ? pw * i / (N - 1) : pw / 2), y = v => m.t + ph * (1 - (v - lo) / (hi - lo));
  const step = (hi - lo) > .5 ? .1 : (hi - lo) > .25 ? .05 : .02;
  let g = "";
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--border)"/><text x="${m.l - 6}" y="${y(v) + 4}" font-size="11" fill="var(--text-muted)" text-anchor="end">${Math.round(v * 100)}%</text>`;
  const yrs = []; for (let i = 0; i < N; i++) { const t = idx0(f) + i; if (t % 12 === 0) yrs.push(i); }
  const every = Math.max(1, Math.ceil(yrs.length / (nar ? 4 : 9)));
  yrs.filter((_, k) => k % every === 0).forEach(i => g += `<text x="${x(i)}" y="${H - 8}" font-size="11" fill="var(--text-muted)" text-anchor="middle">${Math.floor((idx0(f) + i) / 12)}</text>`);
  const line = rows.map((r, i) => (i ? "L" : "M") + x(i).toFixed(1) + "," + y(r.xirr).toFixed(1)).join("");
  g += `<clipPath id="cpA"><rect x="${m.l}" y="${y(FD)}" width="${pw}" height="${Math.max(0, m.t + ph - y(FD))}"/></clipPath>`;
  g += `<path d="${line}L${x(N - 1)},${y(FD)}L${x(0)},${y(FD)}Z" fill="var(--badfill)" clip-path="url(#cpA)"/>`;
  g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}" stroke="var(--text-faint)"/>`;
  g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(P)}" y2="${y(P)}" stroke="var(--prom)" stroke-width="2" stroke-dasharray="6 5"/><line x1="${m.l}" x2="${W - m.r}" y1="${y(FD)}" y2="${y(FD)}" stroke="var(--bad)" stroke-width="2" stroke-dasharray="6 5"/>`;
  g += `<path d="${line}" fill="none" stroke="var(--act)" stroke-width="2.2" stroke-linejoin="round"/>`;
  g += `<circle cx="${x(sel)}" cy="${y(rows[sel].xirr)}" r="6" fill="var(--act)" stroke="#fff" stroke-width="2"/>`;
  g += `<g id="hovA" style="display:none"><line id="hlA" y1="${m.t}" y2="${m.t + ph}" stroke="var(--text-faint)"/><circle id="hdA" r="5" fill="var(--navy)" stroke="#fff" stroke-width="2"/></g>`;
  g += `<rect x="${m.l}" y="${m.t}" width="${pw}" height="${ph}" fill="transparent" id="hitA" style="cursor:pointer"/>`;
  s.innerHTML = g;
  const n = st.ten * 12, pick = ev => { const b = s.getBoundingClientRect(); return Math.max(0, Math.min(N - 1, Math.round((ev.clientX - b.left - m.l) / pw * (N - 1)))); };
  const hit = s.querySelector("#hitA"), hov = s.querySelector("#hovA");
  hit.addEventListener("pointermove", ev => {
    const i = pick(ev), r = rows[i]; hov.style.display = "";
    s.querySelector("#hlA").setAttribute("x1", x(i)); s.querySelector("#hlA").setAttribute("x2", x(i));
    s.querySelector("#hdA").setAttribute("cx", x(i)); s.querySelector("#hdA").setAttribute("cy", y(r.xirr));
    tip.innerHTML = `<b>${lab(f, i)} → ${lab(f, i + n - 1)}</b><br>XIRR <b>${pct(r.xirr)}</b><br>${fmt(r.invested)} in → ${fmt(r.value)}<br><span style="color:var(--text-muted)">Click to see the journey</span>`;
    tip.style.display = "block"; const tw = tip.offsetWidth; tip.style.left = Math.min(W - tw - 4, Math.max(4, x(i) + (x(i) > W / 2 ? -tw - 12 : 12))) + "px"; tip.style.top = Math.max(4, Math.min(H - 90, y(r.xirr) - 30)) + "px";
  });
  hit.addEventListener("pointerleave", () => { hov.style.display = "none"; tip.style.display = "none"; });
  hit.addEventListener("click", ev => { sel = pick(ev); drawA(); drawB(); });
}

/* ---------- chart B: one SIP's journey ---------- */
function drawB() {
  const s = $("chartB"), tip = $("tipB"), f = fund(); if (!S) return;
  const n = st.ten * 12, P = st.prom / 100, run = E.windowRun(f.nav, sel, n, st.amt, f.nav[sel + n]), sm = E.smoothPath(n, st.amt, P);
  const tag = sel === S.worst.s ? "The worst start" : sel === S.best.s ? "The best start" : "One start month";
  $("jTitle").textContent = `${tag}: ${lab(f, sel)} to ${lab(f, sel + n - 1)}`;
  let under = 0, dip = 0, dipAt = 0; run.path.forEach((p, i) => { if (p.val < p.inv) under++; const d = p.val / p.inv - 1; if (d < dip) { dip = d; dipAt = i; } });
  $("jk").innerHTML = [[fmt(run.value), `final value on ${fmt(run.invested)} invested`], [pct(run.xirr), "XIRR"], [fmt(sm[n - 1]), `at a smooth ${st.prom}%`], [`${under} of ${n}`, "months below the amount invested"], [dip < 0 ? pct(dip) : "never", dip < 0 ? `deepest dip, ${lab(f, sel + dipAt + 1)}` : "below the amount invested"]]
    .map(([b, t]) => `<div class="sr-kpi"><b>${esc(b)}</b><span>${esc(t)}</span></div>`).join("");
  const W = s.clientWidth, H = s.clientHeight; if (!W || !H) return;
  const nar = W < 520, m = { l: nar ? 46 : 60, r: 12, t: 14, b: 26 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
  const mx = Math.max(...run.path.map(p => p.val), sm[n - 1]) * 1.05;
  const x = i => m.l + pw * i / (n - 1), y = v => m.t + ph * (1 - v / mx);
  const ticks = []; const st0 = Math.pow(10, Math.floor(Math.log10(mx / 4))), stp = [1, 2, 2.5, 5, 10].map(k => k * st0).find(k => mx / k <= 5); for (let v = 0; v <= mx; v += stp) ticks.push(v);
  const sh = v => v >= 1e7 ? (v / 1e7).toFixed(1) + "Cr" : v >= 1e5 ? Math.round(v / 1e5) + "L" : v >= 1e3 ? Math.round(v / 1e3) + "k" : "0";
  let g = ticks.map(t => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="var(--border)"/><text x="${m.l - 6}" y="${y(t) + 4}" font-size="11" fill="var(--text-muted)" text-anchor="end">₹${sh(t)}</text>`).join("");
  const yrEvery = n > 96 ? 24 : 12; for (let i = 0; i < n; i += yrEvery) g += `<text x="${x(i)}" y="${H - 8}" font-size="11" fill="var(--text-muted)" text-anchor="${i ? "middle" : "start"}">${lab(f, sel + i, nar)}</text>`;
  for (let i = 1; i < n; i++) { const a = run.path[i - 1], b = run.path[i]; if (a.val < a.inv || b.val < b.inv) g += `<path d="M${x(i - 1)},${y(Math.min(a.val, a.inv))}L${x(i)},${y(Math.min(b.val, b.inv))}L${x(i)},${y(b.inv)}L${x(i - 1)},${y(a.inv)}Z" fill="var(--badfill)"/>`; }
  const pth = arr => arr.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + "," + y(v).toFixed(1)).join("");
  g += `<path d="${pth(run.path.map(p => p.inv))}" fill="none" stroke="var(--text-faint)" stroke-width="1.5" stroke-dasharray="4 4"/>`;
  g += `<path d="${pth(sm)}" fill="none" stroke="var(--prom)" stroke-width="2.2" stroke-dasharray="7 5"/>`;
  g += `<path d="${pth(run.path.map(p => p.val))}" fill="none" stroke="var(--act)" stroke-width="2.5" stroke-linejoin="round"/>`;
  g += `<g id="hovB" style="display:none"><line id="hlB" y1="${m.t}" y2="${m.t + ph}" stroke="var(--text-faint)"/><circle id="hdB" r="5" fill="var(--act)" stroke="#fff" stroke-width="2"/></g><rect x="${m.l}" y="${m.t}" width="${pw}" height="${ph}" fill="transparent" id="hitB"/>`;
  s.innerHTML = g;
  const hit = s.querySelector("#hitB"), hov = s.querySelector("#hovB");
  hit.addEventListener("pointermove", ev => {
    const b = s.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round((ev.clientX - b.left - m.l) / pw * (n - 1)))), p = run.path[i];
    hov.style.display = ""; s.querySelector("#hlB").setAttribute("x1", x(i)); s.querySelector("#hlB").setAttribute("x2", x(i)); s.querySelector("#hdB").setAttribute("cx", x(i)); s.querySelector("#hdB").setAttribute("cy", y(p.val));
    tip.innerHTML = `<b>${lab(f, sel + i + 1)}</b><br>Invested ${fmt(p.inv)}<br>Value <b style="color:${p.val < p.inv ? "var(--bad)" : "inherit"}">${fmt(p.val)}</b><br>At ${st.prom}%: ${fmt(sm[i])}`;
    tip.style.display = "block"; const tw = tip.offsetWidth; tip.style.left = Math.min(W - tw - 4, Math.max(4, x(i) + (x(i) > W / 2 ? -tw - 12 : 12))) + "px"; tip.style.top = Math.max(4, y(p.val) - 30) + "px";
  });
  hit.addEventListener("pointerleave", () => { hov.style.display = "none"; tip.style.display = "none"; });
}

/* ---------- tenure table + distribution ---------- */
function renderTenure(f) {
  const P = st.prom / 100, FD = st.fd / 100, res = TENS.map(t => ({ t, s: E.summary(E.rolling(f.nav, t * 12, st.amt), P, FD) }));
  $("tenTbl").innerHTML = `<thead><tr><th>SIP length</th><th>Start months</th><th>Worst</th><th>Median</th><th>Best</th><th>Lost money</th><th>Trailed FD</th></tr></thead><tbody>` +
    res.map(({ t, s }) => `<tr class="${t === st.ten ? "on" : ""}" data-t="${t}" style="cursor:pointer"><td>${t} years</td>` + (s ? `<td>${s.n}</td><td style="color:${s.worst.xirr < 0 ? "var(--bad)" : "inherit"}">${pct(s.worst.xirr)}</td><td>${pct(s.median)}</td><td>${pct(s.best.xirr)}</td><td>${share(s.loss)}</td><td>${share(s.belowFd)}</td>` : `<td colspan="6" style="text-align:left;color:var(--text-muted)">Not enough history yet</td>`) + `</tr>`).join("") + `</tbody>`;
  const a = res.find(r => r.s && r.t === 3), b = [...res].reverse().find(r => r.s);
  $("tenLede").textContent = a && b && a !== b ? `${f.name}: over 3 years, the best and worst start months were ${((a.s.best.xirr - a.s.worst.xirr) * 100).toFixed(0)} points apart. Over ${b.t} years, ${((b.s.best.xirr - b.s.worst.xirr) * 100).toFixed(0)} points. Time does not raise the average much; it shrinks the bad surprises.` : "";
  if (!S) { $("dist").innerHTML = ""; return; }
  const edges = [-Infinity, 0, .04, .07, .10, .12, .15, .20, Infinity], names = ["Below 0%", "0 to 4%", "4 to 7%", "7 to 10%", "10 to 12%", "12 to 15%", "15 to 20%", "20% +"];
  const cnt = names.map((_, k) => rows.filter(r => r.xirr >= edges[k] && r.xirr < edges[k + 1]).length), mx = Math.max(...cnt, 1);
  $("distT").textContent = `How often each ${st.ten}-year outcome happened`;
  $("dist").innerHTML = names.map((nm, k) => { const cls = edges[k + 1] <= FD ? "bad" : edges[k] >= P ? "" : "mid"; return `<div class="sr-db"><span class="t">${nm}</span><span><i class="sr-bar ${cls}" style="width:${(100 * cnt[k] / mx).toFixed(1)}%"></i></span><span class="p">${Math.round(100 * cnt[k] / rows.length)}%</span></div>`; }).join("");
}

/* ---------- fund board ---------- */
function renderBoard() {
  const P = st.prom / 100, FD = st.fd / 100, n = st.ten * 12;
  const L = D.funds.map(f => ({ f, s: E.summary(E.rolling(f.nav, n, st.amt), P, FD) }));
  const ok = L.filter(r => r.s); ok.sort((a, b) => b.s.median - a.s.median);
  const lo = Math.min(0, FD, ...ok.map(r => r.s.worst.xirr)) - .01, hi = Math.max(P, ...ok.map(r => r.s.best.xirr)) + .01, X = v => (100 * (v - lo) / (hi - lo)).toFixed(2) + "%";
  const skipped = L.filter(r => !r.s).map(r => r.f.name);
  const best = ok[0], safest = [...ok].sort((a, b) => b.s.worst.xirr - a.s.worst.xirr)[0];
  $("boardLede").textContent = ok.length ? `Every ${st.ten}-year SIP window, for every fund with enough history. Highest median: ${best.f.name} at ${pct(best.s.median)}. Best worst case: ${safest.f.name}, whose unluckiest start still made ${pct(safest.s.worst.xirr)}.${skipped.length ? " Too young for this length: " + skipped.join(", ") + "." : ""}` : "No fund has enough history for this length.";
  $("board").innerHTML = ok.map(({ f, s }) => `<button type="button" class="sr-row${f.name === st.fund ? " on" : ""}" data-f="${esc(f.name)}"><span><span class="n">${esc(f.name)}</span><br><span class="c">${esc(f.cat)} · since ${lab(f, 0)}</span></span><span class="rw"><span class="sr-rng" style="display:block" aria-label="${esc(`Worst ${pct(s.worst.xirr)}, median ${pct(s.median)}, best ${pct(s.best.xirr)}`)}"><span class="ax"></span><span class="zero" style="left:${X(0)}"></span><span class="span" style="left:${X(s.worst.xirr)};width:calc(${X(s.best.xirr)} - ${X(s.worst.xirr)})"></span><span class="iq" style="left:${X(s.p10)};width:calc(${X(s.p90)} - ${X(s.p10)})"></span><span class="fd" style="left:${X(FD)}"></span><span class="md" style="left:${X(s.median)}"></span></span></span><span class="v">${pct(s.median)}<br><span class="c">median</span></span><span class="v" style="color:${s.belowFd > .15 ? "var(--bad)" : "inherit"}">${share(s.belowFd)}<br><span class="c">&lt; FD</span></span></button>`).join("");
}

/* ---------- your own SIP ---------- */
function renderMine() {
  const f = fund(), last = f.nav.length - 1;
  const ms = $("mStart"), me = $("mEnd"); ms.min = me.min = toYM(f, 0); ms.max = me.max = toYM(f, last);
  if (!ms.value || fromYM(f, ms.value) < 0 || fromYM(f, ms.value) > last) ms.value = toYM(f, Math.max(0, last - 60));
  const s = fromYM(f, ms.value); let e = me.value ? Math.min(last, fromYM(f, me.value)) : last;
  if (e < s) { $("mOut").innerHTML = `<p class="sr-hint">The stop month is before the start month.</p>`; return; }
  const n = e - s + 1, endNav = me.value && e < last ? f.nav[e + 1] : f.last.nav, r = E.windowRun(f.nav, s, n, st.amt, endNav);
  const sm = E.smoothPath(n, st.amt, st.prom / 100)[n - 1], fdv = E.smoothPath(n, st.amt, st.fd / 100)[n - 1];
  const asof = me.value && e < last ? lab(f, e + 1) : new Date(f.last.date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const v = r.xirr >= st.prom / 100 ? `You beat the "promised" ${st.prom}%.` : r.xirr >= st.fd / 100 ? `Ahead of the FD, short of the "promised" ${st.prom}%.` : r.xirr >= 0 ? `So far this SIP has trailed a ${st.fd}% FD.` : `So far this SIP is below what you put in.`;
  $("mOut").innerHTML = [[`${n} instalments of ₹${st.amt.toLocaleString("en-IN")}`, fmt(r.invested)], [`Value on ${asof}`, fmt(r.value)], ["XIRR", pct(r.xirr)], [`At a smooth ${st.prom}%`, fmt(sm)], [`In a ${st.fd}% FD`, fmt(fdv)]]
    .map(([a, b]) => `<div class="sr-ln"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join("") + `<p class="sr-verdict" style="color:${r.xirr >= st.fd / 100 ? "var(--green)" : "var(--bad)"}">${esc(v)}</p>` + (n < 12 ? `<p class="sr-hint">Under a year, XIRR swings wildly; read it as a rough sign only.</p>` : "");
}

/* ---------- wiring ---------- */
function init() {
  const cats = [...new Set(D.funds.map(f => f.cat))];
  $("fund").innerHTML = cats.map(c => `<optgroup label="${esc(c)}">` + D.funds.filter(f => f.cat === c).map(f => `<option${f.name === st.fund ? " selected" : ""}>${esc(f.name)}</option>`).join("") + `</optgroup>`).join("");
  if (!D.funds.some(f => f.name === st.fund)) st.fund = DEF.fund, $("fund").value = st.fund;
  if (!TENS.includes(st.ten)) st.ten = DEF.ten;
  $("amt").value = st.amt; $("prom").value = st.prom; $("fd").value = st.fd;
  $("asof").textContent = `Latest NAV used: ${new Date(D.asof + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}.`;
  $("ctl").addEventListener("input", e => { if (e.target.id === "fund") return; readInputs(); render(true); });
  $("fund").addEventListener("change", () => { readInputs(); render(false); });
  $("ten").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; st.ten = +b.dataset.t; render(false); });
  $("tenTbl").addEventListener("click", e => { const r = e.target.closest("tr[data-t]"); if (!r) return; st.ten = +r.dataset.t; render(false); });
  $("board").addEventListener("click", e => { const b = e.target.closest(".sr-row"); if (!b) return; st.fund = b.dataset.f; $("fund").value = st.fund; render(false); $("ctl").scrollIntoView({ behavior: "smooth", block: "start" }); });
  $("mStart").addEventListener("input", renderMine); $("mEnd").addEventListener("input", renderMine);
  const roA = new ResizeObserver(() => drawA()); roA.observe($("chartA"));
  const roB = new ResizeObserver(() => drawB()); roB.observe($("chartB"));
  render(false);
}

fetch("/assets/data/sip-reality-navs.json?v=1").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(j => { D = j; init(); })
  .catch(() => { $("range").textContent = "–"; $("rangeSub").textContent = "The NAV data didn't load. Refresh the page to try again."; });
}
