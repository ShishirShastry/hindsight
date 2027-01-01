// Runs every rule with its standard settings on all 50 stocks and writes data/rules.js. Uses the site's own engine.
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..");
globalThis.document = {}; (0, eval)(fs.readFileSync(R + "/js/core.js", "utf8")); const put = s => (0, eval)(fs.readFileSync(R + "/data/" + s, "utf8"));
(async () => {
  put("stocks.js"); const list = HS.store.stocks.list, out = {}, med = a => { a = [...a].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
  const res = []; for (const s of list) { put("px/" + s.s.replace("&", "_") + ".js"); const d = await HS.prices(s.s), from = 301; const h = HS.test(d, { rule: "hold", cash: 1e5, from });
    const row = { s: s.s, hold: h }; for (const k in HS.rules) row[k] = HS.test(d, { rule: k, params: HS.defaults(k), cash: 1e5, stop: 0, from }); res.push(row); }
  for (const k of ["hold", ...Object.keys(HS.rules)]) out[k] = { beat: res.filter(r => r[k].end > r.hold.end).length, yearly: +med(res.map(r => r[k].yearly)).toFixed(4), dd: +med(res.map(r => r[k].dd)).toFixed(4), lessDd: res.filter(r => r[k].dd > r.hold.dd).length, charges: Math.round(med(res.map(r => r[k].charges))), trades: med(res.map(r => r[k].closed)) };
  fs.writeFileSync(R + "/data/rules.js", 'HS.put("ruleTable",' + JSON.stringify(out) + ");\n"); console.table(out);
  fs.writeFileSync(__dirname + "/engine_out.json", JSON.stringify(res.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.end ? { end: v.end, n: v.trades.length, ch: v.charges, dd: v.dd } : v])))));
})();
