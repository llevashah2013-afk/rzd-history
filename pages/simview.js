/* Вид из кабины ВЛ-80 (v7): только пульт и навигация — окно с пейзажем отключено.
   SimView.setState(st) — состояние из vl80sim.js; SimView.draw(time) — отрисовка кадра.
   Пульт и навигационный экран: pages/simcab.js (динамическая догрузка). */
"use strict";
(function () {
  const canvas = document.getElementById("simView");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!window.SimCab) {
    const tag = document.createElement("script");
    tag.src = "simcab.js";
    document.head.appendChild(tag);
  }
  let dpr = 1, W = 0, H = 0, horizon = 0;
  let st = { v: 0, dist: 0, light: false };
  window.SimView = {
    setState: function (s) { st = s; },
    draw: function (time) { render(time); }
  };
  function resize() {
    dpr = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect();
    const nw = Math.round(r.width * dpr), nh = Math.round(r.height * dpr);
    if (nw && (canvas.width !== nw || canvas.height !== nh)) { canvas.width = nw; canvas.height = nh; }
    W = canvas.width; H = canvas.height; horizon = H * 0.38;
  }
  function drawCab(time) {
    if (window.SimCab) {
      window.SimCab.draw(ctx, st, W, H, dpr, horizon, time);
      return;
    }
    ctx.fillStyle = "#121417";
    ctx.fillRect(0, 0, W, H);
  }
  function render(time) {
    resize();
    ctx.clearRect(0, 0, W, H);
    const sp = Math.min(1, Math.abs(st.v) / 112);
    ctx.save();
    if (sp > 0.02) {
      const dy = Math.sin(time * 0.02) * 1.1 * dpr * sp + Math.sin(time * 0.043) * 0.5 * dpr * sp;
      ctx.translate(0, dy);
    }
    drawCab(time);
    ctx.restore();
  }
})();