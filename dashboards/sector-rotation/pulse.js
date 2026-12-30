(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const app = $('#app');
  const esc = v => String(v).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const has = v => v !== null && v !== undefined;
  const sign = (v, d = 2) => has(v) ? (v > 0 ? '+' : '') + v.toFixed(d) : '–';
  const cls = v => !has(v) || v === 0 ? '' : v > 0 ? 'pos' : 'neg';
  const signed = (v, unit = '%', d = 2) => `<span class="${cls(v)}">${sign(v, d)}${has(v) ? unit : ''}</span>`;
  const day = iso => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'});
  const tag = g => g ? `<span class="tag g-${g}">${g}</span>` : '–';
  const GROUPS = ['Leading', 'Emerging', 'Cooling', 'Lagging'];
  const INK = {Leading: '#15803d', Emerging: '#1d4ed8', Cooling: '#b45309', Lagging: '#b91c1c'};
  let D, byId, state = {tab: 'overview', filter: 'All', period: '3M', side: 'top', mode: 'vs', sort: '3M', dir: -1, a: 'it', b: 'pharma', pick: null, metric: 'pe', stockSort: 'r3m', mapGroup: 'All', stockPeriod: '3M', sec: 'All', sig: 'any', pickSort: 'score', more: false};

  const gap = (s, p) => has(s.ret[p]) && has(D.bench.ret[p]) ? s.ret[p] - D.bench.ret[p] : null;
  const name = s => `<button class="link" data-open="${s.id}">${esc(s.name)}</button>`;
  const card = (title, sub, body) => `<section class="sp-card"><h2>${title}</h2>${sub ? `<p class="sp-sub">${sub}</p>` : ''}${body}</section>`;
  const table = (head, rows, cl = '') => `<div class="sp-scroll"><table class="${cl}"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  const meter = v => has(v) ? `<span class="sp-meter"><i style="width:${v}%"></i></span>${v}%` : '–';
  const list = a => a.length ? a.map(name).join(', ') : 'none';

  const EXPLAIN = {Leading: 'Ahead of the Nifty 500 over 3 months and 1 year', Emerging: 'Ahead over 3 months only', Cooling: 'Ahead over 1 year only', Lagging: 'Behind or level over both'};

  const STOCK_KEY = {'1W': 'r1w', '1M': 'r1m', '3M': 'r3m', '6M': 'r6m', '1Y': 'r1y'};
  const SIGNALS = {momentum: ['Momentum', 'High momentum'], rs: ['RS', 'High RS'], volume: ['Volume', 'High relative volume']};
  const nse = x => `<a href="https://www.nseindia.com/get-quotes/equity?symbol=${encodeURIComponent(x.s)}" target="_blank" rel="noopener">${esc(x.s)}</a>`;

  function leadingStocks() {
    const P = state.stockPeriod, key = STOCK_KEY[P], bench = D.bench.ret[P];
    const leaders = D.sectors.filter(s => gap(s, P) > 0).sort((a, b) => gap(b, P) - gap(a, P));
    if (!leaders.some(s => s.id === state.sec)) state.sec = 'All';
    const found = new Map();
    for (const sec of leaders.filter(s => state.sec === 'All' || s.id === state.sec)) {
      for (const x of sec.stocks) {
        if (!found.has(x.s)) {
          const hit = [];
          if (x.a50 && x.a200 && has(x[key]) && x[key] > bench && has(x.high) && x.high >= -10) hit.push('momentum');
          if (x.rs >= 80) hit.push('rs');
          if (x.rvol >= 1.5) hit.push('volume');
          found.set(x.s, {...x, ret: x[key], vs: has(x[key]) ? x[key] - bench : null, hit, sectors: []});
        }
        found.get(x.s).sectors.push(sec);
      }
    }
    const all = [...found.values()].filter(x => x.hit.length);
    const rows = all.filter(x => state.sig === 'any' || x.hit.includes(state.sig));
    const sortKey = state.pickSort;
    const value = x => sortKey === 'score' ? x.hit.length * 1000 + (x.rs ?? 0) : x[sortKey] ?? -1e9;
    rows.sort((a, b) => sortKey === 's' ? a.s.localeCompare(b.s) : value(b) - value(a));
    const shown = state.more ? rows : rows.slice(0, 25);

    const chip = (attr, id, label, on) => `<button data-${attr}="${id}" aria-pressed="${on}">${label}</button>`;
    const controls = `<section class="sp-card sp-controls">
      <div class="sp-row"><span>Time frame</span><div class="sp-periods">${Object.keys(STOCK_KEY).map(p => chip('tf', p, p, P === p)).join('')}</div></div>
      <div class="sp-row"><span>Leading sector</span><div class="sp-filters">${chip('sec', 'All', `All ${leaders.length}`, state.sec === 'All')}${leaders.map(s => chip('sec', s.id, `${esc(s.name)} <small class="${cls(gap(s, P))}">${sign(gap(s, P), 1)}</small>`, state.sec === s.id)).join('')}</div></div>
      <div class="sp-row"><span>Screen</span><div class="sp-filters">${chip('sig', 'any', `Any <small>${all.length}</small>`, state.sig === 'any')}${Object.entries(SIGNALS).map(([k, v]) => chip('sig', k, `${v[1]} <small>${all.filter(x => x.hit.includes(k)).length}</small>`, state.sig === k)).join('')}</div></div>
      <p class="sp-note">A sector is <b>leading</b> here if it beat the Nifty 500 (${signed(bench)}) over ${P}. The number on each sector is its gap in percentage points. This follows the time frame, so it can differ from the “Leading” group, which needs both 3 months and 1 year.</p></section>`;

    const badges = x => Object.keys(SIGNALS).map(k => `<i class="sp-sig ${x.hit.includes(k) ? 'on-' + k : ''}" title="${SIGNALS[k][1]}: ${x.hit.includes(k) ? 'yes' : 'no'}">${SIGNALS[k][0]}</i>`).join('');
    const multi = rows.filter(x => x.hit.length > 1).sort((a, b) => b.hit.length - a.hit.length || (b.rs ?? 0) - (a.rs ?? 0)).slice(0, 8);
    const cards = multi.length ? card('Passing more than one screen', `The ${multi.length === 1 ? 'stock' : 'stocks'} with the most screens first, then by RS rating.`, `<div class="sp-picks-grid">${multi.map(x => `<div class="sp-pick"><div><b>${nse(x)}</b><strong class="${cls(x.ret)}">${sign(x.ret, 1)}%</strong></div><small>${esc(x.n)}</small><div><small>${esc(x.sectors[0].name)}</small><small>${P} return</small></div><p>${badges(x)}</p></div>`).join('')}</div>`) : '';

    const col = (k, label, cl = '') => `<th class="${cl}"><button data-psort="${k}">${label}${sortKey === k ? (k === 's' ? ' ▲' : ' ▼') : ''}</button></th>`;
    const body = shown.map(x => `<tr><td>${nse(x)}<small class="sp-co">${esc(x.n)}</small></td><td class="l">${x.sectors.slice(0, 2).map(name).join(', ')}${x.sectors.length > 2 ? ` +${x.sectors.length - 2}` : ''}</td><td class="l">${badges(x)}</td><td>${signed(x.ret, '%', 1)}</td><td>${signed(x.vs, ' pp', 1)}</td><td>${has(x.rs) ? `<span class="sp-meter sm"><i style="width:${x.rs}%"></i></span><b>${x.rs}</b>` : '–'}</td><td>${has(x.rvol) ? `<span class="${x.rvol >= 1.5 ? 'sp-hot' : ''}">${x.rvol}×</span>` : '–'}</td><td>${signed(x.d1, '%', 1)}</td><td>${has(x.high) ? x.high + '%' : '–'}</td></tr>`).join('');
    const results = card(`${rows.length} ${rows.length === 1 ? 'stock' : 'stocks'}`, `Prices and volumes as of ${day(D.asOf)}. Select a column to sort. A mechanical screen for further reading, not a recommendation.`,
      rows.length ? table(col('s', 'Stock') + '<th class="l">Sector</th>' + col('score', 'Screens', 'l') + col('ret', `${P} return`) + col('vs', 'vs Nifty 500') + col('rs', 'RS') + col('rvol', 'Rel. volume') + col('d1', 'Day') + col('high', 'From 52W high'), body, 'sp-compact')
        + (rows.length > 25 ? `<p class="sp-filters"><button data-more>${state.more ? 'Show top 25' : `Show all ${rows.length}`}</button></p>` : '')
        : '<p class="sp-note">No stock passes this screen for this selection.</p>');

    const rules = card('What the screens mean', '', `<ul class="sp-rules"><li><b>High momentum:</b> above the 50 and 200-day averages, within 10% of the 52-week high, and beating the Nifty 500 over the selected time frame.</li><li><b>High RS:</b> relative strength rating of 80 or more. The rating ranks 3, 6, 9 and 12-month price returns (latest 3 months counted double) from 1 to 99 among ${D.rsUniverse} stocks: the Nifty 500 and sector index members. It does not change with the time frame.</li><li><b>High relative volume:</b> shares traded on ${day(D.asOf)} at least 1.5 times the average of the previous 10 sessions. Check the day's price change to see whether it came on a rise or a fall. It does not change with the time frame.</li></ul>`);
    return controls + (leaders.length ? cards + results + rules : '<p class="sp-note">No sector beat the Nifty 500 over this time frame.</p>');
  }

  function overview() {
    const P = state.period, n = D.sectors.length, br = D.bench.ret[P];
    const s = [...D.sectors].sort((a, b) => (gap(b, P) ?? -1e9) - (gap(a, P) ?? -1e9));
    const top = s[0], low = [...s].sort((a, b) => a.ret[P] - b.ret[P])[0];
    const ahead = s.filter(x => gap(x, P) > 0);
    const changed = s.filter(x => x.prevGroup && x.prevGroup !== x.group);
    const ahead3 = D.sectors.filter(x => gap(x, '3M') > 0);
    const narrow = ahead3.filter(x => has(x.breadth.beat3m) && x.breadth.beat3m < 50);
    const broad = ahead3.filter(x => x.breadth.beat3m >= 70);
    const cheap = s.filter(x => x.pe && x.pe.pct <= 20), dear = s.filter(x => x.pe && x.pe.pct >= 80);
    const m = D.stockscans.market, r = D.record.groups;
    const ahead50 = s.filter(x => x.ret[P] > D.bench50.ret[P]);

    const periods = `<div class="sp-periods" role="group" aria-label="Time frame">${['1D', '1W', '1M', '3M', '6M', '1Y'].map(p => `<button data-period="${p}" aria-pressed="${P === p}">${p}</button>`).join('')}</div>`;
    const kpi = (label, value, sub, dark) => `<div class="sp-kpi${dark ? ' dark' : ''}"><span>${label}</span><b>${value}</b><small>${sub}</small></div>`;
    const kpis = `<div class="sp-kpis">${kpi('Nifty 500', D.bench.level.toLocaleString('en-IN'), `${P} return · ${sign(br)}%`, true)}${kpi('Top sector', name(top), `${P} · ${signed(top.ret[P])}`)}${kpi('Outperformers', `${ahead.length} / ${n}`, `Ahead of the Nifty 500 · ${P}`)}${kpi('Lowest return', name(low), `${P} · ${signed(low.ret[P])}`)}</div>`;

    const bars = state.side === 'top' ? s.slice(0, 7) : s.slice(-7).reverse();
    const max = Math.max(...s.map(x => Math.abs(gap(x, P) ?? 0))) || 1;
    const perf = `<section class="sp-card"><div class="sp-head"><h2>Relative performance</h2><div class="sp-periods"><button data-rank="top" aria-pressed="${state.side === 'top'}">Top 7</button><button data-rank="bottom" aria-pressed="${state.side === 'bottom'}">Bottom 7</button></div></div>
      <p class="sp-sub">${P} return minus the Nifty 500's, in percentage points (pp)</p>
      ${bars.map(x => { const g = gap(x, P), w = Math.abs(g) / max * 50; return `<div class="sp-bar">${name(x)}<span class="track"><i class="${g >= 0 ? 'up' : 'down'}" style="width:${w}%"></i></span><b class="${cls(g)}">${sign(g)}</b></div>`; }).join('')}
      <p class="sp-example"><b>Reading the numbers:</b> ${esc(top.name)} returned ${sign(top.ret[P])}% over ${P}. The Nifty 500 returned ${sign(br)}%. The difference is ${sign(gap(top, P))} pp.</p></section>`;

    const groups = `<section class="sp-card"><div class="sp-head"><h2>Sector rotation</h2><button class="link" data-go="map">See the map</button></div>
      <p class="sp-sub">Each group compares 3-month and 1-year returns with the Nifty 500, whatever time frame is selected.</p>
      ${GROUPS.map(g => { const list_ = D.sectors.filter(x => x.group === g); return `<button class="sp-group" data-filter="${g}" aria-pressed="${state.filter === g}"><span class="tag g-${g}">${g}</span><b>${list_.length}</b><span><strong>${EXPLAIN[g]}</strong><small>${list_.length ? esc(list_.slice(0, 2).map(x => x.name).join(', ')) + (list_.length > 2 ? ` + ${list_.length - 2} more` : '') : 'None'}</small></span></button>`; }).join('')}
      <p class="sp-note"><button class="link" data-filter="Changed">${changed.length} ${changed.length === 1 ? 'sector' : 'sectors'} changed group in the last month</button> · Select a group to filter the table below.</p></section>`;

    const read = [
      `<b>${ahead.length} of ${n}</b> sectors beat the Nifty 500 over ${P}. Strongest: ${name(top)} (${signed(gap(top, P), ' pp')}). Weakest: ${name(s[n - 1])} (${signed(gap(s[n - 1], P), ' pp')}).`,
      `<b>${ahead50.length} of ${n}</b> sectors beat the Nifty 50 over ${P}. The Nifty 50 returned ${signed(D.bench50.ret[P])} against ${signed(br)} for the Nifty 500.`,
      `<b>Broad leadership</b> (ahead over 3 months, with at least 7 in 10 members also ahead): ${list(broad)}.`,
      `<b>Narrow leadership</b> (ahead over 3 months, but most members are not): ${list(narrow)}.`,
      `<b>Cheap against own 5 years</b> (P/E in bottom fifth): ${list(cheap)}. <b>Expensive</b> (top fifth): ${list(dear)}.`,
    ];
    if (m) read.push(`<b>The wider market:</b> ${m.a200}% of ${m.stocks.toLocaleString('en-IN')} stocks are above their 200-day average, against ${m.a200Month}% a month earlier (StockScans).`);
    if (r.Leading.f3) read.push(`<b>Don't chase the label:</b> since ${day(D.record.first)}, a “Leading” sector went on to beat the Nifty 500 over the next 3 months ${r.Leading.f3.hit}% of the time. <button class="link" data-go="record">See the track record</button>.`);

    const rows = s.filter(x => state.filter === 'All' || (state.filter === 'Changed' ? changed.includes(x) : x.group === state.filter));
    const chips = ['All', 'Changed', ...GROUPS].map(f => {
      const count = f === 'All' ? n : f === 'Changed' ? changed.length : s.filter(x => x.group === f).length;
      return `<button data-filter="${f}" aria-pressed="${state.filter === f}">${f === 'Changed' ? 'Changed in 1M' : f} ${count}</button>`;
    }).join('');

    return `<div class="sp-toolbar"><span>Time frame</span>${periods}</div>` + kpis + `<div class="sp-two sp-wide">${perf}${groups}</div>`
      + card('The read', '', `<ul class="sp-read">${read.map(t => `<li>${t}</li>`).join('')}</ul>`)
      + card('Group changes in the last 1 month', `Group on ${day(D.monthAgo)} compared with ${day(D.asOf)}.`, changed.length
        ? table('<th>Sector</th><th class="l">1 month ago</th><th class="l">Now</th><th>3M vs market</th>', changed.map(x => `<tr><td>${name(x)}</td><td class="l">${tag(x.prevGroup)}</td><td class="l">${tag(x.group)}</td><td>${signed(gap(x, '3M'), ' pp')}</td></tr>`).join(''))
        : '<p class="sp-note">No sector changed group.</p>')
      + card('All sectors', `Ranked by the ${P} gap to the Nifty 500. Select a name for its stocks.`, `<div class="sp-filters" id="all-sectors">${chips}</div>` + table(
        `<th>Sector</th><th class="l">Group</th><th>${P} return</th><th>${P} vs mkt</th><th>Stocks beating mkt (3M)</th><th>P/E percentile</th>` + (D.stockscans.strength ? '<th>StockScans score</th>' : ''),
        rows.map(x => { const k = D.stockscans.strength && D.stockscans.strength[x.id];
          return `<tr><td>${name(x)}</td><td class="l">${tag(x.group)}</td><td>${signed(x.ret[P])}</td><td>${signed(gap(x, P), ' pp')}</td><td>${meter(x.breadth.beat3m)}</td><td>${x.pe ? x.pe.pct : '–'}</td>${D.stockscans.strength ? `<td title="${k ? k.status : ''}">${k ? k.score.toFixed(1) : '–'}</td>` : ''}</tr>`; }).join('')));
  }

  function map() {
    const pts = D.sectors.filter(s => s.trail.length);
    const W = 900, H = 560, P = 40;
    const shown = pts.filter(s => state.mapGroup === 'All' || s.group === state.mapGroup);
    const scaled = shown.length ? shown : pts;
    const xs = scaled.flatMap(s => (state.pick === s.id ? s.trail : s.trail.slice(-1)).map(t => Math.abs(t[1])));
    const ys = scaled.flatMap(s => (state.pick === s.id ? s.trail : s.trail.slice(-1)).map(t => Math.abs(t[2])));
    const mx = Math.max(...xs) * 1.12, my = Math.max(...ys) * 1.12;
    const X = v => W / 2 + v / mx * (W / 2 - P), Y = v => H / 2 - v / my * (H / 2 - P);
    // Dots count as occupied space, so no label is drawn over a neighbour.
    const radius = s => 2.2 * Math.sqrt(s.stocks.length);
    const placed = shown.map(s => { const r = radius(s); return {x: X(s.trail.at(-1)[1]) - r, y: Y(s.trail.at(-1)[2]) + 4, w: 2 * r}; });
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Sector rotation map">
      <line x1="${P}" x2="${W - P}" y1="${H / 2}" y2="${H / 2}" stroke="#cbd5e1"/><line y1="${P}" y2="${H - P}" x1="${W / 2}" x2="${W / 2}" stroke="#cbd5e1"/>
      <text x="${W - P}" y="${P - 14}" text-anchor="end">AHEAD AND GAINING</text><text x="${P}" y="${P - 14}">BEHIND BUT IMPROVING</text>
      <text x="${P}" y="${H - P + 22}">BEHIND AND SLIPPING</text><text x="${W - P}" y="${H - P + 22}" text-anchor="end">AHEAD BUT FADING</text>
      <text x="${W - P}" y="${H / 2 - 6}" text-anchor="end">3M gap +${mx.toFixed(0)} pp</text><text x="${W / 2 + 6}" y="${P + 4}">4-week change +${my.toFixed(0)} pp</text>`;
    [...shown].sort((a, b) => b.trail.at(-1)[2] - a.trail.at(-1)[2]).forEach(s => {
      const [, x, y] = s.trail.at(-1), on = state.pick === s.id, dim = state.pick && !on;
      const px = X(x), py = Y(y), r = radius(s), w = s.name.length * 6.2;
      const sides = px > W * .72 ? [true, false] : [false, true];
      const spots = [0, -12, 12, -24, 24, -36, 36, 48, 60].flatMap(dy => sides.map(left => ({left, ly: py + 4 + dy, lx: left ? px - r - 3 : px + r + 3})));
      const free = c => { const x0 = c.left ? c.lx - w : c.lx; return x0 > 0 && x0 + w < W && !placed.some(p => Math.abs(p.y - c.ly) < 12 && x0 < p.x + p.w && p.x < x0 + w); };
      const {left, lx, ly} = spots.find(free) || spots[0];
      placed.push({x: left ? lx - w : lx, y: ly, w});
      // A label pushed away from its dot gets a leader line, so it cannot be misread.
      if (Math.abs(ly - py - 4) > 18) svg += `<line x1="${px}" y1="${py + r + 1}" x2="${lx}" y2="${ly - 4}" stroke="#94a3b8" opacity="${dim ? .25 : 1}"/>`;
      if (on) svg += `<polyline fill="none" stroke="${INK[s.group]}" stroke-width="2" points="${s.trail.map(t => X(t[1]) + ',' + Y(t[2])).join(' ')}"/>` +
        s.trail.slice(0, -1).map(t => `<circle cx="${X(t[1])}" cy="${Y(t[2])}" r="3" fill="${INK[s.group]}" data-tip="${day(t[0])}: gap ${sign(t[1])} pp, change ${sign(t[2])} pp"/>`).join('');
      svg += `<g opacity="${dim ? .25 : 1}" data-pick="${s.id}" style="cursor:pointer"><circle cx="${px}" cy="${py}" r="${r}" fill="${INK[s.group]}" fill-opacity=".82" stroke="#fff" stroke-width="2" data-tip="${esc(s.name)} · ${s.group} · ${s.stocks.length} stocks<br>3M gap ${sign(x)} pp · 4-week change ${sign(y)} pp"/><text x="${lx}" y="${ly}" text-anchor="${left ? 'end' : 'start'}" style="fill:#0f172a;font-weight:${on ? 700 : 500}">${esc(s.name)}</text></g>`;
    });
    return card('Rotation map', 'Right of centre is beating the market over 3 months; above centre is doing better than 4 weeks ago. Bubble size shows how many stocks the index holds. Select a sector to see its 8-week path.',
      `<div class="sp-filters" role="group" aria-label="Show group">${['All', ...GROUPS].map(g => `<button class="${g === 'All' ? '' : 'g-' + g}" data-mg="${g}" aria-pressed="${state.mapGroup === g}">${g} ${g === 'All' ? pts.length : pts.filter(s => s.group === g).length}</button>`).join('')}${state.pick ? ' <button data-pick="">Clear selection</button>' : ''}</div><div class="sp-scroll"><div style="min-width:640px">${svg}</svg></div></div>` + (shown.length ? '' : `<p class="sp-note">No sector is ${state.mapGroup} at present.</p>`));
  }

  function heat(v, max) {
    if (!has(v)) return '';
    const a = Math.min(Math.abs(v) / max, 1) * .38;
    return `background:rgba(${v > 0 ? '22,163,74' : '220,38,38'},${a.toFixed(2)})`;
  }
  const PER = ['1D', '1W', '1M', '3M', '6M', '1Y', '3Y'];
  const SCALE = {'1D': 2, '1W': 5, '1M': 10, '3M': 20, '6M': 30, '1Y': 40, '3Y': 100};
  const val = (s, p) => state.mode === 'vs' ? gap(s, p) : s.ret[p];

  function returns() {
    const key = s => state.sort === 'name' ? s.name : val(s, state.sort);
    const rows = [...D.sectors].sort((a, b) => {
      const x = key(a), y = key(b);
      return !has(x) ? 1 : !has(y) ? -1 : (x > y ? 1 : x < y ? -1 : 0) * state.dir;
    });
    const head = `<th><button data-sort="name">Sector</button></th>` + PER.map(p => `<th><button data-sort="${p}">${p}${state.sort === p ? (state.dir < 0 ? ' ▼' : ' ▲') : ''}</button></th>`).join('') + '<th>Level</th><th>P/E</th><th>P/B</th><th>Yield %</th>';
    return card('Returns heatmap', 'Price returns; 3Y is total, not annualised. Select a column to sort.',
      `<div class="sp-filters"><button data-mode="vs" aria-pressed="${state.mode === 'vs'}">vs Nifty 500 (pp)</button><button data-mode="abs" aria-pressed="${state.mode === 'abs'}">Returns (%)</button><button data-csv>Download CSV</button></div>` +
      table(head, rows.map(s => `<tr><td>${name(s)}</td>${PER.map(p => `<td style="${heat(val(s, p), SCALE[p])}">${sign(val(s, p))}</td>`).join('')}<td>${s.level.toLocaleString('en-IN')}</td><td>${s.pe ? s.pe.now : '–'}</td><td>${s.pb ? s.pb.now : '–'}</td><td>${has(s.yield) ? s.yield : '–'}</td></tr>`).join('')));
  }

  function spark(points, w = 120, h = 28) {
    const v = points.filter(p => has(p[1]));
    if (v.length < 2) return '–';
    const X = i => 2 + i / (v.length - 1) * (w - 4), Y = p => h - 2 - p / 100 * (h - 4);
    return `<svg viewBox="0 0 ${w} ${h}" style="width:${w}px;display:inline-block;vertical-align:middle" data-tip="${day(v[0][0])}: ${v[0][1]}% → ${day(v.at(-1)[0])}: ${v.at(-1)[1]}%"><line x1="0" x2="${w}" y1="${Y(50)}" y2="${Y(50)}" stroke="#e2e8f0"/><polyline fill="none" stroke="#1d4ed8" stroke-width="2" points="${v.map((p, i) => X(i) + ',' + Y(p[1])).join(' ')}"/></svg>`;
  }

  // Green: most members taking part. Amber: split. Red: few.
  function shade(v) {
    if (!has(v)) return '';
    const [rgb, a] = v >= 60 ? ['22,163,74', .14 + (v - 60) / 40 * .3] : v >= 40 ? ['245,158,11', .24] : ['220,38,38', .14 + (40 - v) / 40 * .3];
    return `background:rgba(${rgb},${a.toFixed(2)})`;
  }
  const pctCell = v => `<td style="${shade(v)}">${has(v) ? v + '%' : '–'}</td>`;

  function breadth() {
    const rows = [...D.sectors].sort((a, b) => (b.breadth.a50 ?? -1) - (a.breadth.a50 ?? -1));
    return card('Breadth inside each sector', 'An index can rise on two or three heavyweights. These show how many members are actually taking part. The median column is the typical member, not the index.',
      '<div class="sp-filters"><span class="tag g-Leading">60% or more: broad</span><span class="tag g-Cooling">40 to 59%: split</span><span class="tag g-Lagging">below 40%: narrow</span></div>' + table('<th>Sector</th><th>Above 50-day avg</th><th class="l">6-month trend</th><th>Above 200-day avg</th><th>Beating mkt (3M)</th><th>Median stock 3M</th><th>Index 3M</th><th>Index minus median</th>',
        rows.map(s => { const b = s.breadth, d = has(b.median3m) && has(s.ret['3M']) ? s.ret['3M'] - b.median3m : null;
          return `<tr><td>${name(s)} <small class="sp-note">${b.covered}</small></td>${pctCell(b.a50)}<td class="l">${spark(s.breadthHistory)}</td>${pctCell(b.a200)}${pctCell(b.beat3m)}<td>${signed(b.median3m, '%', 1)}</td><td>${signed(s.ret['3M'], '%', 1)}</td><td>${sign(d, 1)} pp</td></tr>`; }).join('')));
  }

  function value() {
    const k = state.metric, rows = D.sectors.filter(s => s[k]).sort((a, b) => a[k].pct - b[k].pct);
    const jan = rows.find(s => s[k].startDate)?.[k].startDate;
    // A high many times the median would flatten the whole bar, so cut the scale there.
    const extreme = v => v.hi > v.median * 8;
    const bar = v => {
      const top = extreme(v) ? v.median * 3 : v.hi;
      const at = x => Math.max(0, Math.min(100, (x - v.lo) / ((top - v.lo) || 1) * 100));
      return `<span class="sp-end sp-lo">${v.lo.toFixed(1)}</span><span class="sp-range" data-tip="5-year low ${v.lo}, median ${v.median}, high ${v.hi}. Shaded: middle 80% of days."><i style="left:${at(v.p10)}%;width:${at(v.p90) - at(v.p10)}%"></i><u style="left:${at(v.median)}%"></u><b style="left:calc(${at(v.now)}% - 1px)"></b></span><span class="sp-end">${v.hi.toFixed(1)}${extreme(v) ? '*' : ''}</span>`;
    };
    return card('Valuation against its own history', 'Cheapest first, by percentile: the share of days in the last 5 years (or since the index data begins) with a multiple at or below today’s. YTD change is in the multiple itself, so it reflects both price and reported earnings or book value. On each bar, the small numbers are that sector’s 5-year low and high, the dark marker is today, the thin line is the median and the shading covers the middle 80% of days.',
      `<div class="sp-filters"><button data-metric="pe" aria-pressed="${k === 'pe'}">P/E</button><button data-metric="pb" aria-pressed="${k === 'pb'}">P/B</button></div>` +
      table(`<th>Sector</th><th class="l">Group</th><th>${jan ? day(jan) : 'Start of year'}</th><th>Now</th><th>YTD change</th><th>Median</th><th>vs median</th><th class="l">5-year range</th><th>Percentile</th><th class="l">Data since</th>`,
        rows.map(s => { const v = s[k]; return `<tr><td>${name(s)}</td><td class="l">${tag(s.group)}</td><td>${v.start ?? '–'}</td><td><b>${v.now}</b></td><td>${v.start ? sign((v.now / v.start - 1) * 100, 1) + '%' : '–'}</td><td>${v.median}</td><td>${sign((v.now / v.median - 1) * 100, 0)}%</td><td class="l">${bar(v)}</td><td>${v.pct}</td><td class="l">${day(v.since)}</td></tr>`; }).join('')) +
      (rows.some(s => extreme(s[k])) ? '<p class="sp-note">* NSE published very high multiples for this sector in part of the period, which happens when index earnings are very small. Its bar is cut short of that high, and its median and percentile are less meaningful.</p>' : ''));
  }

  function history() {
    const rows = [...D.sectors].sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || gap(b, '3M') - gap(a, '3M'));
    return card('Who led, week by week', `52 weeks to ${day(D.asOf)}. Each cell is that week's group.`,
      `<div class="sp-filters">${GROUPS.map(tag).join(' ')}</div><div class="sp-scroll"><table class="sp-time"><tbody>${rows.map(s => `<tr><td>${name(s)}</td>${s.timeline.map((g, i) => `<td><i style="background:${g ? INK[g] : '#e2e8f0'}" data-tip="${esc(s.name)} · ${day(D.weeks[i])} · ${g || 'no data'}"></i></td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
  }

  function record() {
    const r = D.record;
    const cell = x => x ? `<td>${signed(x.avg, ' pp')}</td><td>${signed(x.median, ' pp')}</td><td>${x.hit}%</td><td>${x.n}</td>` : '<td colspan="4">–</td>';
    const years = Object.keys(r.byYear).sort();
    const takeaway = k => {
      const span = k === 'f1' ? 'month' : '3 months', base = r.all[k].hit;
      const diff = g => { const d = r.groups[g][k].hit - base; return d === 0 ? 'the same as' : `${Math.abs(d)} points ${d > 0 ? 'better than' : 'worse than'}`; };
      const best = [...GROUPS].sort((a, b) => r.groups[b][k].hit - r.groups[a][k].hit)[0];
      return `<div class="sp-take"><p><b>In one line:</b> picking any sector, of any label, beat the Nifty 500 over the next ${span} ${base}% of the time. Picking ${best === 'Emerging' ? 'an' : 'a'} <b>${best}</b> sector did so ${r.groups[best][k].hit}% of the time, ${diff(best)} that.</p>
        <p>Against the same ${base}%: ${GROUPS.filter(g => g !== best).map(g => `${g} was ${r.groups[g][k].hit}% (${diff(g)} it)`).join(', ')}.</p></div>`;
    };
    const lead = years.filter(y => r.byYear[y].Leading);
    const hi = [...lead].sort((a, b) => r.byYear[b].Leading.avg - r.byYear[a].Leading.avg)[0];
    const eg = lead.includes('2025') ? '2025' : lead.at(-1);
    const flips = GROUPS.filter(g => { const v = years.map(y => r.byYear[y][g]?.avg).filter(has); return v.some(x => x > 0) && v.some(x => x < 0); });
    const explain = `<div class="sp-take"><p><b>How to read it.</b> Take Leading in ${eg}: ${sign(r.byYear[eg].Leading.avg)} means that sectors labelled Leading at a month-end in ${eg} finished, on average, ${Math.abs(r.byYear[eg].Leading.avg).toFixed(2)} percentage points ${r.byYear[eg].Leading.avg >= 0 ? 'ahead of' : 'behind'} the Nifty 500 over the following 3 months. If the Nifty 500 had returned 3%, such a sector returned about ${(3 + r.byYear[eg].Leading.avg).toFixed(1)}%.</p>
      ${hi !== eg ? `<p>${hi} shows ${sign(r.byYear[hi].Leading.avg)}, so the same label was worth far more that year than the ${sign(r.byYear[eg].Leading.avg)} of ${eg}. The label did not carry a fixed edge.</p>` : ''}
      <p><b>Colours:</b> green means the group finished ahead of the Nifty 500, red means behind. A deeper shade is a bigger gap (full strength at 8 points or more); near white is close to nil.</p>
      <p><b>The essence:</b> ${flips.length ? `${flips.join(', ')} ${flips.length > 1 ? 'were' : 'was'} ahead in some years and behind in others. ` : ''}Treat a label as a description of what has happened, with at most a slight tilt for what follows. ${years[0]} and ${years.at(-1)} are part-years with fewer cases.</p></div>`;
    return card('What happened after each label', `Every month-end from ${day(r.first)} to ${day(r.last)}: the sector's group that day, then how far it finished ahead of (or behind) the Nifty 500. “Win rate” is how often it finished ahead.`,
      ['f1', 'f3'].map(k => `<h3>Next ${k === 'f1' ? '1 month' : '3 months'}</h3>` + table('<th>Group at the time</th><th>Average gap</th><th>Median gap</th><th>Win rate</th><th>Cases</th>', GROUPS.map(g => `<tr><td>${tag(g)}</td>${cell(r.groups[g][k])}</tr>`).join('') + `<tr><td><b>Any sector</b></td>${cell(r.all[k])}</tr>`) + takeaway(k)).join('') +
      '<h3>Does it hold every year? Average 3-month gap by the year of the signal</h3>' +
      table('<th>Group at the time</th>' + years.map(y => `<th>${y}</th>`).join(''), GROUPS.map(g => `<tr><td>${tag(g)}</td>${years.map(y => { const x = r.byYear[y][g]; return x ? `<td style="${heat(x.avg, 8)}" data-tip="${x.n} cases, win rate ${x.hit}%">${sign(x.avg)}</td>` : '<td>–</td>'; }).join('')}</tr>`).join('')) + explain +
      '<p class="sp-note">Gaps of a few points in win rate are within chance on a sample this small. Read a win rate near 50% as a coin flip. If a group’s average changes sign from year to year, it has not been a dependable signal. Past patterns need not repeat.</p>');
  }

  function compare() {
    const A = byId[state.a], B = byId[state.b];
    const rel = s => { const base = s.weekly[0] / D.bench.weekly[0]; return s.weekly.map((v, i) => v ? v / D.bench.weekly[i] / base * 100 : null); };
    const a = rel(A), b = rel(B), all = [...a, ...b, 100].filter(has);
    const W = 900, H = 320, P = 40, R = 130, lo = Math.min(...all), hi = Math.max(...all);
    const X = i => P + i / (D.weeks.length - 1) * (W - P - R), Y = v => H - 28 - (v - lo) / ((hi - lo) || 1) * (H - 48);
    const line = (v, c) => `<polyline fill="none" stroke="${c}" stroke-width="2" points="${v.map((y, i) => has(y) ? X(i) + ',' + Y(y) : '').join(' ')}"/>`;
    let ya = Y(a.at(-1)), yb = Y(b.at(-1));
    if (Math.abs(ya - yb) < 14) { const m = (ya + yb) / 2, up = ya <= yb ? -7 : 7; ya = m + up; yb = m - up; }
    const hits = D.weeks.map((w, i) => `<rect x="${X(i) - 8}" y="0" width="16" height="${H - 24}" fill="transparent" data-tip="${day(w)}<br>${esc(A.name)} ${a[i]?.toFixed(1) ?? '–'}<br>${esc(B.name)} ${b[i]?.toFixed(1) ?? '–'}"/>`).join('');
    const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Relative strength against Nifty 500"><line x1="${P}" x2="${W - R}" y1="${Y(100)}" y2="${Y(100)}" stroke="#94a3b8" stroke-dasharray="4 4"/><text x="4" y="${Y(100) + 4}">100</text><text x="4" y="${Y(hi) + 4}">${hi.toFixed(0)}</text><text x="4" y="${Y(lo) + 4}">${lo.toFixed(0)}</text><text x="${P}" y="${H - 8}">${day(D.weeks[0])}</text><text x="${W - R}" y="${H - 8}" text-anchor="end">${day(D.weeks.at(-1))}</text>${line(a, '#1d4ed8')}${line(b, '#d97706')}<text x="${W - R + 8}" y="${ya + 4}" style="fill:#0f172a;font-weight:700">${esc(A.name)}</text><text x="${W - R + 8}" y="${yb + 4}" style="fill:#0f172a;font-weight:700">${esc(B.name)}</text>${hits}</svg>`;
    const pick = (k, v) => `<select data-side="${k}" aria-label="Sector ${k.toUpperCase()}">${D.sectors.map(s => `<option value="${s.id}"${s.id === v ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select>`;
    const row = (label, f) => `<tr><td>${label}</td><td>${f(A)}</td><td>${f(B)}</td></tr>`;
    return card('Compare two sectors', 'Each line is the sector divided by the Nifty 500, set to 100 a year ago. A rising line is beating the market.',
      `<div class="sp-filters">${pick('a', state.a)} ${pick('b', state.b)} <span class="tag" style="background:#1d4ed8;color:#fff">${esc(A.name)}</span><span class="tag" style="background:#d97706;color:#fff">${esc(B.name)}</span></div><div class="sp-scroll"><div style="min-width:600px">${svg}</div></div>` +
      table(`<th>Measure</th><th>${esc(A.name)}</th><th>${esc(B.name)}</th>`, row('Group', s => tag(s.group)) + PER.map(p => row(`${p} vs market`, s => signed(gap(s, p), ' pp'))).join('') + row('P/E (5Y percentile)', s => s.pe ? `${s.pe.now} (${s.pe.pct})` : '–') + row('P/B (5Y percentile)', s => s.pb ? `${s.pb.now} (${s.pb.pct})` : '–') + row('Above 200-day average', s => meter(s.breadth.a200)) + row('Members beating market, 3M', s => meter(s.breadth.beat3m))));
  }

  function sector() {
    const s = byId[state.pick] || byId[state.a], k = state.stockSort, b3 = D.bench.ret['3M'];
    const rows = [...s.stocks].sort((x, y) => k === 's' ? x.s.localeCompare(y.s) : (y[k] ?? -1e9) - (x[k] ?? -1e9));
    const yn = v => v === null ? '–' : v ? '<span class="pos">Above</span>' : '<span class="neg">Below</span>';
    const st = D.stockscans.strength && D.stockscans.strength[s.id];
    const tile = (l, v, sm) => `<div class="sp-tile"><span>${l}</span><b>${v}</b><small>${sm}</small></div>`;
    const col = (key, label) => `<th><button data-stock="${key}">${label}${k === key ? ' ▼' : ''}</button></th>`;
    return `<div class="sp-filters"><select data-drill aria-label="Sector">${D.sectors.map(x => `<option value="${x.id}"${x.id === s.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>` +
      `<div class="sp-tiles">${tile('Group', tag(s.group), 'was ' + (s.prevGroup || '–') + ' on ' + day(D.monthAgo))}${tile('3M vs Nifty 500', signed(gap(s, '3M'), ' pp'), 'index return ' + sign(s.ret['3M']) + '%')}${tile('Members beating market', (s.breadth.beat3m ?? '–') + '%', 'over 3 months')}${tile('P/E', s.pe ? s.pe.now : '–', s.pe ? s.pe.pct + 'th percentile, median ' + s.pe.median : 'not enough history')}${st ? tile('StockScans strength', st.score.toFixed(1), st.status + ', ' + sign(st.chg1m, 1) + ' in 1M') : ''}</div>` +
      card(`${esc(s.name)}: ${s.stocks.length} stocks`, `Members of ${esc(s.index)} as of the latest NSE list. Nifty 500 returned ${sign(b3)}% over 3 months.`,
        table(`<th><button data-stock="s">Stock${k === 's' ? ' ▼' : ''}</button></th><th>Price ₹</th>${col('r1m', '1M %')}${col('r3m', '3M %')}${col('r1y', '1Y %')}<th>3M vs market</th>${col('rs', 'RS')}${col('rvol', 'Rel. volume')}<th>50-day avg</th><th>200-day avg</th>`,
          rows.map(x => `<tr><td title="${esc(x.n)}"><a href="https://www.nseindia.com/get-quotes/equity?symbol=${encodeURIComponent(x.s)}" target="_blank" rel="noopener">${esc(x.s)}</a>${x.adj ? `<sup data-tip="Adjusted for a split, bonus or demerger on ${x.adj.map(day).join(', ')}">adj</sup>` : ''}</td><td>${x.px.toLocaleString('en-IN')}</td><td>${signed(x.r1m, '', 1)}</td><td>${signed(x.r3m, '', 1)}</td><td>${signed(x.r1y, '', 1)}</td><td>${signed(has(x.r3m) ? x.r3m - b3 : null, ' pp', 1)}</td><td>${x.rs ?? '–'}</td><td>${has(x.rvol) ? x.rvol + '×' : '–'}</td><td>${yn(x.a50)}</td><td>${yn(x.a200)}</td></tr>`).join('')));
  }

  const VIEWS = {overview, map, returns, stocks: leadingStocks, breadth, value, history, record, compare, sector};
  function render() {
    hideTip();
    app.innerHTML = VIEWS[state.tab]();
    document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === state.tab));
  }
  function go(tab, extra = {}) {
    Object.assign(state, extra, {tab});
    history_.replaceState(null, '', '#' + tab + (tab === 'sector' ? '/' + state.pick : ''));
    render();
  }
  const history_ = window.history;

  function csv() {
    const head = ['Sector', 'Group', 'Level', ...PER.map(p => p + ' return %'), ...PER.map(p => p + ' vs Nifty 500 pp'), 'PE', 'PE percentile', 'PB', 'Yield %'];
    const rows = D.sectors.map(s => [s.name, s.group, s.level, ...PER.map(p => s.ret[p]), ...PER.map(p => has(gap(s, p)) ? gap(s, p).toFixed(2) : ''), s.pe?.now, s.pe?.pct, s.pb?.now, s.yield]);
    const text = [head, ...rows].map(r => r.map(v => `"${v ?? ''}"`).join(',')).join('\n');
    const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(new Blob([text], {type: 'text/csv'})), download: `vatayan-sector-rotation-${D.asOf}.csv`});
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const tip = Object.assign(document.createElement('div'), {id: 'tip', hidden: true});
  document.body.append(tip);
  function hideTip() { tip.hidden = true; }
  document.addEventListener('mousemove', e => {
    const el = e.target.closest?.('[data-tip]');
    if (!el) return hideTip();
    tip.innerHTML = el.dataset.tip;
    tip.hidden = false;
    tip.style.left = Math.min(e.clientX + 12, innerWidth - tip.offsetWidth - 8) + 'px';
    tip.style.top = (e.clientY + 14) + 'px';
  });

  $('main').addEventListener('click', e => {
    const t = e.target.closest('button,[data-pick]');
    if (!t || !D) return;
    const d = t.dataset;
    if (d.tab) return go(d.tab, d.tab === 'sector' && !state.pick ? {pick: state.a} : {});
    if (d.open) { go('sector', {pick: d.open}); return $('.sp-tabs').scrollIntoView(); }
    if (d.go) return go(d.go);
    if ('csv' in d) return csv();
    if ('pick' in d) state.pick = d.pick && d.pick !== state.pick ? d.pick : null;
    else if (d.filter) state.filter = state.filter === d.filter && d.filter !== 'All' ? 'All' : d.filter;
    else if (d.mg) { state.mapGroup = state.mapGroup === d.mg ? 'All' : d.mg; state.pick = null; }
    else if (d.tf) { state.stockPeriod = d.tf; state.more = false; }
    else if (d.sec) { state.sec = d.sec; state.more = false; }
    else if (d.sig) { state.sig = d.sig; state.more = false; }
    else if (d.psort) state.pickSort = d.psort;
    else if ('more' in d) state.more = !state.more;
    else if (d.period) state.period = d.period;
    else if (d.rank) state.side = d.rank;
    else if (d.mode) state.mode = d.mode;
    else if (d.metric) state.metric = d.metric;
    else if (d.stock) state.stockSort = d.stock;
    else if (d.sort) { state.dir = state.sort === d.sort ? -state.dir : d.sort === 'name' ? 1 : -1; state.sort = d.sort; }
    else return;
    render();
  });
  $('main').addEventListener('change', e => {
    const d = e.target.dataset;
    if (d.side) { state[d.side] = e.target.value; render(); }
    if ('drill' in d) go('sector', {pick: e.target.value});
  });

  function fromHash() {
    const [tab, id] = location.hash.slice(1).split('/');
    if (!VIEWS[tab]) return false;
    state.tab = tab;
    if (byId[id]) state.pick = id;
    return true;
  }
  addEventListener('hashchange', () => { if (D && fromHash()) render(); });

  fetch('data.json', {cache: 'no-cache'}).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(data => {
    D = data;
    D.stockscans = D.stockscans || {};
    byId = Object.fromEntries(D.sectors.map(s => [s.id, s]));
    if (!byId[state.a]) state.a = D.sectors[0].id;
    if (!byId[state.b]) state.b = D.sectors[1].id;
    $('[data-asof]').textContent = day(D.asOf);
    $('#bench').innerHTML = [D.bench, D.bench50].map(b => `<div class="sp-index"><div class="sp-index-name"><b>${esc(b.name)}</b><span>${b.level.toLocaleString('en-IN')}</span></div>${[['1W', '1 week'], ['1M', '1 month'], ['3M', '3 months'], ['1Y', '1 year'], ['3Y', '3 years']].map(([p, label]) => `<div class="sp-box"><span>${label}</span><b class="${cls(b.ret[p])}">${sign(b.ret[p])}%</b></div>`).join('')}</div>`).join('') + '<p class="sp-note">Price returns; 3 years is the total change, not per year.</p>';
    fromHash();
    render();
  }).catch(() => { app.innerHTML = '<p class="sp-note">The data could not be loaded. Please refresh the page.</p>'; });
})();
