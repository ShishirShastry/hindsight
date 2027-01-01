/* One small canvas chart: lines, a "today" cut, trade markers and a crosshair that follows mouse, touch or arrow keys. */
HS.chart = function (box, opt) {
  const cv = document.createElement("canvas"), tip = document.createElement("div"); tip.className = "tip"; tip.hidden = true;
  box.classList.add("chart"); box.replaceChildren(cv, tip); cv.setAttribute("role", "img"); cv.setAttribute("aria-label", opt.label || "Price chart"); if (!opt.still) cv.tabIndex = 0;
  const g = cv.getContext("2d"), css = getComputedStyle(document.documentElement), col = function (n) { return n[0] === "-" ? css.getPropertyValue(n).trim() : n; };
  let o = opt, W = 0, H = 0, hover = null, X, Y, pad, n;
  function steps(lo, hi, want) { const raw = (hi - lo) / want || 1, p = Math.pow(10, Math.floor(Math.log10(raw))), s = [1, 2, 2.5, 5, 10].find(function (k) { return k * p >= raw; }) * p, a = []; for (let v = Math.ceil(lo / s) * s; v <= hi; v += s) a.push(v); return a; }
  function draw() {
    const r = window.devicePixelRatio || 1; W = box.clientWidth; H = box.clientHeight; if (!W || !H) return;
    cv.width = W * r; cv.height = H * r; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H);
    pad = Object.assign({ l: 4, r: o.axis === false ? 4 : 62, t: 14, b: o.axis === false ? 6 : 28 }, o.pad || {});
    n = o.slots || Math.max.apply(null, o.series.map(function (s) { return s.y.length; }));
    let lo = 1 / 0, hi = -1 / 0; o.series.forEach(function (s) { if (s.scale === false) return; s.y.forEach(function (v) { if (v != null) { if (v < lo) lo = v; if (v > hi) hi = v; } }); });
    (o.levels || []).forEach(function (l) { lo = Math.min(lo, l.y); hi = Math.max(hi, l.y); }); if (o.zero) hi = Math.max(hi, 0);
    const m = (hi - lo) * .06 || 1; lo -= m; hi += o.zero ? 0 : m;
    X = function (i) { return pad.l + (W - pad.l - pad.r) * (n > 1 ? i / (n - 1) : 0); }; Y = function (v) { return pad.t + (H - pad.t - pad.b) * (1 - (v - lo) / (hi - lo)); };
    g.font = "500 13px 'Anek Latin', sans-serif"; g.textBaseline = "middle";
    if (o.axis !== false) {
      steps(lo, hi, H < 200 ? 3 : 5).forEach(function (v) { g.strokeStyle = col("--rule"); g.lineWidth = 1; g.beginPath(); g.moveTo(pad.l, Math.round(Y(v)) + .5); g.lineTo(W - pad.r, Math.round(Y(v)) + .5); g.stroke(); g.fillStyle = col("--soft"); g.textAlign = "left"; g.fillText((o.fmt || HS.rs)(v), W - pad.r + 8, Y(v)); });
      if (o.ms && !o.noDates) {
        const cnt = Math.max(2, Math.min(6, Math.floor((W - pad.r) / 120))), len = o.ms.length, far = (o.ms[len - 1] - o.ms[0]) / 864e5 > 800; g.fillStyle = col("--soft");
        for (let k = 0; k < cnt; k++) { const i = Math.round((len - 1) * k / (cnt - 1)); g.textAlign = k === 0 ? "left" : k === cnt - 1 ? "right" : "center"; g.fillText(new Date(o.ms[i]).toLocaleDateString("en-IN", far ? { month: "short", year: "numeric", timeZone: "UTC" } : { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" }), X(i), H - 10); }
      }
    }
    (o.levels || []).forEach(function (l) { g.strokeStyle = col(l.color); g.lineWidth = 1.5; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(pad.l, Y(l.y)); g.lineTo(W - pad.r, Y(l.y)); g.stroke(); g.setLineDash([]); g.fillStyle = col(l.color); g.textAlign = "left"; g.fillText(l.text, pad.l + 4, Y(l.y) - 10); });
    if (o.cut != null) { g.strokeStyle = col("--ink"); g.lineWidth = 2; g.beginPath(); g.moveTo(X(o.cut), pad.t - 8); g.lineTo(X(o.cut), H - pad.b + 4); g.stroke(); }
    o.series.forEach(function (s) {
      g.strokeStyle = col(s.color || "--ink"); g.lineWidth = s.width || 2; g.lineJoin = "round"; g.lineCap = "round"; g.setLineDash(s.dash || []); g.beginPath(); let on = false;
      const step = Math.max(1, Math.floor(s.y.length / (W * 2))); let first = null, last = null;
      s.y.forEach(function (v, i) { if (v == null || (i % step && i !== s.y.length - 1)) return; on ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v)); on = true; if (first == null) first = i; last = i; }); g.stroke(); g.setLineDash([]);
      if (s.fill && on) { g.lineTo(X(last), H - pad.b); g.lineTo(X(first), H - pad.b); if (o.zero) { g.beginPath(); g.moveTo(X(first), Y(0)); s.y.forEach(function (v, i) { if (v != null) g.lineTo(X(i), Y(v)); }); g.lineTo(X(last), Y(0)); } g.fillStyle = col(s.fill); g.fill(); }
      if (s.dot && last != null) { g.fillStyle = col(s.color || "--ink"); g.beginPath(); g.arc(X(last), Y(s.y[last]), 6, 0, 7); g.fill(); }
    });
    (o.marks || []).forEach(function (m) { const x = X(m.i), y = Y(m.y), up = m.side === "buy", d = up ? 1 : -1; g.fillStyle = col(up ? "--up" : "--down"); g.strokeStyle = col("--page"); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y + d * 5); g.lineTo(x - 6, y + d * 16); g.lineTo(x + 6, y + d * 16); g.closePath(); g.fill(); g.stroke(); });
    if (hover != null && o.tip) { const x = X(hover); g.strokeStyle = col("--ink"); g.lineWidth = 1; g.beginPath(); g.moveTo(x, pad.t); g.lineTo(x, H - pad.b); g.stroke(); tip.innerHTML = o.tip(hover); tip.hidden = false; const w = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(W - w, x < W / 2 ? x + 12 : x - w - 12)) + "px"; } else tip.hidden = true;
  }
  function at(e) { const b = cv.getBoundingClientRect(), len = o.series[0].y.length; hover = Math.max(0, Math.min(len - 1, Math.round((e.clientX - b.left - pad.l) / (W - pad.l - pad.r) * (n - 1)))); draw(); }
  if (!opt.still) {
    cv.addEventListener("pointermove", at); cv.addEventListener("pointerdown", at); cv.addEventListener("pointerleave", function () { hover = null; draw(); }); cv.addEventListener("blur", function () { hover = null; draw(); });
    cv.addEventListener("keydown", function (e) { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!k || !o.tip || o.keys === false) return; e.preventDefault(); const len = o.series[0].y.length; hover = Math.max(0, Math.min(len - 1, (hover == null ? len - 1 : hover) + k * Math.max(1, Math.round(len / 120)))); draw(); });
  }
  new ResizeObserver(draw).observe(box); if (document.fonts) document.fonts.ready.then(draw); draw();
  return { set: function (x) { o = Object.assign({}, o, x); if (x.label) cv.setAttribute("aria-label", x.label); hover = null; draw(); }, x: function (i) { return X ? X(i) : 0; } };
};
HS.spark = function (a, up) { const lo = Math.min.apply(null, a), hi = Math.max.apply(null, a), k = hi - lo || 1; return '<svg class="spark ' + (up ? "up" : "down") + '" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + a.map(function (v, i) { return (i / (a.length - 1) * 100).toFixed(1) + "," + (26 - (v - lo) / k * 24).toFixed(1); }).join(" ") + '"/></svg>'; };
