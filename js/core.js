/* Data loading, formatting, trading charges and the rule tester. Plain scripts, so the site also works by double-clicking index.html. */
var HS = (typeof window !== "undefined" ? window : globalThis).HS = { store: {}, waiting: {} };
HS.put = function (key, value) { HS.store[key] = value; (HS.waiting[key] || []).forEach(function (f) { f(value); }); delete HS.waiting[key]; };

HS.prices = function (sym) {
  function ready() {
    const d = HS.store[sym];
    if (!d.ms) { let day = 0; const base = Date.UTC(2013, 0, 1); d.ms = d.t.map(function (x) { day += x; return base + day * 864e5; }); }
    return d;
  }
  if (HS.store[sym]) return Promise.resolve(ready());
  return new Promise(function (ok, fail) {
    if (HS.waiting[sym]) { HS.waiting[sym].push(function () { ok(ready()); }); HS.waiting[sym].fails.push(fail); return; }
    HS.waiting[sym] = [function () { ok(ready()); }]; HS.waiting[sym].fails = [fail];
    const el = document.createElement("script");
    el.src = "data/px/" + encodeURIComponent(sym.replace("&", "_")) + ".js";
    el.onerror = function () { const w = HS.waiting[sym].fails; delete HS.waiting[sym]; w.forEach(function (f) { f(new Error("Could not load prices for " + sym)); }); };
    document.head.append(el);
  });
};

/* ---------- formatting ---------- */
const inr0 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }), inr2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
HS.rs = function (v, paise) { const a = Math.abs(v); return (v < 0 && (paise ? a >= .005 : a >= .5) ? "−" : "") + "₹" + (paise ? inr2 : inr0).format(a); };
HS.pct = function (v, dp) { if (v == null || !isFinite(v)) return "–"; dp = dp == null ? 1 : dp; const s = Math.abs(v * 100).toFixed(dp); return (+s === 0 ? "" : v > 0 ? "+" : "−") + s + "%"; };
HS.plain = function (v, dp) { return v == null || !isFinite(v) ? "–" : (v * 100).toFixed(dp || 0) + "%"; };
HS.date = function (ms, long) { return new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: long ? "long" : "short", year: "numeric", timeZone: "UTC" }); };
HS.dir = function (v) { return v == null || Math.abs(v) < 5e-5 ? "" : v > 0 ? "up" : "down"; };

/* ---------- charges: a typical Indian broker’s delivery order, rates in force on 31 Dec 2026 ---------- */
HS.charges = function (value, side) {
  const broker = Math.min(Math.max(Math.min(value * .001, 20), 2), value * .025), stt = value * .001, exch = value * .0000307, sebi = value * .000001;
  const stamp = side === "BUY" ? value * .00015 : 0, dp = side === "SELL" ? 18.5 : 0;
  return broker + stt + exch + sebi + stamp + dp + .18 * (broker + exch + sebi + dp);
};
HS.sharesFor = function (cash, price) {
  let n = Math.max(0, Math.floor(cash / price));
  while (n > 0 && n * price + HS.charges(n * price, "BUY") > cash) n--;
  return n;
};

/* ---------- indicators ---------- */
HS.sma = function (c, n) { const out = new Array(c.length).fill(null); let s = 0; for (let i = 0; i < c.length; i++) { s += c[i]; if (i >= n) s -= c[i - n]; if (i >= n - 1) out[i] = Math.round(s / n * 1e8) / 1e8; /* rounding stops tiny errors from flipping a tie */ } return out; };
HS.rsi = function (c, n) {
  const out = new Array(c.length).fill(null); let g = 0, l = 0;
  for (let i = 1; i < c.length; i++) {
    const d = c[i] - c[i - 1], u = Math.max(d, 0), w = Math.max(-d, 0);
    if (i <= n) { g += u / n; l += w / n; } else { g = (g * (n - 1) + u) / n; l = (l * (n - 1) + w) / n; }
    if (i >= n) out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  }
  return out;
};

/* ---------- rules. Each returns, for every close, true = own it, false = stay out, null = keep the last decision ---------- */
HS.rules = {
  trend: { name: "Long-term trend", line: "Own it while the price is above its long average. Sell when it drops below.", params: { n: ["Average length (days)", 200, 20, 300] },
    run: function (d, p) { const a = HS.sma(d.c, p.n); return d.c.map(function (x, i) { return a[i] == null ? null : x > a[i]; }); }, warm: function (p) { return p.n; } },
  cross: { name: "Average crossover", line: "Buy when the short average rises above the long one. Sell when it falls back below.", params: { a: ["Short average (days)", 50, 5, 100], b: ["Long average (days)", 200, 30, 300] },
    run: function (d, p) { const a = HS.sma(d.c, p.a), b = HS.sma(d.c, p.b); return d.c.map(function (x, i) { return a[i] == null || b[i] == null ? null : a[i] > b[i]; }); }, warm: function (p) { return Math.max(p.a, p.b); } },
  breakout: { name: "New-high breakout", line: "Buy when the price closes at a new high. Sell when it closes at a new low.", params: { a: ["New high of (days)", 55, 10, 250], b: ["New low of (days)", 20, 5, 120] },
    run: function (d, p) { return d.c.map(function (x, i) { if (i < Math.max(p.a, p.b)) return null; let hi = -1 / 0, lo = 1 / 0; for (let k = 1; k <= p.a; k++) hi = Math.max(hi, d.c[i - k]); for (let k = 1; k <= p.b; k++) lo = Math.min(lo, d.c[i - k]); return x > hi ? true : x < lo ? false : null; }); }, warm: function (p) { return Math.max(p.a, p.b); } },
  dip: { name: "Buy the dip", line: "In a long-term uptrend, buy after a sharp fall. Sell once the price has recovered.", params: { a: ["Buy when RSI is below", 35, 10, 45], b: ["Sell when RSI is above", 60, 50, 85] },
    run: function (d, p) { const r = HS.rsi(d.c, 14), m = HS.sma(d.c, 200); return d.c.map(function (x, i) { return m[i] == null || r[i] == null ? null : r[i] > p.b ? false : r[i] < p.a && x > m[i] ? true : null; }); }, warm: function () { return 200; } }
};
HS.defaults = function (key) { const o = {}; Object.entries(HS.rules[key].params).forEach(function (e) { o[e[0]] = e[1][1]; }); return o; };

/* Decide at the close, trade at the next day's opening price made 0.05% worse, whole shares only, charges on every order.
   opt: {rule, params, cash, stop (fraction or 0), from (index)}. rule "hold" buys once and keeps it. */
HS.SLIP = .0005;
HS.test = function (d, opt) {
  const N = d.c.length, hold = opt.rule === "hold", sig = hold ? null : HS.rules[opt.rule].run(d, opt.params), start = opt.from;
  let cash = opt.cash, qty = 0, paid = 0, entry = null, want = false, peak = opt.cash, dd = 0, inDays = 0, locked = false;
  const eq = [], trades = [];
  function sell(i, px, why) {
    const v = qty * px, ch = HS.charges(v, "SELL"); cash += v - ch; paid += ch;
    trades.push({ i0: entry.i, i1: i, p0: entry.px, p1: px, q: qty, pl: v - ch - entry.cost, r: (v - ch) / entry.cost - 1, why: why, open: false }); qty = 0; entry = null;
  }
  if (hold) want = true;
  else if (start > 0) { for (let i = 0; i < start; i++) if (sig[i] != null) want = sig[i]; }
  for (let i = start; i < N; i++) {
    if (want && !qty && !locked) {
      const px = d.o[i] * (1 + HS.SLIP), n = HS.sharesFor(cash, px);
      if (n) { const v = n * px, ch = HS.charges(v, "BUY"); cash -= v + ch; paid += ch; qty = n; entry = { i: i, px: px, cost: v + ch }; }
    } else if (!want && qty) sell(i, d.o[i] * (1 - HS.SLIP), "rule");
    if (qty && opt.stop) { const s = entry.px * (1 - opt.stop); if (d.l[i] <= s) { sell(i, Math.min(s, i === entry_i(i) ? s : d.o[i]) * (1 - HS.SLIP), "stop"); locked = true; } }
    if (qty) inDays++;
    const e = cash + qty * d.c[i]; eq.push(e); peak = Math.max(peak, e); dd = Math.min(dd, e / peak - 1);
    if (!hold && sig[i] != null) { want = sig[i]; if (!want) locked = false; }
  }
  function entry_i() { return entry ? entry.i : -1; }
  if (qty) { const px = d.c[N - 1], v = qty * px; trades.push(Object.assign({}, { i0: entry.i, i1: N - 1, p0: entry.px, p1: px, q: qty, pl: v - entry.cost, r: v / entry.cost - 1, why: "open", open: true })); }
  const done = trades.filter(function (t) { return !t.open; }), win = done.filter(function (t) { return t.pl > 0; }), sum = function (a) { return a.reduce(function (s, t) { return s + t.pl; }, 0); };
  const lose = -sum(done.filter(function (t) { return t.pl <= 0; })), years = (d.ms[N - 1] - d.ms[start]) / 864e5 / 365.25, end = eq[eq.length - 1];
  return { eq: eq, trades: trades, end: end, total: end / opt.cash - 1, yearly: years > 0 ? Math.pow(end / opt.cash, 1 / years) - 1 : 0, years: years, dd: dd, charges: paid, closed: done.length,
    win: done.length ? win.length / done.length : null, factor: lose > 0 ? sum(win) / lose : null, avgDays: done.length ? done.reduce(function (s, t) { return s + (d.ms[t.i1] - d.ms[t.i0]) / 864e5; }, 0) / done.length : null, inMarket: inDays / eq.length };
};
