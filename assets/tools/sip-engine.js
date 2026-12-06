/* Vatayan Labs — SIP reality check engine. Pure functions, no DOM.
   Used by /tools/sip-reality-check/ (with sip-ui.js) and testable in node. */
(function (root) {
  'use strict';

  // Monthly IRR of cashflows (one per month, index = month), annualised.
  // Solves by bisection on the monthly rate; robust for SIP cashflow shapes.
  function xirrMonthly(flows) {
    const npv = r => { let s = 0, d = 1; for (let i = 0; i < flows.length; i++) { s += flows[i] / d; d *= 1 + r; } return s; };
    let lo = -0.2, hi = 0.2, flo = npv(lo), fhi = npv(hi);
    if (flo * fhi > 0) return NaN;
    for (let k = 0; k < 100; k++) {
      const mid = (lo + hi) / 2, f = npv(mid);
      if (Math.abs(f) < 1e-7) { lo = hi = mid; break; }
      if ((f > 0) === (flo > 0)) { lo = mid; flo = f; } else { hi = mid; }
    }
    return Math.pow(1 + (lo + hi) / 2, 12) - 1;
  }

  // One SIP window: invest `amt` at nav[s], nav[s+1] ... nav[s+n-1]; value at endNav.
  // Returns the month-by-month path too, for drawing the journey.
  function windowRun(nav, s, n, amt, endNav) {
    let units = 0, inv = 0;
    const path = [];
    for (let i = 0; i < n; i++) {
      units += amt / nav[s + i]; inv += amt;
      const v = units * (i + 1 < n ? nav[s + i + 1] : endNav);
      path.push({ inv, val: v });
    }
    const value = units * endNav;
    const flows = new Array(n + 1).fill(-amt); flows[n] = value; // last instalment at n-1, valued one month later
    return { value, invested: inv, xirr: xirrMonthly(flows), path };
  }

  // Every rolling window of n monthly instalments that has fully completed.
  // The window starting at index s is valued at nav[s+n] (the next month's NAV).
  function rolling(nav, n, amt) {
    const out = [];
    for (let s = 0; s + n < nav.length; s++) {
      const r = windowRun(nav, s, n, amt, nav[s + n]);
      let under = 0, worst = 0;
      for (const p of r.path) { if (p.val < p.inv) under++; worst = Math.min(worst, p.val / p.inv - 1); }
      out.push({ s, xirr: r.xirr, value: r.value, invested: r.invested, under, worst });
    }
    return out;
  }

  function quantile(sorted, q) {
    if (!sorted.length) return NaN;
    const i = (sorted.length - 1) * q, a = Math.floor(i), b = Math.ceil(i);
    return sorted[a] + (sorted[b] - sorted[a]) * (i - a);
  }

  function summary(rows, promised, fd) {
    const xs = rows.map(r => r.xirr).filter(isFinite).sort((a, b) => a - b);
    const n = xs.length;
    if (!n) return null;
    let worst = rows[0], best = rows[0];
    for (const r of rows) { if (r.xirr < worst.xirr) worst = r; if (r.xirr > best.xirr) best = r; }
    return {
      n, worst, best,
      p10: quantile(xs, .1), median: quantile(xs, .5), p90: quantile(xs, .9),
      loss: xs.filter(x => x < 0).length / n,
      belowFd: xs.filter(x => x < fd).length / n,
      metPromise: xs.filter(x => x >= promised).length / n,
    };
  }

  // Value of a smooth SIP at a constant annual return, month by month (same timing as windowRun).
  function smoothPath(n, amt, annual) {
    const r = Math.pow(1 + annual, 1 / 12) - 1, out = [];
    let v = 0;
    for (let i = 0; i < n; i++) { v = (v + amt) * (1 + r); out.push(v); }
    return out;
  }

  const api = { xirrMonthly, windowRun, rolling, summary, smoothPath, quantile };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SIPR = api;
})(this);
