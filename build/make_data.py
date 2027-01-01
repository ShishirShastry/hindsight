"""Invent 50 companies and 14 years of daily prices. Nothing here comes from a real company or a real market feed.

Each price mixes a shared market move, a move shared by its type of business and its own move. Calm and rough
spells alternate, and sudden jumps happen now and then. Run: python3 build/make_data.py, then node build/rules.js
"""
import json, random
from pathlib import Path
import numpy as np, pandas as pd
OUT = Path(__file__).resolve().parent.parent / "data"; (OUT / "px").mkdir(parents=True, exist_ok=True); rg = np.random.default_rng(50_2027)
WHO = {"Banks and finance": ["Peepal Bank", "Anthill Finance", "Lotus Lane Bank", "Copperpot Capital", "Monsoon Mutual", "Banyan Street Bank", "Tiffin Insurance", "Kite String Finance"],
 "IT services": ["Firefly Systems", "Ninth Cloud Software", "Papercrane Tech", "Blue Mynah Digital", "Jugnu Data"], "Consumer goods": ["Cardamom Foods", "Gulmohar Soaps", "Mangotree Snacks", "Clay Cup Tea", "Jasmine Paints", "Old Well Water"],
 "Cars and bikes": ["Chital Motors", "Rickshaw Works", "Silver Spoke Bikes", "Langur Auto", "Highway Nine Tyres"], "Healthcare": ["Neem Leaf Pharma", "Morning Raga Hospitals", "Tulsi Labs", "White Heron Health", "Sunbird Medicines"],
 "Energy and power": ["Kingfisher Power", "Desert Wind Energy", "Marigold Solar", "Deep Well Oil", "Seven Dams Hydro"], "Metals": ["Red Hill Steel", "Blackbuck Mining", "Tin Roof Metals", "Anvil and Ember"],
 "Industry and building": ["Stepwell Cement", "Elephant Gate Builders", "Long Bridge Works", "Brick Lane Infra"], "Travel and transport": ["Paper Boat Airlines", "Night Train Logistics", "Lighthouse Ports"],
 "Shopping and delivery": ["Bazaar Bag", "Dabba Dash", "Sari Street"], "Telecom": ["Parrot Telecom", "Echo Valley Networks"]}
days = pd.bdate_range("2013-01-01", "2026-12-31"); days = days[rg.random(len(days)) > .045]; T = len(days)
def spells(n, k=.06, s=.11): # slowly changing roughness, around 1
    x = np.zeros(n); e = rg.standard_normal(n)
    for i in range(1, n): x[i] = x[i - 1] * (1 - k / 3) + s * e[i]
    return np.exp(x - x.var() / 2)
rough = spells(T); market = .00033 + .0078 * rough * rg.standard_t(5, T) / 1.29
def js(path, key, obj): path.write_text(f"HS.put({json.dumps(key)},{json.dumps(obj, separators=(',', ':'), ensure_ascii=False)});\n", encoding="utf-8")
frames, stocks = {}, []
for sec, names in WHO.items():
    group = .0042 * spells(T) * rg.standard_normal(T)
    for name in names:
        beta, own, drift = rg.uniform(.6, 1.4), rg.uniform(.0095, .0175), rg.normal(.00012, .00035)
        r = beta * market + group + drift + own * spells(T) * rg.standard_t(5, T) / 1.29 + (rg.random(T) < .004) * rg.normal(0, .06, T); r = np.clip(r, -.2, .2)
        c = np.exp(np.cumsum(r)) * np.exp(rg.uniform(np.log(60), np.log(1500))); prev = np.r_[c[0], c[:-1]]; o = prev * np.exp(r * rg.uniform(.1, .5, T) + rg.normal(0, .002, T)); wig = np.abs(rg.normal(0, own * .55, (2, T)))
        d = pd.DataFrame({"o": o, "h": np.maximum(o, c) * (1 + wig[0]), "l": np.minimum(o, c) * (1 - wig[1]), "c": c}, index=days)
        if rg.random() < .14: d = d.iloc[int(rg.integers(900, 2400)):]
        d = d.round(2); s = name.upper().replace(" ", "-"); frames[s] = d
        js(OUT / "px" / f"{s}.js", s, {"t": np.diff((d.index - pd.Timestamp("2013-01-01")).days, prepend=0).tolist(), **{k: d[k].tolist() for k in "ohlc"}})
        q, last = d.c, d.c.iloc[-1]; yr = q.iloc[-252:]; ago = lambda **k: round(float(last / q[q.index <= q.index[-1] - pd.DateOffset(**k)].iloc[-1] - 1), 4) if (q.index <= q.index[-1] - pd.DateOffset(**k)).any() else None
        stocks.append({"n": name, "sec": sec, "s": s, "p": float(last), "d1": round(float(last / q.iloc[-2] - 1), 4), "m1": ago(months=1), "m6": ago(months=6), "y1": ago(years=1), "y5": ago(years=5), "hi": float(d.h.iloc[-252:].max()), "lo": float(d.l.iloc[-252:].min()),
            "a50": round(float(q.iloc[-50:].mean()), 2), "a200": round(float(q.iloc[-200:].mean()), 2), "vol": round(float(np.log(yr).diff().std() * 252 ** .5), 4), "dd": round(float((q / q.cummax() - 1).min()), 4), "from": str(q.index[0].date()),
            "sp": [round(float(x / yr.iloc[0]), 3) for x in yr.iloc[np.linspace(0, len(yr) - 1, 52).round().astype(int)]]})
js(OUT / "stocks.js", "stocks", {"asOf": str(days[-1].date()), "list": stocks})
pick = random.Random(7); rounds = []
for s in pick.sample(list(frames), 40):
    d = frames[s]; i = pick.randrange(150, len(d) - 60); w = d.c.iloc[i - 150:i + 61]; rounds.append({"s": s, "day": str(d.index[i].date()), "end": str(w.index[-1].date()), "cut": 150, "c": [round(float(x / w.iloc[0] * 100), 2) for x in w]})
js(OUT / "rounds.js", "rounds", rounds)
y = [x["y1"] for x in stocks]; print(len(stocks), "companies,", T, "days; 1-year range", min(y), max(y), "; yearly swing", min(x["vol"] for x in stocks), max(x["vol"] for x in stocks), "; worst falls", sorted(x["dd"] for x in stocks)[::12], "; rounds that rose", sum(r["c"][-1] > r["c"][150] for r in rounds), "of 40; shortest", min(len(f) for f in frames.values()))
